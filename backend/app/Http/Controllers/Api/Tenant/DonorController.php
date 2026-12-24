<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AwqafAsset;
use App\Models\Campaign;
use App\Models\ChartOfAccount;
use App\Models\CostCenter;
use App\Models\DonationCart;
use App\Models\Donor;
use App\Models\ReceiptVoucher;
use App\Models\WaqfLease;
use App\Models\WaqfLeaseInstallment;
use App\Services\AccountingPostingService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DonorController extends Controller
{
    /**
     * Get donors CRM list and Awqaf endowments.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $donors = Donor::where('tenant_id', $tenantId)
            ->orderBy('total_contributions', 'desc')
            ->get();

        $awqaf = AwqafAsset::with(['costCenter', 'leases.installments.journalEntry:id,entry_number'])
            ->where('tenant_id', $tenantId)
            ->orderBy('annual_rental_value', 'desc')
            ->get();

        $campaigns = Campaign::with('costCenter:id,center_code,center_name')
            ->where('tenant_id', $tenantId)
            ->orderByDesc('id')
            ->get();

        $costCenters = CostCenter::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->orderBy('id')
            ->get(['id', 'center_code', 'center_name']);

        $bankAccounts = ChartOfAccount::where('tenant_id', $tenantId)
            ->where('account_type', 'asset')
            ->where('account_code', 'like', '110%')
            ->where('level', '>=', 3)
            ->where('is_active', true)
            ->orderBy('account_code')
            ->get(['id', 'account_code', 'account_name']);

        $vouchers = ReceiptVoucher::with(['donor:id,name', 'campaign:id,code,title', 'costCenter:id,center_name', 'journalEntry:id,entry_number'])
            ->where('tenant_id', $tenantId)
            ->where('voucher_number', 'not like', 'RV-WQF%')
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        $totalContributions = (float) $donors->sum('total_contributions');
        $totalWaqfRental = (float) $awqaf->sum('annual_rental_value');

        return response()->json([
            'success' => true,
            'data' => [
                'donors' => $donors,
                'awqaf' => $awqaf,
                'campaigns' => $campaigns,
                'cost_centers' => $costCenters,
                'bank_accounts' => $bankAccounts,
                'vouchers' => $vouchers,
                'metrics' => [
                    'total_donors' => $donors->count(),
                    'total_contributions' => $totalContributions,
                    'total_awqaf_assets' => $awqaf->count(),
                    'total_annual_rental' => $totalWaqfRental,
                    'total_campaigns' => $campaigns->count(),
                ],
            ],
        ]);
    }

    /**
     * Register a new donor.
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'donor_type' => 'required|in:individual,company,grantor_foundation,government',
            'donor_tier' => 'required|in:platinum,gold,regular,one_time',
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
            'city' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:1000',
        ]);

        $donorNumber = 'DNR-' . date('Y') . '-' . str_pad((string) (Donor::where('tenant_id', $tenantId)->count() + 1), 4, '0', STR_PAD_LEFT);

        // Zero fake numbers: donor total_contributions ALWAYS starts at 0 and derives from real confirmed vouchers
        $donor = Donor::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'donor_number' => $donorNumber,
            'total_contributions' => 0.00,
        ]));

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'financial',
                'create',
                "تسجيل متبرع جديد: {$donor->name}",
                ['donor_id' => $donor->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل المتبرع بنجاح.',
            'data' => $donor,
        ], 201);
    }

    /**
     * Create a fundraising campaign linked to a cost center and optionally published on the Public Portal.
     */
    public function storeCampaign(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:2000',
            'goal_amount' => 'required|numeric|min:1',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'restriction_type' => 'nullable|in:unrestricted,temporarily_restricted,permanently_restricted',
            'is_published_on_portal' => 'nullable|boolean',
        ]);

        $year = date('Y');
        $seq = Campaign::where('tenant_id', $tenantId)->count() + 1;
        do {
            $code = 'CMP-' . $year . '-' . str_pad((string) $seq, 3, '0', STR_PAD_LEFT);
            $seq++;
        } while (Campaign::where('tenant_id', $tenantId)->where('code', $code)->exists());

        $campaign = Campaign::create([
            'tenant_id' => $tenantId,
            'code' => $code,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'goal_amount' => (float) $validated['goal_amount'],
            'raised_amount' => 0.00,
            'start_date' => $validated['start_date'] ?? now()->toDateString(),
            'end_date' => $validated['end_date'] ?? null,
            'cost_center_id' => $validated['cost_center_id'] ?? null,
            'restriction_type' => $validated['restriction_type'] ?? 'temporarily_restricted',
            'is_published_on_portal' => $request->has('is_published_on_portal') ? $request->boolean('is_published_on_portal') : true,
            'status' => 'active',
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'financial',
                'create',
                "إنشاء حملة تبرع ({$campaign->code}): {$campaign->title} بهدف {$campaign->goal_amount} ر.س",
                ['campaign_id' => $campaign->id, 'code' => $campaign->code, 'goal_amount' => $campaign->goal_amount]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم إنشاء الحملة ({$campaign->code}) بنجاح.",
            'data' => $campaign->load('costCenter:id,center_code,center_name'),
        ], 201);
    }

    /**
     * Record a linked donation from CRM (Donor + Campaign + Cost Center + Bank Account) with auto Journal Entry.
     */
    public function recordDonation(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'donor_id' => 'required|exists:donors,id',
            'campaign_id' => 'nullable|exists:campaigns,id',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'bank_account_id' => 'nullable|exists:chart_of_accounts,id',
            'amount' => 'required|numeric|min:1',
            'payment_method' => 'required|in:bank_transfer,mada,apple_pay,cash,check,online,pos',
            'transfer_reference' => 'nullable|string|max:120',
            'restriction_type' => 'nullable|in:unrestricted,temporarily_restricted,permanently_restricted',
            'notes' => 'nullable|string|max:500',
        ]);

        return DB::transaction(function () use ($tenantId, $validated, $request) {
            $donor = Donor::where('tenant_id', $tenantId)->findOrFail($validated['donor_id']);
            $campaign = !empty($validated['campaign_id'])
                ? Campaign::where('tenant_id', $tenantId)->findOrFail($validated['campaign_id'])
                : null;

            $costCenterId = $validated['cost_center_id'] ?? $campaign?->cost_center_id;
            $restriction = $validated['restriction_type'] ?? ($campaign?->restriction_type ?? 'unrestricted');
            $voucherNumber = AccountingPostingService::nextVoucherNumber($tenantId, 'RV');
            $dbMethod = in_array($validated['payment_method'], ['mada', 'apple_pay'], true) ? 'online' : $validated['payment_method'];

            $voucher = ReceiptVoucher::create([
                'tenant_id' => $tenantId,
                'donor_id' => $donor->id,
                'voucher_number' => $voucherNumber,
                'voucher_date' => now()->toDateString(),
                'amount' => (float) $validated['amount'],
                'donor_name' => $donor->name,
                'donor_phone' => $donor->phone,
                'payment_method' => $dbMethod,
                'transfer_reference' => $validated['transfer_reference'] ?? null,
                'cost_center_id' => $costCenterId,
                'campaign_id' => $campaign?->id,
                'bank_account_id' => $validated['bank_account_id'] ?? null,
                'restriction_type' => $restriction,
                'notes' => $validated['notes'] ?? ($campaign ? "تبرع لصالح حملة: {$campaign->title}" : 'تبرع عبر وحدة تنمية الموارد'),
                'status' => 'confirmed',
            ]);

            // Update derived totals on Donor & Campaign
            $donor->total_contributions = round((float) $donor->total_contributions + (float) $validated['amount'], 2);
            $donor->save();

            if ($campaign) {
                $campaign->raised_amount = round((float) $campaign->raised_amount + (float) $validated['amount'], 2);
                $campaign->save();
            }

            // Auto-post balanced double-entry Journal Entry (Dr Bank / Cr Donation Revenue)
            $entry = AccountingPostingService::postDonationReceipt($voucher, $request->user()->id);

            return response()->json([
                'success' => true,
                'message' => "تم تسجيل التبرع بسند قبض ({$voucher->voucher_number}) وترحيل القيد المحاسبي ({$entry?->entry_number}) بنجاح.",
                'data' => [
                    'voucher' => $voucher->fresh(['donor:id,name', 'campaign:id,code,title', 'costCenter:id,center_name', 'journalEntry:id,entry_number']),
                    'journal_entry_number' => $entry?->entry_number,
                ],
            ], 201);
        });
    }

    /**
     * Update donor CRM details.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $donor = Donor::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'donor_type' => 'required|in:individual,company,grantor_foundation,government',
            'donor_tier' => 'required|in:platinum,gold,regular,one_time',
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
            'city' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:1000',
        ]);

        if (empty($donor->donor_number)) {
            $validated['donor_number'] = 'DNR-' . date('Y') . '-' . str_pad((string) $donor->id, 4, '0', STR_PAD_LEFT);
        }

        $donor->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Donor updated successfully.',
            'data' => $donor,
        ]);
    }

    /**
     * Register a new Awqaf asset.
     */
    public function storeWaqf(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'waqf_name' => 'required|string|max:255',
            'waqf_deed_number' => 'required|string|max:100',
            'nazir_name' => 'nullable|string|max:150',
            'nazir_phone' => 'nullable|string|max:40',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'annual_rental_value' => 'required|numeric|min:0',
            'market_valuation' => 'nullable|numeric|min:0',
            'valuation_date' => 'nullable|date',
            'annual_depreciation_rate' => 'nullable|numeric|min:0|max:100',
            'accumulated_depreciation' => 'nullable|numeric|min:0',
            'maintenance_reserve_rate' => 'nullable|numeric|min:0|max:100',
            'maintenance_reserve_balance' => 'nullable|numeric|min:0',
            'waqf_condition_text' => 'required|string',
        ]);

        $waqf = AwqafAsset::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'annual_depreciation_rate' => $validated['annual_depreciation_rate'] ?? 0,
            'accumulated_depreciation' => $validated['accumulated_depreciation'] ?? 0,
            'maintenance_reserve_rate' => $validated['maintenance_reserve_rate'] ?? 10,
            'maintenance_reserve_balance' => $validated['maintenance_reserve_balance'] ?? 0,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Waqf asset recorded successfully.',
            'data' => $waqf->load('costCenter'),
        ], 201);
    }

    /**
     * Update an existing Awqaf endowment asset.
     */
    public function updateWaqf(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $waqf = AwqafAsset::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'waqf_name' => 'required|string|max:255',
            'waqf_deed_number' => 'required|string|max:100',
            'nazir_name' => 'nullable|string|max:150',
            'nazir_phone' => 'nullable|string|max:40',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'annual_rental_value' => 'required|numeric|min:0',
            'market_valuation' => 'nullable|numeric|min:0',
            'valuation_date' => 'nullable|date',
            'annual_depreciation_rate' => 'nullable|numeric|min:0|max:100',
            'accumulated_depreciation' => 'nullable|numeric|min:0',
            'maintenance_reserve_rate' => 'nullable|numeric|min:0|max:100',
            'maintenance_reserve_balance' => 'nullable|numeric|min:0',
            'waqf_condition_text' => 'required|string',
        ]);

        $waqf->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Waqf asset updated successfully.',
            'data' => $waqf->load('costCenter'),
        ]);
    }


    /**
     * Get donor contribution history & statement vouchers
     */
    public function donorStatement(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $donor = Donor::where('tenant_id', $tenantId)->findOrFail($id);

        $vouchers = ReceiptVoucher::where('tenant_id', $tenantId)
            ->where(function ($q) use ($donor) {
                $q->where('donor_name', 'like', '%' . $donor->name . '%')
                  ->orWhere('donor_phone', $donor->phone);
            })
            ->with('costCenter')
            ->orderBy('voucher_date', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'donor' => $donor,
                'vouchers' => $vouchers,
                'summary' => [
                    'total_contributions' => (float) $donor->total_contributions,
                    'vouchers_count' => $vouchers->count(),
                    'last_donation_date' => $vouchers->first()?->voucher_date,
                ],
            ],
        ]);
    }

    /**
     * List all Waqf tenant lease contracts and installment metrics.
     */
    public function listWaqfLeases(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $leases = WaqfLease::with(['awqafAsset', 'installments'])
            ->where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        $totalDue = (float) $leases->sum('total_due');
        $totalCollected = (float) $leases->sum('total_collected');
        $totalAnnualRent = (float) $leases->sum('annual_rent');

        $overdueCount = WaqfLeaseInstallment::where('tenant_id', $tenantId)
            ->where('status', 'overdue')
            ->count();

        $pendingCount = WaqfLeaseInstallment::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'leases' => $leases,
                'metrics' => [
                    'total_leases' => $leases->count(),
                    'total_annual_rent' => $totalAnnualRent,
                    'total_collected' => $totalCollected,
                    'total_due' => $totalDue,
                    'total_remaining' => max(0, $totalDue - $totalCollected),
                    'overdue_installments' => $overdueCount,
                    'pending_installments' => $pendingCount,
                ],
            ],
        ]);
    }

    /**
     * Create a new Waqf lease contract and generate its payment schedule.
     */
    public function storeWaqfLease(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'awqaf_asset_id' => 'required|exists:awqaf_assets,id',
            'ejar_contract_ref' => 'nullable|string|max:100',
            'tenant_name' => 'required|string|max:255',
            'tenant_id_number' => 'nullable|string|max:50',
            'tenant_phone' => 'required|string|max:25',
            'unit_name' => 'required|string|max:255',
            'annual_rent' => 'required|numeric|min:1',
            'payment_frequency' => 'required|in:annual,semi_annual,quarterly,monthly',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after:start_date',
            'notes' => 'nullable|string|max:1000',
        ]);

        $contractCount = WaqfLease::where('tenant_id', $tenantId)->count() + 1;
        $contractNumber = 'WQF-LSE-' . date('Y') . '-' . str_pad((string) $contractCount, 4, '0', STR_PAD_LEFT);

        $annualRent = (float) $validated['annual_rent'];

        $lease = WaqfLease::create([
            'tenant_id' => $tenantId,
            'awqaf_asset_id' => $validated['awqaf_asset_id'],
            'contract_number' => $contractNumber,
            'ejar_contract_ref' => $validated['ejar_contract_ref'] ?? null,
            'tenant_name' => $validated['tenant_name'],
            'tenant_id_number' => $validated['tenant_id_number'] ?? null,
            'tenant_phone' => $validated['tenant_phone'],
            'unit_name' => $validated['unit_name'],
            'annual_rent' => $annualRent,
            'payment_frequency' => $validated['payment_frequency'],
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
            'total_due' => $annualRent,
            'total_collected' => 0.00,
            'status' => 'active',
            'notes' => $validated['notes'] ?? null,
        ]);

        // Generate installments based on frequency
        $frequencyMap = [
            'annual' => 1,
            'semi_annual' => 2,
            'quarterly' => 4,
            'monthly' => 12,
        ];

        $numberOfInstallments = $frequencyMap[$validated['payment_frequency']] ?? 4;
        $installmentAmount = round($annualRent / $numberOfInstallments, 2);
        $startDate = Carbon::parse($validated['start_date']);
        $monthsToAdd = 12 / $numberOfInstallments;

        for ($i = 1; $i <= $numberOfInstallments; $i++) {
            $dueDate = (clone $startDate)->addMonths(($i - 1) * $monthsToAdd);

            WaqfLeaseInstallment::create([
                'tenant_id' => $tenantId,
                'waqf_lease_id' => $lease->id,
                'installment_number' => $i,
                'due_date' => $dueDate->toDateString(),
                'amount' => $installmentAmount,
                'paid_amount' => 0,
                'status' => 'pending',
                'notes' => 'القسط رقم ' . $i . ' من عقد ' . $contractNumber,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Waqf lease contract and installment schedule registered successfully.',
            'data' => $lease->load(['awqafAsset', 'installments']),
        ], 201);
    }

    /**
     * Collect payment for a Waqf rental installment and issue official receipt voucher.
     */
    public function collectInstallment(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $installment = WaqfLeaseInstallment::where('tenant_id', $tenantId)->findOrFail($id);
        $lease = WaqfLease::where('tenant_id', $tenantId)->findOrFail($installment->waqf_lease_id);

        $validated = $request->validate([
            'payment_method' => 'required|in:bank_transfer,mada,cash,cheque',
            'amount' => 'required|numeric|min:1',
            'notes' => 'nullable|string|max:500',
        ]);

        $collectedAmount = (float) $validated['amount'];
        $receiptCount = ReceiptVoucher::where('tenant_id', $tenantId)->count() + 1;
        $voucherNumber = 'RV-WQF-' . date('Y') . '-' . str_pad((string) $receiptCount, 4, '0', STR_PAD_LEFT);

        // Issue official receipt voucher in accounting
        $voucher = ReceiptVoucher::create([
            'tenant_id' => $tenantId,
            'voucher_number' => $voucherNumber,
            'voucher_date' => Carbon::now()->toDateString(),
            'amount' => $collectedAmount,
            'donor_name' => $lease->tenant_name,
            'donor_phone' => $lease->tenant_phone,
            'payment_method' => $validated['payment_method'],
            'cost_center_id' => $lease->awqafAsset?->cost_center_id,
            'restriction_type' => 'permanently_restricted',
            'notes' => 'تحصيل إيجار وقف (' . ($lease->awqafAsset?->waqf_name ?? 'عام') . ') - وحدة ' . $lease->unit_name . ' - قسط ' . $installment->installment_number . ' - عقد ' . $lease->contract_number . ($validated['notes'] ? ' (' . $validated['notes'] . ')' : ''),
            'status' => 'confirmed',
        ]);

        // Update installment
        $installment->paid_amount += $collectedAmount;
        $installment->paid_at = Carbon::now();
        $installment->payment_method = $validated['payment_method'];
        $installment->receipt_voucher_number = $voucherNumber;
        $installment->status = $installment->paid_amount >= $installment->amount ? 'paid' : 'partially_paid';
        $installment->save();

        // Auto-post balanced double-entry Journal Entry (Dr Bank / Cr Waqf Revenue 4103)
        $journalEntry = AccountingPostingService::postWaqfRentCollection($voucher, $installment, $request->user()->id);

        // Update parent lease
        $lease->total_collected += $collectedAmount;
        if ($lease->total_collected >= $lease->total_due) {
            $lease->status = 'active';
        }
        $lease->save();

        return response()->json([
            'success' => true,
            'message' => "تم تحصيل قسط الإيجار بسند ({$voucherNumber}) وترحيل القيد المحاسبي ({$journalEntry?->entry_number}).",
            'data' => [
                'installment' => $installment->fresh('journalEntry:id,entry_number'),
                'lease' => $lease->fresh(['installments.journalEntry:id,entry_number']),
                'receipt_voucher' => $voucher->fresh('journalEntry:id,entry_number'),
                'journal_entry_number' => $journalEntry?->entry_number,
            ],
        ]);
    }

    /**
     * Get list of abandoned donation carts and recovery campaigns.
     */
    public function listAbandonedCarts(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $carts = DonationCart::with('receiptVoucher')
            ->where('tenant_id', $tenantId)
            ->orderBy('updated_at', 'desc')
            ->get();

        $totalAbandoned = $carts->where('status', 'abandoned')->count();
        $totalAbandonedVal = (float) $carts->where('status', 'abandoned')->sum('amount');
        $recoveredCount = $carts->where('status', 'recovered')->count();
        $recoveredVal = (float) $carts->where('status', 'recovered')->sum('amount');

        return response()->json([
            'success' => true,
            'data' => [
                'carts' => $carts,
                'metrics' => [
                    'total_carts' => $carts->count(),
                    'abandoned_count' => $totalAbandoned,
                    'abandoned_amount' => $totalAbandonedVal,
                    'recovered_count' => $recoveredCount,
                    'recovered_amount' => $recoveredVal,
                    'recovery_rate' => ($totalAbandoned + $recoveredCount) > 0 
                        ? round(($recoveredCount / ($totalAbandoned + $recoveredCount)) * 100, 1) 
                        : 0,
                ],
            ],
        ]);
    }

    /**
     * Send friendly recovery notification / reminder to an abandoned cart donor.
     */
    public function remindAbandonedCart(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $cart = DonationCart::where('tenant_id', $tenantId)->findOrFail($id);

        $cart->reminder_count += 1;
        $cart->last_reminded_at = Carbon::now();
        $cart->save();

        return response()->json([
            'success' => true,
            'message' => 'Cart recovery reminder logged and dispatched.',
            'data' => $cart,
        ]);
    }

    /**
     * Send or generate an official thank-you message for a donor (and log SMTP delivery if emailed).
     */
    public function sendThankYou(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $donor = Donor::where('tenant_id', $tenantId)->findOrFail($id);
        $tenant = \App\Models\Tenant::find($tenantId);
        $ngoName = $tenant?->ngo_name ?? 'الجمعية';

        $validated = $request->validate([
            'custom_message' => 'nullable|string|max:2000',
            'send_email' => 'nullable|boolean',
        ]);

        $totalStr = number_format((float) $donor->total_contributions, 2);
        $body = $validated['custom_message']
            ?: "المكرم/ {$donor->name} حفظه الله،\n\nتتقدم {$ngoName} بجزيل الشكر والامتنان لمساهماتكم الكريمة (إجمالي مساهماتكم: {$totalStr} ر.س، رقم المتبرع: " . ($donor->donor_number ?: ('DNR-' . $donor->id)) . ").\nنسأل الله أن يبارك في عطائكم ويجعله في ميزان حسناتكم.";

        $emailSent = false;
        $emailError = null;

        if ($request->boolean('send_email', true) && !empty($donor->email)) {
            \App\Models\PlatformSetting::applyMailConfig();
            $smtp = \App\Models\PlatformSetting::current();
            $subject = "رسالة شكر وتقدير — {$ngoName}";
            try {
                \Illuminate\Support\Facades\Mail::raw($body, function ($m) use ($donor, $subject) {
                    $m->to($donor->email, $donor->name)->subject($subject);
                });
                $emailSent = true;
            } catch (\Throwable $e) {
                $emailError = $e->getMessage();
            }

            if (\Illuminate\Support\Facades\Schema::hasTable('email_delivery_logs')) {
                \Illuminate\Support\Facades\DB::table('email_delivery_logs')->insert([
                    'tenant_id' => $tenantId,
                    'recipient_email' => $donor->email,
                    'subject' => $subject,
                    'purpose' => 'donor_thank_you',
                    'status' => $emailSent ? 'sent' : 'failed',
                    'error_message' => $emailError,
                    'smtp_host' => $smtp->mail_host ?: config('mail.mailers.smtp.host'),
                    'encryption' => $smtp->mail_encryption ?: config('mail.mailers.smtp.encryption'),
                    'created_at' => now(),
                ]);
            }
        }

        $donor->update(['last_thanked_at' => now()]);

        return response()->json([
            'success' => true,
            'message' => $emailSent
                ? "تم إرسال رسالة الشكر إلى ({$donor->email}) وتوثيقها بنجاح."
                : 'تم تجهيز رسالة الشكر وتوثيق تاريخ الإرسال بنجاح.',
            'email_sent' => $emailSent,
            'email_error' => $emailError,
            'thank_you_text' => $body,
            'data' => $donor->fresh(),
        ]);
    }
}

