<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\InventoryItem;
use App\Models\InventoryTransaction;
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
            ->with(['transactions' => function ($q) {
                $q->orderBy('created_at', 'desc')->limit(5);
            }])
            ->orderBy('item_name', 'asc')
            ->get();

        $transactions = InventoryTransaction::where('tenant_id', $tenantId)
            ->with('item')
            ->orderBy('created_at', 'desc')
            ->limit(20)
            ->get();

        $totalValuation = $items->sum(function ($item) {
            return (float) $item->current_quantity * (float) $item->cost_per_unit;
        });

        $lowStockCount = $items->filter(function ($item) {
            return $item->current_quantity <= $item->min_reorder_level;
        })->count();

        $inKindReceipts = InventoryTransaction::where('tenant_id', $tenantId)
            ->where('transaction_type', 'donation_in')
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $items,
                'transactions' => $transactions,
                'metrics' => [
                    'total_items' => $items->count(),
                    'total_stock_units' => $items->sum('current_quantity'),
                    'total_inventory_valuation' => (float) $totalValuation,
                    'low_stock_count' => $lowStockCount,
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
            'item_code' => 'required|string|max:50',
            'item_name' => 'required|string|max:255',
            'category' => 'required|string|max:100',
            'unit_of_measure' => 'required|string|max:50',
            'warehouse_location' => 'required|string|max:150',
            'current_quantity' => 'required|numeric|min:0',
            'min_reorder_level' => 'required|numeric|min:0',
            'cost_per_unit' => 'required|numeric|min:0',
            'expiry_date' => 'nullable|date',
            'is_in_kind_donation' => 'nullable|boolean',
        ]);

        $item = InventoryItem::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'is_in_kind_donation' => $validated['is_in_kind_donation'] ?? true,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Inventory item created successfully',
            'data' => $item,
        ], 201);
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
            'category' => 'required|string|max:100',
            'unit_of_measure' => 'required|string|max:50',
            'warehouse_location' => 'required|string|max:150',
            'min_reorder_level' => 'required|numeric|min:0',
            'cost_per_unit' => 'required|numeric|min:0',
            'expiry_date' => 'nullable|date',
            'is_in_kind_donation' => 'nullable|boolean',
        ]);

        $item->update($validated);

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
            'transaction_type' => 'required|in:donation_in,purchase_in,distribution_out,damaged_out,adjustment',
            'quantity' => 'required|numeric|min:1',
            'unit_cost' => 'required|numeric|min:0',
            'donor_name' => 'nullable|string|max:255',
            'beneficiary_name' => 'nullable|string|max:255',
            'reference_document' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:500',
        ]);

        return DB::transaction(function () use ($tenantId, $validated) {
            $item = InventoryItem::where('tenant_id', $tenantId)
                ->findOrFail($validated['inventory_item_id']);

            $quantity = (float) $validated['quantity'];
            $unitCost = (float) $validated['unit_cost'];
            $totalCost = $quantity * $unitCost;

            // Update quantity
            if (in_array($validated['transaction_type'], ['donation_in', 'purchase_in'])) {
                $item->current_quantity += $quantity;
            } elseif (in_array($validated['transaction_type'], ['distribution_out', 'damaged_out'])) {
                if ($item->current_quantity < $quantity) {
                    abort(422, 'Insufficient quantity in stock');
                }
                $item->current_quantity -= $quantity;
            } elseif ($validated['transaction_type'] === 'adjustment') {
                $item->current_quantity = $quantity;
            }

            $item->save();

            $transaction = InventoryTransaction::create([
                'tenant_id' => $tenantId,
                'inventory_item_id' => $item->id,
                'transaction_type' => $validated['transaction_type'],
                'quantity' => $quantity,
                'unit_cost' => $unitCost,
                'total_cost' => $totalCost,
                'donor_name' => $validated['donor_name'] ?? null,
                'beneficiary_name' => $validated['beneficiary_name'] ?? null,
                'reference_document' => $validated['reference_document'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Inventory transaction recorded successfully',
                'data' => $transaction->load('item'),
            ], 201);
        });
    }
}
