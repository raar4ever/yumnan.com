<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\PlatformSetting;
use App\Models\SaasContract;
use App\Models\SaasContractInstallment;
use App\Models\SaasPaymentReceipt;
use App\Models\SubscriptionInvoice;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ContractManagementController extends Controller
{
    /**
     * Helper to auto-create a numbered Contract + Installments + Tax Invoice when a tenant is created/activated/renewed.
     */
    public static function createContractPackage(
        Tenant $tenant,
        ?int $planId,
        float $agreedAmount,
        int $durationMonths,
        string $startDate,
        string $endDate,
        string $paymentSchedule = 'single',
        int $installmentsCount = 1,
        string $contractType = 'new',
        ?int $parentContractId = null,
        string $initialStatus = 'active',
        ?int $userId = null,
        ?string $notes = null
    ): SaasContract {
        $setting = PlatformSetting::current();
        $vatRate = (float) ($setting->vat_percentage ?? 15);
        $vat = round($agreedAmount * ($vatRate / 100), 2);
        $total = round($agreedAmount + $vat, 2);

        $seq = SaasContract::count() + 1;
        $contractNumber = 'CNT-' . date('Y') . '-' . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
        while (SaasContract::where('contract_number', $contractNumber)->exists()) {
            $seq++;
            $contractNumber = 'CNT-' . date('Y') . '-' . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
        }

        $plan = $planId ? SubscriptionPlan::find($planId) : null;
        $count = $paymentSchedule === 'installments' ? max(2, min(12, $installmentsCount)) : 1;

        $contract = SaasContract::create([
            'contract_number' => $contractNumber,
            'tenant_id' => $tenant->id,
            'plan_id' => $plan?->id,
            'parent_contract_id' => $parentContractId,
            'contract_type' => $contractType,
            'agreed_amount_sar' => $agreedAmount,
            'vat_sar' => $vat,
            'total_amount_sar' => $total,
            'duration_months' => $durationMonths,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'payment_schedule' => $paymentSchedule,
            'installments_count' => $count,
            'status' => $initialStatus,
            'created_by' => $userId,
            'approved_by' => in_array($initialStatus, ['signed', 'active'], true) ? $userId : null,
            'notes' => $notes,
            'terms_snapshot' => [
                'provider_name' => 'شركة فلك القوت (الرقم الموحد: 7055666817)',
                'platform_name' => $setting->platform_name ?: 'منصة يمنان',
                'client_name' => $tenant->ngo_name,
                'client_license' => $tenant->license_number,
                'plan_name' => $plan?->name ?? 'اتفاق مخصص',
                'scope' => 'إتاحة المساحة السحابية المعزولة وكافة الوحدات التشغيلية المعتمدة (14 وحدة) مع الدعم الفني والنسخ الاحتياطي الدوري.',
                'vat_percentage' => $vatRate,
                'generated_at' => now()->toIso8601String(),
            ],
        ]);

        // Generate installments schedule
        $baseInstallment = round($total / $count, 2);
        $stepMonths = max(1, (int) floor($durationMonths / $count));

        for ($i = 1; $i <= $count; $i++) {
            $amount = $i === $count
                ? round($total - ($baseInstallment * ($count - 1)), 2)
                : $baseInstallment;
            $dueDate = Carbon::parse($startDate)->addMonths(($i - 1) * $stepMonths)->toDateString();

            $installment = SaasContractInstallment::create([
                'contract_id' => $contract->id,
                'tenant_id' => $tenant->id,
                'installment_number' => $i,
                'due_date' => $dueDate,
                'amount_sar' => $amount,
                'paid_amount_sar' => 0,
                'status' => 'due',
            ]);

            // Auto-issue linked tax invoice for each installment (or the single full payment)
            $invSeq = SubscriptionInvoice::count() + 1;
            $invNum = 'INV-' . date('Y') . '-' . str_pad((string) $invSeq, 4, '0', STR_PAD_LEFT);
            while (SubscriptionInvoice::where('invoice_number', $invNum)->exists()) {
                $invSeq++;
                $invNum = 'INV-' . date('Y') . '-' . str_pad((string) $invSeq, 4, '0', STR_PAD_LEFT);
            }

            $instSubtotal = round($amount / (1 + ($vatRate / 100)), 2);
            $instVat = round($amount - $instSubtotal, 2);

            SubscriptionInvoice::create([
                'invoice_number' => $invNum,
                'tenant_id' => $tenant->id,
                'plan_id' => $plan?->id,
                'contract_id' => $contract->id,
                'installment_id' => $installment->id,
                'subtotal_sar' => $instSubtotal,
                'discount_sar' => 0,
                'vat_sar' => $instVat,
                'total_sar' => $amount,
                'payment_method' => 'bank_transfer',
                'status' => 'pending',
                'issued_at' => now(),
                'due_date' => $dueDate,
                'notes' => "فاتورة الدفعة رقم {$i} من العقد {$contractNumber}",
            ]);
        }

        return $contract;
    }

    /**
     * List all contracts with real paid/remaining balances, installments, and receipts.
     */
    public function index(Request $request): JsonResponse
    {
        $contracts = SaasContract::with([
            'tenant:id,ngo_name,license_number,portal_logo_url,is_demo,subscription_status',
            'plan:id,name,code',
            'installments',
            'invoices',
            'receipts.recorder:id,name',
        ])->orderByDesc('created_at')->get()->map(function (SaasContract $c) {
            $paid = (float) $c->receipts->sum(fn ($r) => $r->receipt_type === 'reversal' ? -$r->amount_sar : $r->amount_sar);
            $remaining = max(0, round($c->total_amount_sar - $paid, 2));
            $nextInstallment = $c->installments->first(fn ($inst) => in_array($inst->status, ['due', 'partial', 'overdue'], true));
            $overdueCount = $c->installments->filter(
                fn ($inst) => $inst->status !== 'paid' && Carbon::parse($inst->due_date)->isPast()
            )->count();

            return [
                'id' => $c->id,
                'contract_number' => $c->contract_number,
                'contract_type' => $c->contract_type,
                'parent_contract_id' => $c->parent_contract_id,
                'tenant' => $c->tenant,
                'plan' => $c->plan,
                'agreed_amount_sar' => $c->agreed_amount_sar,
                'vat_sar' => $c->vat_sar,
                'total_amount_sar' => $c->total_amount_sar,
                'paid_sar' => round($paid, 2),
                'remaining_sar' => $remaining,
                'duration_months' => $c->duration_months,
                'start_date' => $c->start_date?->toDateString(),
                'end_date' => $c->end_date?->toDateString(),
                'payment_schedule' => $c->payment_schedule,
                'installments_count' => $c->installments_count,
                'status' => $c->status,
                'signed_by_name' => $c->signed_by_name,
                'signed_at' => $c->signed_at?->toIso8601String(),
                'terms_snapshot' => $c->terms_snapshot,
                'next_installment' => $nextInstallment ? [
                    'id' => $nextInstallment->id,
                    'installment_number' => $nextInstallment->installment_number,
                    'due_date' => $nextInstallment->due_date?->toDateString(),
                    'amount_sar' => $nextInstallment->amount_sar,
                    'paid_amount_sar' => $nextInstallment->paid_amount_sar,
                    'status' => $nextInstallment->status,
                ] : null,
                'overdue_count' => $overdueCount,
                'installments' => $c->installments,
                'invoices' => $c->invoices,
                'receipts' => $c->receipts,
                'notes' => $c->notes,
                'created_at' => $c->created_at?->toIso8601String(),
            ];
        });

        $allReceipts = SaasPaymentReceipt::with([
            'tenant:id,ngo_name,license_number,portal_logo_url,is_demo',
            'contract:id,contract_number',
            'invoice:id,invoice_number',
            'recorder:id,name',
        ])->orderByDesc('created_at')->limit(100)->get();

        // Traceable KPI summary: REAL non-demo contracts ONLY, with separate demo counter
        $realContracts = $contracts->filter(fn ($c) => !($c['tenant']?->is_demo));
        $demoContractsCount = $contracts->count() - $realContracts->count();
        $activeRealContracts = $realContracts->filter(fn ($c) => in_array($c['status'], ['active', 'signed'], true));

        $activeValueInclVat = round((float) $activeRealContracts->sum('total_amount_sar'), 2);
        $contractedMrrPreVat = round((float) $activeRealContracts->sum(
            fn ($c) => ($c['duration_months'] ?? 0) > 0 ? ((float) $c['agreed_amount_sar'] / (int) $c['duration_months']) : 0
        ), 2);
        $collectedInclVat = round((float) $realContracts->sum('paid_sar'), 2);
        $remainingInclVat = round((float) $realContracts->sum('remaining_sar'), 2);

        $overdueCount = 0;
        $dueSoonCount = 0;
        $today = Carbon::today();
        $soonLimit = Carbon::today()->addDays(14);
        foreach ($contracts as $c) {
            foreach (($c['installments'] ?? []) as $inst) {
                if ($inst->status === 'paid') continue;
                $due = Carbon::parse($inst->due_date);
                if ($due->lt($today)) {
                    $overdueCount++;
                } elseif ($due->lte($soonLimit)) {
                    $dueSoonCount++;
                }
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'summary' => [
                    'active_contracts_value_incl_vat' => $activeValueInclVat,
                    'contracted_mrr_pre_vat' => $contractedMrrPreVat,
                    'collected_incl_vat' => $collectedInclVat,
                    'remaining_incl_vat' => $remainingInclVat,
                    'real_contracts_count' => $realContracts->count(),
                    'demo_contracts_count' => $demoContractsCount,
                    'overdue_installments_count' => $overdueCount,
                    'due_soon_installments_count' => $dueSoonCount,
                ],
                'contracts' => $contracts->values(),
                'receipts' => $allReceipts,
                'tenants' => Tenant::orderBy('ngo_name')->get(['id', 'ngo_name', 'license_number', 'is_demo']),
                'plans' => SubscriptionPlan::orderBy('sort_order')->get(['id', 'name', 'code', 'price_sar', 'billing_cycle']),
            ],
        ]);
    }

    /**
     * Create a new contract (or addendum linked to parent_contract_id).
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'plan_id' => 'nullable|exists:subscription_plans,id',
            'parent_contract_id' => 'nullable|exists:saas_contracts,id',
            'contract_type' => 'nullable|in:new,renewal,addendum',
            'agreed_amount_sar' => 'required|numeric|min:0',
            'duration_months' => 'required|integer|min:1|max:60',
            'start_date' => 'required|date',
            'payment_schedule' => 'required|in:single,installments',
            'installments_count' => 'nullable|integer|min:1|max:12',
            'status' => 'nullable|in:draft,pending_signature,signed,active',
            'notes' => 'nullable|string|max:1000',
        ]);

        $tenant = Tenant::findOrFail($validated['tenant_id']);
        $endDate = Carbon::parse($validated['start_date'])->addMonths((int) $validated['duration_months'])->toDateString();

        $contract = DB::transaction(function () use ($tenant, $validated, $endDate, $request) {
            $c = self::createContractPackage(
                $tenant,
                $validated['plan_id'] ?? $tenant->plan_id,
                (float) $validated['agreed_amount_sar'],
                (int) $validated['duration_months'],
                $validated['start_date'],
                $endDate,
                $validated['payment_schedule'],
                (int) ($validated['installments_count'] ?? 1),
                $validated['contract_type'] ?? 'new',
                $validated['parent_contract_id'] ?? null,
                $validated['status'] ?? 'draft',
                $request->user()?->id,
                $validated['notes'] ?? null
            );

            AdminAuditLog::record(
                'contract_created',
                "إنشاء عقد رقم {$c->contract_number} للجمعية {$tenant->ngo_name} بمبلغ متفق عليه {$c->agreed_amount_sar} ر.س (شامل الضريبة: {$c->total_amount_sar} ر.س)",
                'contract',
                $c->id
            );

            return $c;
        });

        return response()->json(['success' => true, 'data' => $contract->load(['tenant', 'installments', 'invoices'])], 201);
    }

    /**
     * Update contract status (sign / activate / cancel). Signed contracts cannot be silently edited.
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $contract = SaasContract::with('tenant')->findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|in:draft,pending_signature,signed,active,expired,cancelled',
            'signed_by_name' => 'nullable|string|max:150',
            'notes' => 'nullable|string|max:1000',
        ]);

        $oldStatus = $contract->status;
        $contract->status = $validated['status'];

        if (in_array($validated['status'], ['signed', 'active'], true) && !$contract->signed_at) {
            $contract->signed_at = now();
            $contract->signed_by_name = $validated['signed_by_name'] ?? $request->user()?->name;
            $contract->approved_by = $request->user()?->id;
        }
        if (isset($validated['notes'])) {
            $contract->notes = $validated['notes'];
        }
        $contract->save();

        // Sync tenant active subscription if contract becomes active
        if ($validated['status'] === 'active' && $contract->tenant) {
            $contract->tenant->update([
                'plan_id' => $contract->plan_id ?? $contract->tenant->plan_id,
                'agreed_amount_sar' => $contract->agreed_amount_sar,
                'subscription_status' => 'active',
                'is_activated' => true,
                'subscription_start_at' => $contract->start_date,
                'subscription_end_at' => $contract->end_date,
            ]);
        }

        AdminAuditLog::record(
            'contract_status_updated',
            "تغيير حالة العقد {$contract->contract_number} من {$oldStatus} إلى {$contract->status}",
            'contract',
            $contract->id
        );

        return response()->json(['success' => true, 'data' => $contract]);
    }

    /**
     * Record a Payment Receipt (سند قبض) linked to a contract, installment, and invoice.
     */
    public function storeReceipt(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'contract_id' => 'required|exists:saas_contracts,id',
            'installment_id' => 'nullable|exists:saas_contract_installments,id',
            'invoice_id' => 'nullable|exists:subscription_invoices,id',
            'amount_sar' => 'required|numeric|min:1',
            'payment_date' => 'required|date',
            'payment_method' => 'required|in:bank_transfer,mada,apple_pay,cash',
            'reference_number' => 'nullable|string|max:120',
            'notes' => 'nullable|string|max:500',
        ]);

        $contract = SaasContract::with(['tenant', 'installments', 'invoices'])->findOrFail($validated['contract_id']);

        $receipt = DB::transaction(function () use ($contract, $validated, $request) {
            $seq = SaasPaymentReceipt::count() + 1;
            $receiptNumber = 'RCV-' . date('Y') . '-' . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
            while (SaasPaymentReceipt::where('receipt_number', $receiptNumber)->exists()) {
                $seq++;
                $receiptNumber = 'RCV-' . date('Y') . '-' . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
            }

            $installment = isset($validated['installment_id'])
                ? SaasContractInstallment::where('contract_id', $contract->id)->find($validated['installment_id'])
                : $contract->installments->first(fn ($i) => $i->status !== 'paid');

            $invoice = isset($validated['invoice_id'])
                ? SubscriptionInvoice::find($validated['invoice_id'])
                : ($installment ? SubscriptionInvoice::where('installment_id', $installment->id)->first() : null);

            $receipt = SaasPaymentReceipt::create([
                'receipt_number' => $receiptNumber,
                'tenant_id' => $contract->tenant_id,
                'contract_id' => $contract->id,
                'installment_id' => $installment?->id,
                'invoice_id' => $invoice?->id,
                'receipt_type' => 'receipt',
                'amount_sar' => (float) $validated['amount_sar'],
                'payment_date' => $validated['payment_date'],
                'payment_method' => $validated['payment_method'],
                'reference_number' => $validated['reference_number'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'recorded_by' => $request->user()?->id,
            ]);

            // Update installment paid amount and status
            if ($installment) {
                $installment->paid_amount_sar = round($installment->paid_amount_sar + (float) $validated['amount_sar'], 2);
                $installment->status = $installment->paid_amount_sar >= $installment->amount_sar ? 'paid' : 'partial';
                $installment->save();

                if ($invoice && $installment->status === 'paid') {
                    $invoice->update(['status' => 'paid', 'paid_at' => now(), 'payment_method' => $validated['payment_method']]);
                }
            }

            AdminAuditLog::record(
                'receipt_issued',
                "إصدار سند قبض {$receiptNumber} بمبلغ {$receipt->amount_sar} ر.س للعقد {$contract->contract_number} ({$contract->tenant->ngo_name})",
                'receipt',
                $receipt->id
            );

            return $receipt;
        });

        return response()->json(['success' => true, 'data' => $receipt->load(['tenant', 'contract', 'invoice', 'recorder'])], 201);
    }

    /**
     * Reverse a Payment Receipt via a linked Reversal Receipt (never hard-delete receipts).
     */
    public function reverseReceipt(Request $request, int $id): JsonResponse
    {
        $original = SaasPaymentReceipt::with(['contract', 'installment', 'invoice', 'tenant'])->findOrFail($id);

        if ($original->receipt_type === 'reversal') {
            return response()->json(['success' => false, 'message' => 'لا يمكن عكس سند عكسي.'], 422);
        }

        if (SaasPaymentReceipt::where('reversed_receipt_id', $original->id)->exists()) {
            return response()->json(['success' => false, 'message' => 'تم عكس هذا السند مسبقاً.'], 422);
        }

        $validated = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $reversal = DB::transaction(function () use ($original, $validated, $request) {
            $seq = SaasPaymentReceipt::count() + 1;
            $revNumber = 'REV-' . date('Y') . '-' . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
            while (SaasPaymentReceipt::where('receipt_number', $revNumber)->exists()) {
                $seq++;
                $revNumber = 'REV-' . date('Y') . '-' . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
            }

            $rev = SaasPaymentReceipt::create([
                'receipt_number' => $revNumber,
                'tenant_id' => $original->tenant_id,
                'contract_id' => $original->contract_id,
                'installment_id' => $original->installment_id,
                'invoice_id' => $original->invoice_id,
                'receipt_type' => 'reversal',
                'reversed_receipt_id' => $original->id,
                'reversal_reason' => $validated['reason'],
                'amount_sar' => $original->amount_sar,
                'payment_date' => now()->toDateString(),
                'payment_method' => $original->payment_method,
                'reference_number' => $original->receipt_number,
                'recorded_by' => $request->user()?->id,
            ]);

            if ($original->installment) {
                $inst = $original->installment;
                $inst->paid_amount_sar = max(0, round($inst->paid_amount_sar - $original->amount_sar, 2));
                $inst->status = $inst->paid_amount_sar <= 0 ? 'due' : 'partial';
                $inst->save();
            }
            if ($original->invoice) {
                $original->invoice->update(['status' => 'pending', 'paid_at' => null]);
            }

            AdminAuditLog::record(
                'receipt_reversed',
                "إصدار سند عكسي {$revNumber} لإلغاء سند القبض {$original->receipt_number} — السبب: {$validated['reason']}",
                'receipt',
                $rev->id
            );

            return $rev;
        });

        return response()->json(['success' => true, 'data' => $reversal], 201);
    }
}
