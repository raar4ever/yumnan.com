<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Api\BeneficiaryPortalController;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\AidDisbursement;
use App\Models\AidRequest;
use App\Models\Beneficiary;
use App\Models\BeneficiaryDependent;
use App\Models\BeneficiaryEntitlement;
use App\Models\BeneficiaryProfileRequest;
use App\Models\BeneficiaryStatusLog;
use App\Models\InventoryItem;
use App\Models\InventoryTransaction;
use App\Models\PaymentVoucher;
use App\Services\AccountingPostingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BeneficiaryPickupController extends Controller
{
    private const STATUS_LABELS = [
        'pending_verification' => 'قيد التحقق',
        'active' => 'مفعّل',
        'rejected' => 'مرفوض',
        'missing_documents' => 'ناقص مستندات',
        'suspended' => 'موقوف',
    ];

    /**
     * Update a beneficiary's verification status (with optional rejection reason & correction instructions).
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|in:pending_verification,active,rejected,missing_documents,suspended',
            'rejection_reason' => 'nullable|string|max:1000',
            'correction_instructions' => 'nullable|string|max:1000',
        ]);

        $fromStatus = (string) $beneficiary->status;
        $toStatus = $validated['status'];

        $beneficiary->status = $toStatus;
        if (in_array($toStatus, ['rejected', 'missing_documents'], true)) {
            $beneficiary->rejection_reason = $validated['rejection_reason'] ?? null;
            $beneficiary->correction_instructions = $validated['correction_instructions'] ?? null;
            $beneficiary->rejected_at = now();
        } elseif ($toStatus === 'active') {
            $beneficiary->rejection_reason = null;
            $beneficiary->correction_instructions = null;
            $beneficiary->rejected_at = null;
        }
        $beneficiary->save();
        BeneficiaryPortalController::ensureCardCode($beneficiary);

        $label = self::STATUS_LABELS[$toStatus] ?? $toStatus;
        $notes = "تم تغيير حالة ملفك إلى «{$label}»";
        if (!empty($validated['rejection_reason'])) {
            $notes .= " — السبب: {$validated['rejection_reason']}";
        }
        if (!empty($validated['correction_instructions'])) {
            $notes .= " | المطلوب: {$validated['correction_instructions']}";
        }

        BeneficiaryStatusLog::create([
            'tenant_id' => $tenantId,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'status_changed',
            'from_status' => $fromStatus,
            'to_status' => $toStatus,
            'title' => "تحديث حالة الملف: {$label}",
            'notes' => $notes,
            'actor_name' => $request->user()->name,
            'is_read' => false,
        ]);

        try {
            ActivityLog::record(
                $tenantId,
                'beneficiaries',
                'update',
                "تحديث حالة المستفيد {$beneficiary->full_name} ({$beneficiary->file_number}) إلى «{$label}»",
                ['beneficiary_id' => $beneficiary->id, 'from' => $fromStatus, 'to' => $toStatus]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم تحديث حالة المستفيد إلى «{$label}» بنجاح.",
            'data' => $beneficiary,
        ]);
    }

    /**
     * Add a family member (dependent) to a beneficiary.
     */
    public function storeDependent(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'full_name' => 'required|string|max:150',
            'relationship' => 'required|string|max:80',
            'national_id' => 'nullable|string|max:20',
            'birth_date' => 'nullable|date',
            'id_document' => 'nullable|file|mimes:pdf,jpg,jpeg,png,webp|max:5120',
        ]);

        $relRaw = mb_strtolower(trim($validated['relationship']));
        $relEnum = match (true) {
            in_array($relRaw, ['son', 'ابن'], true) => 'son',
            in_array($relRaw, ['daughter', 'ابنة', 'بنت'], true) => 'daughter',
            str_contains($relRaw, 'زوج') || in_array($relRaw, ['spouse', 'wife', 'husband'], true) => 'spouse',
            in_array($relRaw, ['father', 'أب', 'والد'], true) => 'father',
            in_array($relRaw, ['mother', 'أم', 'والدة'], true) => 'mother',
            in_array($relRaw, ['parent'], true) => 'parent',
            str_contains($relRaw, 'أخ') || str_contains($relRaw, 'أخت') || in_array($relRaw, ['sibling'], true) => 'sibling',
            default => 'other',
        };

        $docUrl = null;
        $docName = null;
        if ($request->hasFile('id_document') && $request->file('id_document')->isValid()) {
            $hostBase = rtrim($request->getSchemeAndHttpHost() ?: (string) config('app.url'), '/');
            $storedPath = $request->file('id_document')->store("tenants/{$tenantId}/beneficiaries/dependents", 'public');
            $docUrl = $hostBase . '/storage/' . $storedPath;
            $docName = $request->file('id_document')->getClientOriginalName();
        }

        $dep = BeneficiaryDependent::create([
            'beneficiary_id' => $beneficiary->id,
            'dependent_name' => trim($validated['full_name']),
            'relationship' => $relEnum,
            'national_id' => !empty($validated['national_id']) ? trim((string) $validated['national_id']) : null,
            'birth_date' => !empty($validated['birth_date']) ? $validated['birth_date'] : null,
            'id_document_url' => $docUrl,
            'id_document_name' => $docName,
        ]);

        $depCount = $beneficiary->dependents()->count();
        if ($beneficiary->family_members_count < $depCount + 1) {
            $beneficiary->family_members_count = $depCount + 1;
            $beneficiary->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'تمت إضافة فرد الأسرة بنجاح.',
            'data' => $dep,
        ], 201);
    }

    /**
     * List entitlements (ready baskets & cash pickups) + inventory items for issuing.
     */
    public function listEntitlements(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;

        $entitlements = BeneficiaryEntitlement::with([
            'beneficiary:id,file_number,full_name,phone,card_code',
            'inventoryItem:id,item_name,unit_of_measure,current_stock',
            'journalEntry:id,entry_number',
        ])
            ->where('tenant_id', $tenantId)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        $inventoryItems = InventoryItem::where('tenant_id', $tenantId)
            ->where('current_stock', '>', 0)
            ->orderBy('item_name')
            ->get(['id', 'item_code', 'item_name', 'unit_of_measure', 'current_stock', 'estimated_unit_value']);

        return response()->json([
            'success' => true,
            'data' => [
                'entitlements' => $entitlements,
                'inventory_items' => $inventoryItems,
            ],
        ]);
    }

    /**
     * Issue a ready in-kind basket OR cash disbursement pickup code for a beneficiary.
     */
    public function issueEntitlement(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;

        $validated = $request->validate([
            'beneficiary_id' => 'required|exists:beneficiaries,id',
            'entitlement_type' => 'required|in:in_kind_basket,cash_disbursement',
            'title' => 'required|string|max:255',
            'inventory_item_id' => 'nullable|exists:inventory_items,id',
            'warehouse_id' => 'nullable|exists:warehouses,id',
            'basket_template_id' => 'nullable|exists:reference_lists,id',
            'aid_disbursement_id' => 'nullable|exists:aid_disbursements,id',
            'quantity' => 'nullable|numeric|min:0.5',
            'amount' => 'nullable|numeric|min:0',
            'pickup_date' => 'nullable|date',
            'pickup_time_window' => 'nullable|string|max:100',
            'pickup_location' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:500',
        ]);

        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($validated['beneficiary_id']);
        $qty = (float) ($validated['quantity'] ?? 1);
        $amount = (float) ($validated['amount'] ?? 0);

        if ($validated['entitlement_type'] === 'in_kind_basket') {
            if (empty($validated['inventory_item_id'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'يرجى تحديد الصنف المستودعي للسلة العينية.',
                ], 422);
            }
            $item = InventoryItem::where('tenant_id', $tenantId)->findOrFail($validated['inventory_item_id']);
            if ((float) $item->current_stock < $qty) {
                return response()->json([
                    'success' => false,
                    'message' => "الرصيد المتاح من ({$item->item_name}) هو {$item->current_stock} فقط.",
                ], 422);
            }
            if ($amount <= 0) {
                $amount = round($qty * (float) $item->estimated_unit_value, 2);
            }
        } elseif ($amount <= 0 && !empty($validated['aid_disbursement_id'])) {
            $disb = AidDisbursement::where('tenant_id', $tenantId)->find($validated['aid_disbursement_id']);
            if ($disb) {
                $amount = (float) $disb->amount;
            }
        }

        do {
            $pickupCode = 'PKP-' . strtoupper(Str::random(4)) . '-' . strtoupper(Str::random(4));
        } while (BeneficiaryEntitlement::where('pickup_code', $pickupCode)->exists());

        $warehouse = !empty($validated['warehouse_id'])
            ? \App\Models\Warehouse::where('tenant_id', $tenantId)->find($validated['warehouse_id'])
            : null;
        $resolvedLocation = $warehouse?->name ?: ($validated['pickup_location'] ?? 'مقر الجمعية الرئيسي');

        $ent = BeneficiaryEntitlement::create([
            'tenant_id' => $tenantId,
            'beneficiary_id' => $beneficiary->id,
            'aid_disbursement_id' => $validated['aid_disbursement_id'] ?? null,
            'inventory_item_id' => $validated['inventory_item_id'] ?? null,
            'warehouse_id' => $warehouse?->id,
            'basket_template_id' => $validated['basket_template_id'] ?? null,
            'entitlement_type' => $validated['entitlement_type'],
            'title' => trim($validated['title']),
            'quantity' => $qty,
            'amount' => $amount,
            'pickup_code' => $pickupCode,
            'pickup_date' => $validated['pickup_date'] ?? now()->toDateString(),
            'pickup_time_window' => $validated['pickup_time_window'] ?? '9:00 ص - 2:00 م',
            'pickup_location' => $resolvedLocation,
            'status' => 'ready',
            'notes' => $validated['notes'] ?? null,
        ]);

        BeneficiaryStatusLog::create([
            'tenant_id' => $tenantId,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'entitlement_issued',
            'title' => "جاهز للاستلام: {$ent->title}",
            'notes' => "كود الاستلام: {$pickupCode} — المكان: {$ent->pickup_location}",
            'actor_name' => $request->user()->name,
            'is_read' => false,
        ]);

        try {
            $tenantModel = \App\Models\Tenant::find($tenantId);
            if ($tenantModel && !empty($beneficiary->email)) {
                \App\Services\EmailDeliveryService::send(
                    $tenantId,
                    (string) $beneficiary->email,
                    "إشعار مستحق استلام جديد ({$pickupCode}) — {$tenantModel->ngo_name}",
                    "مرحباً {$beneficiary->full_name}،\n\nتم إصدار مستحق استلام جديد ({$ent->title}) من {$tenantModel->ngo_name}.\nكود الاستلام: {$pickupCode}\nالمكان: {$ent->pickup_location}\n\nمنصة يمنان",
                    'entitlement_issued'
                );
            }
        } catch (\Throwable) {}

        try {
            ActivityLog::record(
                $tenantId,
                'beneficiaries',
                'create',
                "إصدار مستحق استلام ({$pickupCode}) للمستفيد {$beneficiary->full_name}: {$ent->title}",
                ['entitlement_id' => $ent->id, 'pickup_code' => $pickupCode]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم إصدار كود الاستلام ({$pickupCode}) بنجاح.",
            'data' => $ent->load(['beneficiary:id,file_number,full_name', 'inventoryItem:id,item_name,unit_of_measure']),
        ], 201);
    }

    /**
     * Lookup a pickup code (PKP-...), beneficiary digital card code (YMN-CRD-...),
     * or Saudi National ID / Iqama barcode (1XXXXXXXXX / 2XXXXXXXXX) before confirming delivery.
     */
    public function lookupCode(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $rawInput = \App\Support\SaudiValidators::toEnglishDigits(trim((string) $request->query('code', '')));
        $code = strtoupper($rawInput);
        if ($code === '') {
            return response()->json(['success' => false, 'message' => 'يرجى إدخال أو مسح الكود أو الهوية/الإقامة.'], 422);
        }

        // 1. Direct pickup code lookup
        $ent = BeneficiaryEntitlement::with(['beneficiary:id,file_number,full_name,national_id,phone,status,card_code,location_map_url', 'inventoryItem:id,item_name,unit_of_measure,current_stock'])
            ->where('tenant_id', $tenantId)
            ->where('pickup_code', $code)
            ->first();

        if ($ent) {
            return response()->json([
                'success' => true,
                'match_type' => 'entitlement',
                'identification_method' => 'pickup_code',
                'data' => [
                    'entitlement' => $ent,
                    'beneficiary' => [
                        'id' => $ent->beneficiary?->id,
                        'file_number' => $ent->beneficiary?->file_number,
                        'full_name' => $ent->beneficiary?->full_name,
                        'national_id_masked' => BeneficiaryPortalController::maskNationalId($ent->beneficiary?->national_id),
                        'status' => $ent->beneficiary?->status,
                        'card_code' => $ent->beneficiary?->card_code,
                        'location_map_url' => $ent->beneficiary?->location_map_url,
                    ],
                ],
            ]);
        }

        // 2. Beneficiary card code or file number lookup
        $ben = Beneficiary::where('tenant_id', $tenantId)
            ->where(function ($q) use ($code) {
                $q->where('card_code', $code)->orWhere('file_number', $code);
            })
            ->first();
        $idMethod = 'beneficiary_card';
        $matchType = 'beneficiary_card';

        // 3. Saudi National ID (1XXXXXXXXX) or Iqama (2XXXXXXXXX) — direct entry or extracted from scanned ID barcode
        if (!$ben) {
            $extractedId = null;
            if (preg_match('/^[12]\d{9}$/', $rawInput)) {
                $extractedId = $rawInput;
            } elseif (preg_match('/(?:^|\D)([12]\d{9})(?:\D|$)/', $rawInput, $m)) {
                $extractedId = $m[1];
            }

            if ($extractedId) {
                $ben = Beneficiary::where('tenant_id', $tenantId)
                    ->where('national_id', $extractedId)
                    ->first();
                $idMethod = 'national_id';
                $matchType = 'national_id';
            }
        }

        if ($ben) {
            $ready = BeneficiaryEntitlement::with(['inventoryItem:id,item_name,unit_of_measure,current_stock'])
                ->where('tenant_id', $tenantId)
                ->where('beneficiary_id', $ben->id)
                ->where('status', 'ready')
                ->orderBy('pickup_date')
                ->get();

            return response()->json([
                'success' => true,
                'match_type' => $matchType,
                'identification_method' => $idMethod,
                'data' => [
                    'beneficiary' => [
                        'id' => $ben->id,
                        'file_number' => $ben->file_number,
                        'full_name' => $ben->full_name,
                        'national_id_masked' => BeneficiaryPortalController::maskNationalId($ben->national_id),
                        'status' => $ben->status,
                        'card_code' => $ben->card_code,
                        'location_map_url' => $ben->location_map_url,
                    ],
                    'ready_entitlements' => $ready,
                ],
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'لم يُعثر على كود استلام أو بطاقة مستفيد أو هوية/إقامة مطابقة لدى هذه الجمعية.',
        ], 404);
    }

    /**
     * Confirm single-use pickup delivery:
     * - Strictly prevents duplicate redemption (lockForUpdate)
     * - In-kind basket -> deducts inventory + posts balanced accounting entry
     * - Cash disbursement -> issues PaymentVoucher + posts balanced accounting entry + marks installment disbursed
     * - Records delivery in both beneficiary timeline and NGO Audit Trail
     */
    public function confirmPickup(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $validated = $request->validate([
            'pickup_code' => 'required|string|max:40',
            'identification_method' => 'nullable|in:pickup_code,beneficiary_card,national_id',
            'notes' => 'nullable|string|max:500',
        ]);

        $idMethod = $validated['identification_method'] ?? 'pickup_code';
        $idMethodLabel = match ($idMethod) {
            'beneficiary_card' => 'بطاقة مستفيد',
            'national_id' => 'هوية/إقامة',
            default => 'كود مستحق',
        };

        $code = strtoupper(trim($validated['pickup_code']));

        return DB::transaction(function () use ($tenantId, $code, $validated, $request, $idMethod, $idMethodLabel) {
            $ent = BeneficiaryEntitlement::where('tenant_id', $tenantId)
                ->where('pickup_code', $code)
                ->lockForUpdate()
                ->first();

            if (!$ent) {
                return response()->json([
                    'success' => false,
                    'message' => 'كود الاستلام غير موجود لدى هذه الجمعية.',
                ], 404);
            }

            if ($ent->status === 'delivered') {
                $deliveredAt = $ent->delivered_at ? $ent->delivered_at->format('Y-m-d H:i') : '';
                return response()->json([
                    'success' => false,
                    'error_code' => 'ALREADY_DELIVERED',
                    'message' => "تم تسليم هذا المستحق مسبقاً بتاريخ {$deliveredAt} بواسطة ({$ent->delivered_by_name}) ولا يمكن تكرار التسليم.",
                ], 422);
            }

            if ($ent->status === 'cancelled') {
                return response()->json([
                    'success' => false,
                    'message' => 'هذا المستحق ملغى ولا يمكن تسليمه.',
                ], 422);
            }

            $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($ent->beneficiary_id);
            $journalEntry = null;
            $voucherNumber = null;
            $invTxId = null;

            if ($ent->entitlement_type === 'in_kind_basket') {
                $item = InventoryItem::where('tenant_id', $tenantId)
                    ->where('id', $ent->inventory_item_id)
                    ->lockForUpdate()
                    ->first();

                if (!$item) {
                    return response()->json(['success' => false, 'message' => 'الصنف المستودعي المرتبط غير موجود.'], 422);
                }

                if ((float) $item->current_stock < (float) $ent->quantity) {
                    return response()->json([
                        'success' => false,
                        'message' => "الرصيد المتاح في المستودع ({$item->current_stock}) غير كافٍ لتسليم الكمية ({$ent->quantity}).",
                    ], 422);
                }

                $item->current_stock = max(0, (int) $item->current_stock - (int) round((float) $ent->quantity));
                $item->save();

                $unitCost = (float) $item->estimated_unit_value;
                $totalVal = round((float) $ent->quantity * $unitCost, 2);

                if ($totalVal > 0) {
                    $progExp = AccountingPostingService::ensureAccount($tenantId, '5102', 'مصروفات البرامج والمساعدات العينية', 'expense', 'unrestricted', 2);
                    $invAcc = AccountingPostingService::ensureAccount($tenantId, '1104', 'مخزون السلال والتبرعات العينية', 'asset');
                    $desc = "صرف سلة عينية ({$item->item_name} × {$ent->quantity}) للمستفيد {$beneficiary->full_name} — كود {$ent->pickup_code}";
                    $journalEntry = AccountingPostingService::postBalancedEntry(
                        $tenantId,
                        now()->toDateString(),
                        'aid_payout',
                        $ent->id,
                        $desc,
                        [
                            ['account_id' => $progExp->id, 'debit' => $totalVal, 'credit' => 0, 'memo' => $desc],
                            ['account_id' => $invAcc->id, 'debit' => 0, 'credit' => $totalVal, 'memo' => $desc],
                        ],
                        $request->user()->id
                    );
                }

                $tx = InventoryTransaction::create([
                    'tenant_id' => $tenantId,
                    'item_id' => $item->id,
                    'transaction_type' => 'out_aid',
                    'quantity' => (int) round((float) $ent->quantity),
                    'unit_cost' => $unitCost,
                    'created_by' => $request->user()->id,
                    'journal_entry_id' => $journalEntry?->id,
                ]);
                $invTxId = $tx->id;
            } else {
                // Cash disbursement: link to AidDisbursement + PaymentVoucher + balanced Journal Entry
                $voucherNumber = AccountingPostingService::nextVoucherNumber($tenantId, 'PV');
                $amount = round((float) $ent->amount, 2);

                if ($ent->aid_disbursement_id) {
                    $disb = AidDisbursement::where('tenant_id', $tenantId)
                        ->where('id', $ent->aid_disbursement_id)
                        ->lockForUpdate()
                        ->first();
                    if ($disb && $disb->status !== 'disbursed') {
                        $amount = round((float) $disb->amount, 2);
                        $disb->status = 'disbursed';
                        $disb->disbursed_at = now();
                        $disb->reference_number = $voucherNumber;
                        $disb->save();

                        if ($disb->aid_request_id) {
                            $aidReq = AidRequest::where('tenant_id', $tenantId)->find($disb->aid_request_id);
                            if ($aidReq) {
                                $aidReq->disbursed_amount = round((float) $aidReq->disbursed_amount + $amount, 2);
                                $aidReq->save();
                            }
                        }
                    }
                }

                if ($amount > 0) {
                    PaymentVoucher::create([
                        'tenant_id' => $tenantId,
                        'voucher_number' => $voucherNumber,
                        'voucher_date' => now()->toDateString(),
                        'amount' => $amount,
                        'payee_name' => $beneficiary->full_name,
                        'payment_method' => 'bank_transfer',
                        'notes' => "صرف مستحق مساعدة بكود الاستلام {$ent->pickup_code} — {$ent->title}",
                        'status' => 'paid',
                        'created_by' => $request->user()->id,
                    ]);

                    $aidExp = AccountingPostingService::ensureAccount($tenantId, '5101', 'مصروفات المساعدات النقدية للأسر', 'expense', 'unrestricted', 2);
                    $bankAcc = AccountingPostingService::ensureAccount($tenantId, '1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset');
                    $desc = "صرف مستحق مساعدة ({$voucherNumber}) للمستفيد {$beneficiary->full_name} — كود {$ent->pickup_code}";
                    $journalEntry = AccountingPostingService::postBalancedEntry(
                        $tenantId,
                        now()->toDateString(),
                        'aid_payout',
                        $ent->id,
                        $desc,
                        [
                            ['account_id' => $aidExp->id, 'debit' => $amount, 'credit' => 0, 'memo' => $desc],
                            ['account_id' => $bankAcc->id, 'debit' => 0, 'credit' => $amount, 'memo' => $desc],
                        ],
                        $request->user()->id
                    );
                }
            }

            $ent->update([
                'status' => 'delivered',
                'delivered_at' => now(),
                'delivered_by_user_id' => $request->user()->id,
                'delivered_by_name' => $request->user()->name,
                'identification_method' => $idMethod,
                'journal_entry_id' => $journalEntry?->id,
                'voucher_number' => $voucherNumber ?? $ent->pickup_code,
                'inventory_transaction_id' => $invTxId,
                'notes' => !empty($validated['notes']) ? trim($validated['notes']) : $ent->notes,
            ]);

            $maskedId = BeneficiaryPortalController::maskNationalId($beneficiary->national_id);

            BeneficiaryStatusLog::create([
                'tenant_id' => $tenantId,
                'beneficiary_id' => $beneficiary->id,
                'event_type' => 'pickup_confirmed',
                'title' => "تم تسليم المستحق: {$ent->title}",
                'notes' => "كود الاستلام: {$ent->pickup_code} — طريقة التعريف: {$idMethodLabel} — بواسطة: {$request->user()->name}" . ($journalEntry ? " — قيد: {$journalEntry->entry_number}" : ''),
                'actor_name' => $request->user()->name,
                'is_read' => false,
            ]);

            try {
                $tenantModel = \App\Models\Tenant::find($tenantId);
                if ($tenantModel && !empty($beneficiary->email)) {
                    \App\Services\EmailDeliveryService::send(
                        $tenantId,
                        (string) $beneficiary->email,
                        "تأكيد تسليم مستحق ({$ent->pickup_code}) — {$tenantModel->ngo_name}",
                        "مرحباً {$beneficiary->full_name}،\n\nتم تأكيد استلام مستحقك ({$ent->title}) بكود {$ent->pickup_code} من {$tenantModel->ngo_name}.\n\nمنصة يمنان",
                        'pickup_confirmed'
                    );
                }
            } catch (\Throwable) {}

            try {
                ActivityLog::record(
                    $tenantId,
                    'beneficiaries',
                    'approve',
                    "تأكيد تسليم مستحق ({$ent->pickup_code}) للمستفيد {$beneficiary->full_name} (هوية: {$maskedId}) — طريقة التعريف: {$idMethodLabel}: {$ent->title}" . ($journalEntry ? " — قيد {$journalEntry->entry_number}" : ''),
                    [
                        'entitlement_id' => $ent->id,
                        'pickup_code' => $ent->pickup_code,
                        'identification_method' => $idMethod,
                        'identification_method_label' => $idMethodLabel,
                        'national_id_masked' => $maskedId,
                        'journal_entry_id' => $journalEntry?->id,
                        'inventory_transaction_id' => $invTxId,
                    ]
                );
            } catch (\Throwable) {}

            return response()->json([
                'success' => true,
                'message' => 'تم تأكيد التسليم بنجاح وتحديث سجل المستفيد والمخزون/المحاسبة.',
                'data' => [
                    'entitlement' => $ent->fresh(['beneficiary:id,file_number,full_name', 'inventoryItem:id,item_name,current_stock']),
                    'journal_entry_number' => $journalEntry?->entry_number,
                    'voucher_number' => $ent->voucher_number,
                ],
            ]);
        });
    }

    /**
     * List pending & reviewed profile update requests from beneficiaries.
     */
    public function listProfileRequests(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $rows = BeneficiaryProfileRequest::with('beneficiary:id,file_number,full_name,phone,secondary_phone,email,city,district,street,housing_type,monthly_income,monthly_rent_amount,iban,bank_name')
            ->where('tenant_id', $tenantId)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        return response()->json([
            'success' => true,
            'data' => $rows,
        ]);
    }

    /**
     * Staff reviews (approves or rejects) a beneficiary profile update request.
     */
    public function reviewProfileRequest(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $req = BeneficiaryProfileRequest::where('tenant_id', $tenantId)->findOrFail($id);

        if ($req->status !== 'pending') {
            return response()->json(['success' => false, 'message' => 'تمت مراجعة هذا الطلب مسبقاً.'], 422);
        }

        $validated = $request->validate([
            'decision' => 'required|in:approved,rejected',
            'review_notes' => 'nullable|string|max:500',
        ]);

        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($req->beneficiary_id);

        if ($validated['decision'] === 'approved') {
            $allowed = ['phone', 'city', 'housing_type', 'marital_status', 'family_members_count', 'monthly_income', 'monthly_expenses', 'iban', 'bank_name'];
            $changes = is_array($req->requested_changes_json) ? $req->requested_changes_json : [];
            foreach ($allowed as $field) {
                if (array_key_exists($field, $changes) && $changes[$field] !== null && $changes[$field] !== '') {
                    $beneficiary->{$field} = $field === 'iban' ? strtoupper(trim((string) $changes[$field])) : $changes[$field];
                }
            }
            $beneficiary->save();
        }

        $req->update([
            'status' => $validated['decision'],
            'reviewed_by' => $request->user()->id,
            'review_notes' => $validated['review_notes'] ?? null,
            'reviewed_at' => now(),
        ]);

        $decisionAr = $validated['decision'] === 'approved' ? 'اعتماد وتطبيق' : 'رفض';
        BeneficiaryStatusLog::create([
            'tenant_id' => $tenantId,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'profile_update_reviewed',
            'title' => "مراجعة طلب تعديل البيانات: {$decisionAr}",
            'notes' => $validated['review_notes'] ?? ($validated['decision'] === 'approved' ? 'تم تحديث بيانات ملفك بنجاح.' : 'لم يُعتمد طلب التعديل.'),
            'actor_name' => $request->user()->name,
            'is_read' => false,
        ]);

        try {
            ActivityLog::record(
                $tenantId,
                'beneficiaries',
                'approve',
                "{$decisionAr} طلب تعديل بيانات المستفيد {$beneficiary->full_name} ({$beneficiary->file_number})",
                ['profile_request_id' => $req->id, 'decision' => $validated['decision']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم {$decisionAr} طلب تعديل البيانات بنجاح.",
            'data' => $req,
        ]);
    }

    /**
     * Staff reviews (approves or rejects with reason) an uploaded beneficiary document.
     */
    public function reviewDocument(Request $request, int $id, string $docId): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'decision' => 'required|in:approved,rejected',
            'review_notes' => 'required_if:decision,rejected|nullable|string|max:500',
        ], [
            'review_notes.required_if' => 'يرجى كتابة سبب رفض المستند ليظهر للمستفيد.',
        ]);

        $attachments = is_array($beneficiary->attachments_json) ? $beneficiary->attachments_json : [];
        $found = false;
        $docLabel = '';

        foreach ($attachments as $idx => $item) {
            $itemId = (string) ($item['id'] ?? $idx);
            if ($itemId === $docId) {
                $found = true;
                $docLabel = (string) ($item['label'] ?? $item['file_name'] ?? 'مستند');
                $attachments[$idx]['id'] = $itemId;
                $attachments[$idx]['review_status'] = $validated['decision'];
                $attachments[$idx]['review_notes'] = $validated['review_notes'] ?? null;
                $attachments[$idx]['reviewed_at'] = now()->toIso8601String();
                $attachments[$idx]['reviewed_by'] = $request->user()->name;
                break;
            }
        }

        if (!$found) {
            return response()->json(['success' => false, 'message' => 'المستند غير موجود في ملف المستفيد.'], 404);
        }

        $beneficiary->attachments_json = $attachments;
        $beneficiary->save();

        $decisionAr = $validated['decision'] === 'approved' ? 'اعتماد' : 'رفض';
        $notesText = $validated['decision'] === 'approved'
            ? "تم اعتماد المستند ({$docLabel})." . (!empty($validated['review_notes']) ? " — {$validated['review_notes']}" : '')
            : "تم رفض المستند ({$docLabel}) — السبب: {$validated['review_notes']}";

        BeneficiaryStatusLog::create([
            'tenant_id' => $tenantId,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'document_reviewed',
            'title' => "{$decisionAr} مستند: {$docLabel}",
            'notes' => $notesText,
            'actor_name' => $request->user()->name,
            'is_read' => false,
        ]);

        try {
            ActivityLog::record(
                $tenantId,
                'beneficiaries',
                'approve',
                "{$decisionAr} مستند ({$docLabel}) للمستفيد {$beneficiary->full_name} ({$beneficiary->file_number})",
                ['beneficiary_id' => $beneficiary->id, 'doc_id' => $docId, 'decision' => $validated['decision']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم {$decisionAr} المستند بنجاح وإشعار المستفيد.",
            'data' => $beneficiary->attachments_json,
        ]);
    }
}
