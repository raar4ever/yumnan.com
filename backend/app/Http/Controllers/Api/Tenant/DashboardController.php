<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AidDisbursement;
use App\Models\AidRequest;
use App\Models\Beneficiary;
use App\Models\CostCenter;
use App\Models\GovernanceMeeting;
use App\Models\NcnpComplianceTracker;
use App\Models\PaymentVoucher;
use App\Models\ReceiptVoucher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    /**
     * Get real live metrics for tenant dashboard.
     */
    public function metrics(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = $request->user()->tenant;

        // 1. Financial Metrics from DB
        $totalDonations = (float) ReceiptVoucher::where('tenant_id', $tenantId)
            ->where('status', 'confirmed')
            ->where('voucher_number', 'not like', 'RV-WQF%')
            ->sum('amount');

        $waqfRentCollected = (float) ReceiptVoucher::where('tenant_id', $tenantId)
            ->where('status', 'confirmed')
            ->where('voucher_number', 'like', 'RV-WQF%')
            ->sum('amount');

        $totalAidDisbursed = (float) PaymentVoucher::where('tenant_id', $tenantId)
            ->whereIn('status', ['approved', 'paid'])
            ->sum('amount')
            + (float) AidDisbursement::where('tenant_id', $tenantId)
                ->where('status', 'disbursed')
                ->sum('amount');

        $totalAllocatedBudget = (float) CostCenter::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->sum('allocated_budget');

        // Cash balance derived strictly from POSTED Cash & Bank leaf accounts (1101, 1102, 1103) — excluding 1104 Inventory
        $availableCashBalance = (float) \App\Models\JournalEntryLine::join('chart_of_accounts', 'chart_of_accounts.id', '=', 'journal_entry_lines.account_id')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
            ->where('journal_entries.tenant_id', $tenantId)
            ->where('journal_entries.status', 'posted')
            ->where('chart_of_accounts.account_type', 'asset')
            ->where(function ($q) {
                $q->where('chart_of_accounts.account_code', 'like', '1101%')
                  ->orWhere('chart_of_accounts.account_code', 'like', '1102%')
                  ->orWhere('chart_of_accounts.account_code', 'like', '1103%');
            })
            ->where('chart_of_accounts.level', '>=', 3)
            ->selectRaw('COALESCE(SUM(journal_entry_lines.debit - journal_entry_lines.credit),0) as b')
            ->value('b');

        // 2. Beneficiaries & Requests Count from DB
        $beneficiariesCount = Beneficiary::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->count();

        $pendingAidRequestsCount = AidRequest::where('tenant_id', $tenantId)
            ->whereIn('status', ['submitted', 'under_study', 'committee_review'])
            ->count();

        $pendingVerificationsCount = Beneficiary::where('tenant_id', $tenantId)
            ->where('status', 'pending_verification')
            ->count();

        $readyDeliveriesCount = \Illuminate\Support\Facades\Schema::hasTable('beneficiary_entitlements')
            ? \App\Models\BeneficiaryEntitlement::where('tenant_id', $tenantId)->where('status', 'ready')->count()
            : 0;

        $pendingProfileRequestsCount = \Illuminate\Support\Facades\Schema::hasTable('beneficiary_profile_requests')
            ? \App\Models\BeneficiaryProfileRequest::where('tenant_id', $tenantId)->where('status', 'pending')->count()
            : 0;

        $pendingLeavesCount = \Illuminate\Support\Facades\Schema::hasTable('employee_leave_requests')
            ? \App\Models\EmployeeLeaveRequest::where('tenant_id', $tenantId)->where('status', 'pending')->count()
            : 0;

        $lowStockItemsCount = \Illuminate\Support\Facades\Schema::hasTable('inventory_items')
            ? \App\Models\InventoryItem::where('tenant_id', $tenantId)->whereColumn('current_stock', '<=', 'reorder_level')->count()
            : 0;

        $pendingApprovalsCount = $pendingAidRequestsCount + $pendingVerificationsCount + $pendingProfileRequestsCount + $pendingLeavesCount;

        // 3. Governance Metrics from DB (Real per-dimension averages — null/0 when unassessed)
        $complianceRows = NcnpComplianceTracker::where('tenant_id', $tenantId)->get();
        $governanceEvaluatedCount = $complianceRows->count();
        $governanceAverage = $governanceEvaluatedCount > 0 ? (float) $complianceRows->avg('achieved_score') : 0.0;

        $dimAvg = function (array $keys) use ($complianceRows): ?float {
            $filtered = $complianceRows->filter(fn ($r) => in_array($r->dimension, $keys, true));
            return $filtered->isNotEmpty() ? round((float) $filtered->avg('achieved_score'), 1) : null;
        };

        $governanceDimensions = [
            'compliance' => $dimAvg(['compliance', 'adherence', 'compliance_adherence', 'compliance_commitment']),
            'transparency' => $dimAvg(['transparency', 'disclosure', 'transparency_disclosure']),
            'financial' => $dimAvg(['financial', 'financial_safety', 'financial_integrity']),
        ];

        // Real time-range cashflow series from ReceiptVoucher (donations) & PaymentVoucher + AidDisbursement
        $range = (string) $request->query('range', '30d');
        $monthlySeries = [];
        if ($range === '30d') {
            $start30 = \Carbon\Carbon::now()->subDays(29)->startOfDay()->toDateString();
            $end30 = \Carbon\Carbon::now()->endOfDay()->toDateString();
            $donByDay = ReceiptVoucher::where('tenant_id', $tenantId)
                ->where('status', 'confirmed')
                ->where('voucher_number', 'not like', 'RV-WQF%')
                ->whereBetween('voucher_date', [$start30, $end30])
                ->selectRaw("DATE(voucher_date) as d, COALESCE(SUM(amount), 0) as total")
                ->groupBy('d')
                ->pluck('total', 'd');
            $pvByDay = PaymentVoucher::where('tenant_id', $tenantId)
                ->whereIn('status', ['approved', 'paid'])
                ->whereBetween('voucher_date', [$start30, $end30])
                ->selectRaw("DATE(voucher_date) as d, COALESCE(SUM(amount), 0) as total")
                ->groupBy('d')
                ->pluck('total', 'd');
            $disbByDay = AidDisbursement::where('tenant_id', $tenantId)
                ->where('status', 'disbursed')
                ->whereBetween(\Illuminate\Support\Facades\DB::raw('DATE(COALESCE(disbursed_at, created_at))'), [$start30, $end30])
                ->selectRaw("DATE(COALESCE(disbursed_at, created_at)) as d, COALESCE(SUM(amount), 0) as total")
                ->groupBy('d')
                ->pluck('total', 'd');
            for ($i = 29; $i >= 0; $i--) {
                $dayIso = \Carbon\Carbon::now()->subDays($i)->toDateString();
                $parts = explode('-', $dayIso);
                $monthlySeries[] = [
                    'month' => "{$parts[2]}/{$parts[1]}",
                    'donations' => round((float) ($donByDay[$dayIso] ?? 0), 2),
                    'aid' => round((float) ($pvByDay[$dayIso] ?? 0) + (float) ($disbByDay[$dayIso] ?? 0), 2),
                ];
            }
        } else {
            $monthsCount = $range === 'year' ? 12 : ($range === 'quarter' ? 3 : 6);
            $windowStart = \Carbon\Carbon::now()->subMonths($monthsCount - 1)->startOfMonth()->toDateString();
            $windowEnd = \Carbon\Carbon::now()->endOfMonth()->toDateString();

            $donationsByMonth = ReceiptVoucher::where('tenant_id', $tenantId)
                ->where('status', 'confirmed')
                ->where('voucher_number', 'not like', 'RV-WQF%')
                ->whereBetween('voucher_date', [$windowStart, $windowEnd])
                ->selectRaw("DATE_FORMAT(voucher_date, '%Y-%m') as ym, COALESCE(SUM(amount), 0) as total")
                ->groupBy('ym')
                ->pluck('total', 'ym');

            $aidByMonth = PaymentVoucher::where('tenant_id', $tenantId)
                ->whereIn('status', ['approved', 'paid'])
                ->whereBetween('voucher_date', [$windowStart, $windowEnd])
                ->selectRaw("DATE_FORMAT(voucher_date, '%Y-%m') as ym, COALESCE(SUM(amount), 0) as total")
                ->groupBy('ym')
                ->pluck('total', 'ym');

            $disbByMonth = AidDisbursement::where('tenant_id', $tenantId)
                ->where('status', 'disbursed')
                ->whereBetween(\Illuminate\Support\Facades\DB::raw('DATE(COALESCE(disbursed_at, created_at))'), [$windowStart, $windowEnd])
                ->selectRaw("DATE_FORMAT(COALESCE(disbursed_at, created_at), '%Y-%m') as ym, COALESCE(SUM(amount), 0) as total")
                ->groupBy('ym')
                ->pluck('total', 'ym');

            for ($i = $monthsCount - 1; $i >= 0; $i--) {
                $ym = \Carbon\Carbon::now()->subMonths($i)->format('Y-m');
                $monthlySeries[] = [
                    'month' => $ym,
                    'donations' => round((float) ($donationsByMonth[$ym] ?? 0), 2),
                    'aid' => round((float) ($aidByMonth[$ym] ?? 0) + (float) ($disbByMonth[$ym] ?? 0), 2),
                ];
            }
        }

        $nextMeeting = GovernanceMeeting::where('tenant_id', $tenantId)
            ->whereIn('status', ['scheduled', 'in_progress'])
            ->orderBy('meeting_date', 'asc')
            ->first();

        // 4. Projects Burn Rate from DB (1 grouped query instead of N+1)
        $costCenters = CostCenter::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->get();

        $spentByCostCenter = $costCenters->isNotEmpty()
            ? \App\Models\JournalEntryLine::join('chart_of_accounts', 'chart_of_accounts.id', '=', 'journal_entry_lines.account_id')
                ->join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
                ->where('journal_entries.tenant_id', $tenantId)
                ->where('journal_entries.status', 'posted')
                ->whereIn('journal_entry_lines.cost_center_id', $costCenters->pluck('id'))
                ->where('chart_of_accounts.account_type', 'expense')
                ->selectRaw('journal_entry_lines.cost_center_id, COALESCE(SUM(journal_entry_lines.debit - journal_entry_lines.credit), 0) as s')
                ->groupBy('journal_entry_lines.cost_center_id')
                ->pluck('s', 'cost_center_id')
            : collect();

        $projects = $costCenters->map(function ($cc) use ($spentByCostCenter) {
            $spent = max(0.0, round((float) ($spentByCostCenter[$cc->id] ?? 0), 2));
            $budget = round((float) $cc->allocated_budget, 2);
            $percentage = $budget > 0 ? round(($spent / $budget) * 100, 1) : null;
            $budgetStatus = 'ok';
            $overBudgetAmount = 0.0;
            if ($budget > 0 && $spent > $budget) {
                $budgetStatus = 'over_budget';
                $overBudgetAmount = round($spent - $budget, 2);
            } elseif ($budget <= 0 && $spent > 0) {
                $budgetStatus = 'unbudgeted_spend';
                $overBudgetAmount = $spent;
            }

            return [
                'id' => $cc->id,
                'center_code' => $cc->center_code,
                'center_name' => $cc->center_name,
                'allocated_budget' => $budget,
                'spent_amount' => $spent,
                'burn_rate_percentage' => $percentage,
                'budget_status' => $budgetStatus,
                'over_budget_amount' => $overBudgetAmount,
            ];
        });

        $budgetAlerts = $projects
            ->filter(fn ($p) => $p['budget_status'] !== 'ok')
            ->values()
            ->all();

        // 5. Recent Financial Vouchers from DB
        $recentReceipts = ReceiptVoucher::where('tenant_id', $tenantId)
            ->orderBy('voucher_date', 'desc')
            ->limit(5)
            ->get()
            ->map(fn($r) => [
                'type' => 'receipt',
                'voucher_number' => $r->voucher_number,
                'party_name' => $r->donor_name,
                'amount' => (float) $r->amount,
                'voucher_date' => $r->voucher_date->toDateString(),
                'status' => $r->status,
            ]);

        $recentPayments = PaymentVoucher::where('tenant_id', $tenantId)
            ->orderBy('voucher_date', 'desc')
            ->limit(5)
            ->get()
            ->map(fn($p) => [
                'type' => 'payment',
                'voucher_number' => $p->voucher_number,
                'party_name' => $p->payee_name,
                'amount' => (float) $p->amount,
                'voucher_date' => $p->voucher_date->toDateString(),
                'status' => $p->status,
            ]);

        // 6. Real Onboarding Setup Checklist (strictly derived from live DB state — zero premature checkmarks)
        $bankAccounts = \App\Models\ChartOfAccount::where('tenant_id', $tenantId)
            ->where('level', '>=', 3)
            ->where('account_code', 'like', '1102%')
            ->get(['iban']);
        $hasBankIban = $bankAccounts->isNotEmpty()
            && $bankAccounts->every(fn ($a) => (bool) preg_match('/^SA\d{22}$/', strtoupper(preg_replace('/\s+/', '', (string) ($a->iban ?? '')))));
        $hasBudgetedCc = $costCenters->isNotEmpty()
            && $costCenters->every(fn ($cc) => (float) $cc->allocated_budget > 0);
        $acceptedTeamCount = \App\Models\User::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->where('user_type', '!=', 'admin')
            ->where('must_change_password', false)
            ->where(function ($q) {
                $q->whereNotNull('invite_accepted_at')->orWhereNull('invited_at');
            })
            ->count();

        $onboardingSteps = [
            [
                'key' => 'profile',
                'label' => 'استكمال ملف الجمعية (الترخيص والعنوان الوطني والرقم الضريبي)',
                'done' => !empty($tenant->ngo_name)
                    && !empty($tenant->license_number)
                    && !empty($tenant->national_address)
                    && !empty(trim((string) $tenant->tax_number)),
                'target_tab' => 'settings',
            ],
            [
                'key' => 'bank',
                'label' => 'إضافة الحساب البنكي للجمعية بالآيبان والرصيد الافتتاحي',
                'done' => $hasBankIban,
                'target_tab' => 'accounting',
            ],
            [
                'key' => 'budgets',
                'label' => 'تعيين موازنات مراكز التكلفة والسنة المالية',
                'done' => $hasBudgetedCc,
                'target_tab' => 'accounting:cost_centers',
            ],
            [
                'key' => 'team',
                'label' => 'دعوة فريق العمل (محاسب، مدقق، باحث اجتماعي)',
                'done' => $acceptedTeamCount > 0,
                'target_tab' => 'users-permissions',
            ],
            [
                'key' => 'governance',
                'label' => 'تحميل وتقييم معايير الحوكمة',
                'done' => $governanceEvaluatedCount > 0 && $governanceAverage >= 80,
                'target_tab' => 'governance',
            ],
        ];

        $hasNegativeBankAccount = \App\Models\ChartOfAccount::where('tenant_id', $tenantId)
            ->where('account_type', 'asset')
            ->where('level', '>=', 3)
            ->where(function ($q) {
                $q->where('account_code', 'like', '1101%')
                  ->orWhere('account_code', 'like', '1102%')
                  ->orWhere('account_code', 'like', '1103%');
            })
            ->get()
            ->contains(function ($acc) use ($tenantId) {
                $b = (float) \App\Models\JournalEntryLine::join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
                    ->where('journal_entries.tenant_id', $tenantId)
                    ->where('journal_entries.status', 'posted')
                    ->where('journal_entry_lines.account_id', $acc->id)
                    ->selectRaw('COALESCE(SUM(journal_entry_lines.debit - journal_entry_lines.credit),0) as b')
                    ->value('b');
                return $b < -0.009;
            });

        $user = $request->user();
        $rawPreview = strtolower(trim((string) $request->header('X-Preview-Role', '')));
        $previewRole = ($rawPreview !== '' && $rawPreview !== 'admin' && ($user->isSuperAdmin() || $user->user_type === 'admin'))
            ? $rawPreview
            : null;
        $canViewFinancials = \App\Services\RolePermissionService::can($user, 'accounting', 'view', $previewRole);

        return response()->json([
            'success' => true,
            'data' => [
                'can_view_financials' => $canViewFinancials,
                'active_role' => $previewRole ?: $user->user_type,
                'onboarding_checklist' => [
                    'completed_count' => collect($onboardingSteps)->where('done', true)->count(),
                    'total_count' => count($onboardingSteps),
                    'steps' => $onboardingSteps,
                ],
                'has_negative_bank_account' => $canViewFinancials ? $hasNegativeBankAccount : false,
                'budget_alerts' => $canViewFinancials ? $budgetAlerts : [],
                'subscription' => [
                    'status' => $tenant->subscription_status,
                    'is_activated' => $tenant->is_activated,
                    'subscription_start_at' => $tenant->subscription_start_at ? \Carbon\Carbon::parse($tenant->subscription_start_at)->toDateString() : null,
                    'subscription_end_at' => $tenant->subscription_end_at ? \Carbon\Carbon::parse($tenant->subscription_end_at)->toDateString() : null,
                    'days_remaining' => $tenant->days_remaining,
                    'is_active' => $tenant->isSubscriptionActive(),
                ],
                'stats' => [
                    'total_donations' => $canViewFinancials ? $totalDonations : 0,
                    'waqf_rent_collected' => $canViewFinancials ? $waqfRentCollected : 0,
                    'total_aid_disbursed' => $totalAidDisbursed,
                    'available_cash_balance' => $canViewFinancials ? $availableCashBalance : 0,
                    'total_allocated_budget' => $canViewFinancials ? $totalAllocatedBudget : 0,
                    'beneficiaries_count' => $beneficiariesCount,
                    'pending_aid_requests_count' => $pendingAidRequestsCount,
                    'pending_verifications_count' => $pendingVerificationsCount,
                    'pending_profile_requests_count' => $pendingProfileRequestsCount,
                    'pending_leaves_count' => $pendingLeavesCount,
                    'pending_approvals_count' => $pendingApprovalsCount,
                    'ready_deliveries_count' => $readyDeliveriesCount,
                    'low_stock_items_count' => $lowStockItemsCount,
                    'governance_compliance_score' => round($governanceAverage, 1),
                    'governance_evaluated_count' => $governanceEvaluatedCount,
                    'governance_dimensions' => $governanceDimensions,
                ],
                'monthly_series' => $canViewFinancials ? $monthlySeries : [],
                'next_meeting' => $nextMeeting ? [
                    'id' => $nextMeeting->id,
                    'meeting_title' => $nextMeeting->meeting_title,
                    'meeting_number' => $nextMeeting->meeting_number,
                    'meeting_date' => $nextMeeting->meeting_date->toDateString(),
                    'status' => $nextMeeting->status,
                ] : null,
                'projects' => $canViewFinancials ? $projects : [],
                'recent_transactions' => $canViewFinancials ? $recentReceipts->concat($recentPayments)->sortByDesc('voucher_date')->values() : [],
            ],
        ]);
    }
}
