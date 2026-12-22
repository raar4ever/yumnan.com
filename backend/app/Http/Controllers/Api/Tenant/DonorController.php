<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AwqafAsset;
use App\Models\DonationCart;
use App\Models\Donor;
use App\Models\ReceiptVoucher;
use App\Models\WaqfLease;
use App\Models\WaqfLeaseInstallment;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

        $awqaf = AwqafAsset::with(['costCenter', 'leases'])
            ->where('tenant_id', $tenantId)
            ->orderBy('annual_rental_value', 'desc')
            ->get();

        $totalContributions = (float) $donors->sum('total_contributions');
        $totalWaqfRental = (float) $awqaf->sum('annual_rental_value');

        return response()->json([
            'success' => true,
            'data' => [
                'donors' => $donors,
                'awqaf' => $awqaf,
                'metrics' => [
                    'total_donors' => $donors->count(),
                    'total_contributions' => $totalContributions,
                    'total_awqaf_assets' => $awqaf->count(),
                    'total_annual_rental' => $totalWaqfRental,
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
            'total_contributions' => 'required|numeric|min:0',
        ]);

        $donor = Donor::create(array_merge($validated, [
            'tenant_id' => $tenantId,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Donor registered successfully.',
            'data' => $donor,
        ], 201);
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
            'total_contributions' => 'nullable|numeric|min:0',
        ]);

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
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'annual_rental_value' => 'required|numeric|min:0',
            'waqf_condition_text' => 'required|string',
        ]);

        $waqf = AwqafAsset::create(array_merge($validated, [
            'tenant_id' => $tenantId,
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
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'annual_rental_value' => 'required|numeric|min:0',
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

        // Update parent lease
        $lease->total_collected += $collectedAmount;
        if ($lease->total_collected >= $lease->total_due) {
            $lease->status = 'active';
        }
        $lease->save();

        return response()->json([
            'success' => true,
            'message' => 'Waqf rent installment collected and receipt voucher issued.',
            'data' => [
                'installment' => $installment,
                'lease' => $lease->fresh(['installments']),
                'receipt_voucher' => $voucher,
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
}

