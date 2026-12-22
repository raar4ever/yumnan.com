<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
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
            ->sum('amount');

        $totalAidDisbursed = (float) PaymentVoucher::where('tenant_id', $tenantId)
            ->whereIn('status', ['approved', 'paid'])
            ->sum('amount');

        $totalAllocatedBudget = (float) CostCenter::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->sum('allocated_budget');

        $availableCashBalance = max(0, $totalDonations - $totalAidDisbursed);

        // 2. Beneficiaries & Requests Count from DB
        $beneficiariesCount = Beneficiary::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->count();

        $pendingAidRequestsCount = AidRequest::where('tenant_id', $tenantId)
            ->whereIn('status', ['submitted', 'under_study', 'committee_review'])
            ->count();

        // 3. Governance Metrics from DB
        $governanceAverage = (float) NcnpComplianceTracker::where('tenant_id', $tenantId)
            ->avg('achieved_score');

        $nextMeeting = GovernanceMeeting::where('tenant_id', $tenantId)
            ->whereIn('status', ['scheduled', 'in_progress'])
            ->orderBy('meeting_date', 'asc')
            ->first();

        // 4. Projects Burn Rate from DB
        $projects = CostCenter::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->get()
            ->map(function ($cc) {
                $spent = (float) PaymentVoucher::where('cost_center_id', $cc->id)
                    ->whereIn('status', ['approved', 'paid'])
                    ->sum('amount');
                $budget = (float) $cc->allocated_budget;
                $percentage = $budget > 0 ? round(($spent / $budget) * 100, 1) : 0;

                return [
                    'id' => $cc->id,
                    'center_code' => $cc->center_code,
                    'center_name' => $cc->center_name,
                    'allocated_budget' => $budget,
                    'spent_amount' => $spent,
                    'burn_rate_percentage' => $percentage,
                ];
            });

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

        return response()->json([
            'success' => true,
            'data' => [
                'subscription' => [
                    'status' => $tenant->subscription_status,
                    'is_activated' => $tenant->is_activated,
                    'subscription_start_at' => $tenant->subscription_start_at ? \Carbon\Carbon::parse($tenant->subscription_start_at)->toDateString() : null,
                    'subscription_end_at' => $tenant->subscription_end_at ? \Carbon\Carbon::parse($tenant->subscription_end_at)->toDateString() : null,
                    'days_remaining' => $tenant->days_remaining,
                    'is_active' => $tenant->isSubscriptionActive(),
                ],
                'stats' => [
                    'total_donations' => $totalDonations,
                    'total_aid_disbursed' => $totalAidDisbursed,
                    'available_cash_balance' => $availableCashBalance,
                    'total_allocated_budget' => $totalAllocatedBudget,
                    'beneficiaries_count' => $beneficiariesCount,
                    'pending_aid_requests_count' => $pendingAidRequestsCount,
                    'governance_compliance_score' => round($governanceAverage ?: 0, 1),
                ],
                'next_meeting' => $nextMeeting ? [
                    'id' => $nextMeeting->id,
                    'meeting_title' => $nextMeeting->meeting_title,
                    'meeting_number' => $nextMeeting->meeting_number,
                    'meeting_date' => $nextMeeting->meeting_date->toDateString(),
                    'status' => $nextMeeting->status,
                ] : null,
                'projects' => $projects,
                'recent_transactions' => $recentReceipts->concat($recentPayments)->sortByDesc('voucher_date')->values(),
            ],
        ]);
    }
}
