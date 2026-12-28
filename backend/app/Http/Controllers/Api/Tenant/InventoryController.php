<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\InventoryItem;
use App\Models\InventoryTransaction;
use App\Services\AccountingPostingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryController extends Controller
{
    /**
     * Get inventory items, recent transactions, and stock metrics.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $items = InventoryItem::where('tenant_id', $tenantId)
            ->with([
                'warehouse:id,code,name,city',
                'product:id,code,name,barcode',
                'categoryRef:id,name_ar',
                'unitRef:id,name_ar',
                'supplier:id,name',
                'transactions' => function ($q) {
                    $q->orderBy('created_at', 'desc')->limit(5);
                },
            ])
            ->orderBy('item_name', 'asc')
            ->get();

        $transactions = InventoryTransaction::where('tenant_id', $tenantId)
            ->with(['item', 'journalEntry:id,entry_number', 'beneficiary:id,file_number,full_name'])
            ->orderBy('created_at', 'desc')
            ->limit(30)
            ->get()
            ->map(function ($tx) {
                $row = $tx->toArray();
                $unitCost = (float) (($tx->unit_cost ?? 0) > 0 ? $tx->unit_cost : ($tx->item?->estimated_unit_value ?? 0));
                $row['unit_cost'] = round($unitCost, 2);
                $row['total_cost'] = round(((float) $tx->quantity) * $unitCost, 2);
                if (!empty($tx->beneficiary)) {
                    $row['beneficiary_name'] = trim(($tx->beneficiary->file_number ? $tx->beneficiary->file_number . ' — ' : '') . ($tx->recipient_name ?: $tx->beneficiary->full_name));
                }
                if (!empty($tx->pickup_code)) {
                    $row['reference_document'] = $tx->pickup_code;
                } elseif (empty($row['reference_document'])) {
                    $row['reference_document'] = 'INV-TX-' . str_pad((string) $tx->id, 4, '0', STR_PAD_LEFT);
                }
                return $row;
            });

        $totalValuation = $items->sum(function ($item) {
            return (float) $item->current_quantity * (float) $item->cost_per_unit;
        });

        $lowStockCount = $items->filter(function ($item) {
            return $item->current_quantity <= $item->min_reorder_level;
        })->count();

        $inKindReceipts = InventoryTransaction::where('tenant_id', $tenantId)
            ->where('transaction_type', 'in_donation')
            ->count();

        $lowStockItems = $items->filter(fn ($item) => $item->current_quantity <= $item->min_reorder_level)->values();
        $expiringItems = $items->filter(function ($item) {
            return !empty($item->expiry_date) && $item->current_quantity > 0 && $item->expiry_date <= now()->addDays(30)->toDateString();
        })->values();
        $donorsList = \App\Models\Donor::where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get(['id', 'name', 'donor_number', 'phone']);
        $beneficiariesList = \App\Models\Beneficiary::where('tenant_id', $tenantId)
            ->orderBy('full_name')
            ->get(['id', 'full_name', 'file_number', 'phone']);

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $items,
                'transactions' => $transactions,
                'donors' => $donorsList,
                'beneficiaries' => $beneficiariesList,
                'low_stock_items' => $lowStockItems,
                'expiring_items' => $expiringItems,
                'metrics' => [
                    'total_items' => $items->count(),
                    'total_stock_units' => $items->sum('current_quantity'),
                    'total_inventory_valuation' => (float) $totalValuation,
                    'low_stock_count' => $lowStockItems->count(),
                    'expiring_count' => $expiringItems->count(),
                    'in_kind_receipts_count' => $inKindReceipts,
                ],
            ],
        ]);
    }

    /**
     * Register a new inventory item.
     */
    public function storeItem(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'product_id' => 'nullable|integer|exists:products,id',
            'warehouse_id' => 'nullable|integer|exists:warehouses,id',
            'category_id' => 'nullable|integer|exists:reference_lists,id',
            'unit_id' => 'nullable|integer|exists:reference_lists,id',
            'supplier_id' => 'nullable|integer|exists:suppliers,id',
            'item_code' => 'nullable|string|max:50',
            'item_name' => 'nullable|string|max:255',
            'category' => 'nullable|string|max:100',
            'unit_of_measure' => 'nullable|string|max:50',
            'warehouse_location' => 'nullable|string|max:150',
            'current_quantity' => 'required|numeric|min:0',
            'min_reorder_level' => 'required|numeric|min:0',
            'cost_per_unit' => 'required|numeric|min:0',
            'batch_number' => 'nullable|string|max:80',
            'expiry_date' => 'nullable|date',
            'is_in_kind_donation' => 'nullable|boolean',
        ]);

        $product = !empty($validated['product_id'])
            ? \App\Models\Product::where('tenant_id', $tenantId)->find($validated['product_id'])
            : null;
        $unitRef = !empty($validated['unit_id'])
            ? \App\Models\ReferenceList::find($validated['unit_id'])
            : null;

        $resolvedCode = $validated['item_code'] ?: ($product?->code ?? ('ITM-' . str_pad((string) (InventoryItem::where('tenant_id', $tenantId)->count() + 1), 4, '0', STR_PAD_LEFT)));
        $resolvedName = $validated['item_name'] ?: ($product?->name ?? '');
        $resolvedUnit = $validated['unit_of_measure'] ?: ($unitRef?->name_ar ?? 'وحدة');

        if ($resolvedName === '') {
            return response()->json(['success' => false, 'message' => 'يرجى اختيار المنتج أولاً.'], 422);
        }

        $item = InventoryItem::create([
            'tenant_id' => $tenantId,
            'product_id' => $validated['product_id'] ?? null,
            'warehouse_id' => $validated['warehouse_id'] ?? null,
            'category_id' => $validated['category_id'] ?? ($product?->category_id),
            'unit_id' => $validated['unit_id'] ?? ($product?->default_unit_id),
            'supplier_id' => $validated['supplier_id'] ?? null,
            'item_code' => $resolvedCode,
            'item_name' => $resolvedName,
            'unit_of_measure' => $resolvedUnit,
            'current_stock' => (int) $validated['current_quantity'],
            'reorder_level' => (int) $validated['min_reorder_level'],
            'estimated_unit_value' => (float) $validated['cost_per_unit'],
            'batch_number' => $validated['batch_number'] ?? null,
            'expiry_date' => $validated['expiry_date'] ?? null,
        ]);

        // Auto-post opening stock in-kind receipt JE when created with initial quantity > 0
        $openingJe = null;
        if ((int) $validated['current_quantity'] > 0 && (float) $validated['cost_per_unit'] > 0) {
            $tx = InventoryTransaction::create([
                'tenant_id' => $tenantId,
                'item_id' => $item->id,
                'transaction_type' => ($validated['is_in_kind_donation'] ?? true) ? 'in_donation' : 'in_purchase',
                'quantity' => (int) $validated['current_quantity'],
                'notes' => "رصيد افتتاحي عند تسجيل الصنف ({$item->item_name})",
                'created_by' => $request->user()->id,
            ]);
            $openingJe = AccountingPostingService::postInventoryTransaction(
                $tx,
                $item,
                (float) $validated['cost_per_unit'],
                null,
                $request->user()->id
            );
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'inventory',
                'create',
                "إضافة صنف مستودع: {$item->item_name} (الكمية: {$item->current_stock} {$item->unit_of_measure})",
                ['item_id' => $item->id, 'journal_entry' => $openingJe?->entry_number]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $openingJe
                ? "تم تسجيل الصنف وإثبات الرصيد الافتتاحي بقيد ({$openingJe->entry_number})."
                : 'Inventory item created successfully',
            'data' => $item,
        ], 201);
    }

    /**
     * Post opening inventory balance JEs AND any legacy unposted inventory transactions
     * so GL Inventory (1104) matches actual physical warehouse valuation 100%.
     */
    public function postOpeningBalances(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $programCcId = \App\Models\CostCenter::where('tenant_id', $tenantId)->where('category', 'program')->value('id')
            ?? \App\Models\CostCenter::where('tenant_id', $tenantId)->where('is_active', true)->value('id');

        $items = InventoryItem::where('tenant_id', $tenantId)->get();
        $postedCount = 0;

        // 1) Post opening balances for items that lack a posted inbound transaction
        foreach ($items as $item) {
            $hasInbound = InventoryTransaction::where('tenant_id', $tenantId)
                ->where('item_id', $item->id)
                ->whereIn('transaction_type', ['in_donation', 'in_purchase'])
                ->whereNotNull('journal_entry_id')
                ->exists();

            if (!$hasInbound) {
                $outQty = (int) InventoryTransaction::where('tenant_id', $tenantId)
                    ->where('item_id', $item->id)
                    ->whereIn('transaction_type', ['out_aid', 'out_damage'])
                    ->sum('quantity');

                $openingQty = (int) $item->current_stock + $outQty;
                $unitCost = (float) $item->estimated_unit_value;

                if ($openingQty > 0 && $unitCost > 0) {
                    $tx = InventoryTransaction::create([
                        'tenant_id' => $tenantId,
                        'item_id' => $item->id,
                        'transaction_type' => 'in_donation',
                        'quantity' => $openingQty,
                        'notes' => "إثبات رصيد افتتاحي عيني للصنف ({$item->item_name}) — {$openingQty} {$item->unit_of_measure}",
                        'created_by' => $request->user()->id,
                    ]);

                    AccountingPostingService::postInventoryTransaction($tx, $item, $unitCost, $programCcId, $request->user()->id);
                    $postedCount++;
                }
            }
        }

        // 2) Post any legacy unposted inventory movements (e.g. out_aid without journal_entry_id)
        $unpostedTxs = InventoryTransaction::with('item')
            ->where('tenant_id', $tenantId)
            ->whereNull('journal_entry_id')
            ->whereIn('transaction_type', ['in_donation', 'in_purchase', 'out_aid', 'out_damage'])
            ->get();

        foreach ($unpostedTxs as $utx) {
            if (!$utx->item) {
                continue;
            }
            $unitCost = (float) ($utx->unit_cost > 0 ? $utx->unit_cost : $utx->item->estimated_unit_value);
            if ($unitCost <= 0) {
                continue;
            }
            $je = AccountingPostingService::postInventoryTransaction($utx, $utx->item, $unitCost, $programCcId, $request->user()->id);
            if ($je) {
                $postedCount++;
            }
        }

        if ($postedCount > 0) {
            try {
                \App\Models\ActivityLog::record(
                    $tenantId,
                    'inventory',
                    'approve',
                    "مطابقة وترحيل حركات وأرصدة المخزون للمحاسبة (عدد {$postedCount} قيد)",
                    ['posted_count' => $postedCount]
                );
            } catch (\Throwable) {}
        }

        return response()->json([
            'success' => true,
            'message' => $postedCount > 0
                ? "تمت مطابقة المخزون وترحيل عدد ({$postedCount}) قيد محاسبي بنجاح."
                : 'رصيد المخزون المحاسبي مطابق للمستودع بالكامل ولا توجد حركات غير مرحّلة.',
            'data' => ['posted_count' => $postedCount],
        ]);
    }

    /**
     * Update an existing inventory item.
     */
    public function updateItem(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $item = InventoryItem::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'item_name' => 'required|string|max:255',
            'product_id' => 'nullable|exists:products,id',
            'warehouse_id' => 'nullable|exists:warehouses,id',
            'category_id' => 'nullable|exists:reference_lists,id',
            'unit_id' => 'nullable|exists:reference_lists,id',
            'supplier_id' => 'nullable|exists:suppliers,id',
            'category' => 'nullable|string|max:100',
            'unit_of_measure' => 'nullable|string|max:50',
            'warehouse_location' => 'nullable|string|max:150',
            'min_reorder_level' => 'required|numeric|min:0',
            'cost_per_unit' => 'required|numeric|min:0',
            'batch_number' => 'nullable|string|max:80',
            'expiry_date' => 'nullable|date',
            'is_in_kind_donation' => 'nullable|boolean',
        ]);

        $unitRef = !empty($validated['unit_id']) ? \App\Models\ReferenceList::find($validated['unit_id']) : null;

        $item->update([
            'item_name' => $validated['item_name'],
            'product_id' => array_key_exists('product_id', $validated) ? $validated['product_id'] : $item->product_id,
            'warehouse_id' => array_key_exists('warehouse_id', $validated) ? $validated['warehouse_id'] : $item->warehouse_id,
            'category_id' => array_key_exists('category_id', $validated) ? $validated['category_id'] : $item->category_id,
            'unit_id' => array_key_exists('unit_id', $validated) ? $validated['unit_id'] : $item->unit_id,
            'supplier_id' => array_key_exists('supplier_id', $validated) ? $validated['supplier_id'] : $item->supplier_id,
            'unit_of_measure' => $validated['unit_of_measure'] ?? $unitRef?->name_ar ?? $item->unit_of_measure,
            'reorder_level' => (int) $validated['min_reorder_level'],
            'estimated_unit_value' => (float) $validated['cost_per_unit'],
            'batch_number' => $validated['batch_number'] ?? $item->batch_number,
            'expiry_date' => $validated['expiry_date'] ?? $item->expiry_date,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Inventory item updated successfully',
            'data' => $item,
        ]);
    }


    /**
     * Record a stock transaction (receipt or disbursement).
     */
    public function storeTransaction(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'inventory_item_id' => 'required|exists:inventory_items,id',
            'transaction_type' => 'required|in:donation_in,purchase_in,distribution_out,damaged_out,in_donation,in_purchase,out_aid,out_damage,adjustment',
            'quantity' => 'required|numeric|min:1',
            'unit_cost' => 'required|numeric|min:0',
            'donor_id' => 'nullable|exists:donors,id',
            'beneficiary_id' => 'nullable|exists:beneficiaries,id',
            'supplier_id' => 'nullable|exists:suppliers,id',
            'source_warehouse_id' => 'nullable|exists:warehouses,id',
            'destination_warehouse_id' => 'nullable|exists:warehouses,id',
            'donor_name' => 'nullable|string|max:255',
            'batch_number' => 'nullable|string|max:80',
            'expiry_date' => 'nullable|date',
            'beneficiary_name' => 'nullable|string|max:255',
            'reference_document' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:500',
        ]);

        $typeMap = [
            'donation_in' => 'in_donation',
            'purchase_in' => 'in_purchase',
            'distribution_out' => 'out_aid',
            'damaged_out' => 'out_damage',
            'in_donation' => 'in_donation',
            'in_purchase' => 'in_purchase',
            'out_aid' => 'out_aid',
            'out_damage' => 'out_damage',
            'adjustment' => 'adjustment',
        ];
        $dbType = $typeMap[$validated['transaction_type']];
        $userId = $request->user()->id;

        return DB::transaction(function () use ($tenantId, $validated, $dbType, $userId, $request) {
            $item = InventoryItem::where('tenant_id', $tenantId)
                ->findOrFail($validated['inventory_item_id']);

            $quantity = (int) $validated['quantity'];
            $unitCost = isset($validated['unit_cost']) && (float) $validated['unit_cost'] > 0
                ? (float) $validated['unit_cost']
                : (float) $item->estimated_unit_value;

            // Update stock quantity on real DB column `current_stock`
            if (in_array($dbType, ['in_donation', 'in_purchase'])) {
                $item->current_stock += $quantity;
                if (!empty($validated['batch_number'])) {
                    $item->batch_number = $validated['batch_number'];
                }
                if (!empty($validated['expiry_date'])) {
                    $item->expiry_date = $validated['expiry_date'];
                }
            } elseif (in_array($dbType, ['out_aid', 'out_damage'])) {
                if ($item->current_stock < $quantity) {
                    return response()->json([
                        'success' => false,
                        'message' => "الكمية المطلوبة للصرف ({$quantity}) تتجاوز الرصيد المتاح في المستودع ({$item->current_stock}).",
                    ], 422);
                }
                $item->current_stock -= $quantity;
            } elseif ($dbType === 'adjustment') {
                $item->current_stock = $quantity;
            }

            $item->save();

            $transaction = InventoryTransaction::create([
                'tenant_id' => $tenantId,
                'item_id' => $item->id,
                'donor_id' => $validated['donor_id'] ?? null,
                'beneficiary_id' => $validated['beneficiary_id'] ?? null,
                'supplier_id' => $validated['supplier_id'] ?? null,
                'source_warehouse_id' => $validated['source_warehouse_id'] ?? null,
                'destination_warehouse_id' => $validated['destination_warehouse_id'] ?? null,
                'transaction_type' => $dbType,
                'quantity' => $quantity,
                'unit_cost' => $unitCost,
                'batch_number' => $validated['batch_number'] ?? $item->batch_number,
                'expiry_date' => $validated['expiry_date'] ?? $item->expiry_date,
                'notes' => $validated['notes'] ?? null,
                'created_by' => $userId,
            ]);

            // Link inventory movement to Program cost center (or requested cost center)
            $costCenterId = $request->input('cost_center_id')
                ?: (\App\Models\CostCenter::where('tenant_id', $tenantId)->where('category', 'program')->value('id')
                    ?? \App\Models\CostCenter::where('tenant_id', $tenantId)->where('is_active', true)->value('id'));

            // Auto-post balanced double-entry Journal Entry (Dr Inventory / Cr In-Kind Revenue, or Dr Aid Expense / Cr Inventory)
            $journalEntry = AccountingPostingService::postInventoryTransaction($transaction, $item, $unitCost, $costCenterId, $userId);

            try {
                \App\Models\ActivityLog::record(
                    $tenantId,
                    'inventory',
                    'create',
                    "حركة مستودع ({$dbType}) على {$item->item_name} بكمية {$quantity} — الرصيد الجديد: {$item->current_stock}",
                    ['transaction_id' => $transaction->id, 'journal_entry' => $journalEntry?->entry_number]
                );
            } catch (\Throwable) {}

            return response()->json([
                'success' => true,
                'message' => $journalEntry
                    ? "تم تسجيل حركة المستودع وتحديث الرصيد إلى {$item->current_stock} وترحيل القيد ({$journalEntry->entry_number})."
                    : "تم تسجيل حركة المستودع وتحديث الرصيد إلى {$item->current_stock}.",
                'data' => $transaction->fresh(['item', 'journalEntry:id,entry_number']),
                'journal_entry_number' => $journalEntry?->entry_number,
            ], 201);
        });
    }
}
