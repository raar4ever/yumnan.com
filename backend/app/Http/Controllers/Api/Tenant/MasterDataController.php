<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AwqafAsset;
use App\Models\Campaign;
use App\Models\ChartOfAccount;
use App\Models\CostCenter;
use App\Models\Donor;
use App\Models\Employee;
use App\Models\GeneralAssemblyMember;
use App\Models\Product;
use App\Models\ReferenceList;
use App\Models\Supplier;
use App\Models\User;
use App\Models\WaqfTenant;
use App\Models\WaqfUnit;
use App\Models\Warehouse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class MasterDataController extends Controller
{
    /**
     * Single bootstrap endpoint returning all master data & reference lists for the active tenant.
     */
    public function bootstrap(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;

        $references = ReferenceList::where(function ($q) use ($tenantId) {
            $q->whereNull('tenant_id')->orWhere('tenant_id', $tenantId);
        })
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name_ar')
            ->get()
            ->groupBy('list_type');

        $warehouses = Warehouse::with('manager:id,full_name')
            ->where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get();

        $products = Product::with(['category:id,name_ar', 'defaultUnit:id,name_ar'])
            ->where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get();

        $suppliers = Supplier::where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get();

        $waqfTenants = WaqfTenant::where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get();

        $waqfUnits = WaqfUnit::with('awqafAsset:id,waqf_name')
            ->where('tenant_id', $tenantId)
            ->orderBy('awqaf_asset_id')
            ->orderBy('unit_name')
            ->get();

        $employees = Employee::where('tenant_id', $tenantId)
            ->orderBy('full_name')
            ->get(['id', 'employee_code', 'full_name', 'job_title', 'department', 'status']);

        $users = User::where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'user_type', 'is_active']);

        $donors = Donor::where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get(['id', 'name', 'phone', 'donor_type']);

        $campaigns = Campaign::where('tenant_id', $tenantId)
            ->orderByDesc('id')
            ->get(['id', 'code', 'title', 'cost_center_id', 'status']);

        $costCenters = CostCenter::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->orderBy('center_code')
            ->get(['id', 'center_code', 'center_name', 'center_type']);

        $accounts = ChartOfAccount::where('tenant_id', $tenantId)
            ->orderBy('account_code')
            ->get(['id', 'account_code', 'account_name', 'account_type', 'level']);

        $boardMembers = GeneralAssemblyMember::where('tenant_id', $tenantId)
            ->orderBy('full_name')
            ->get(['id', 'full_name', 'membership_type as role_title']);

        $volunteers = Schema::hasTable('volunteer_registrations')
            ? DB::table('volunteer_registrations')
                ->where('tenant_id', $tenantId)
                ->orderBy('full_name')
                ->get(['id', 'full_name', 'phone', 'email', 'status'])
            : collect();

        $roles = Schema::hasTable('roles')
            ? DB::table('roles')
                ->where(function ($q) use ($tenantId) {
                    $q->where('tenant_id', $tenantId)->orWhereNull('tenant_id');
                })
                ->orderBy('id')
                ->get(['id', 'name', 'guard_name'])
                ->unique('name')
                ->values()
            : collect();

        $awqafAssets = AwqafAsset::where('tenant_id', $tenantId)
            ->orderBy('waqf_name')
            ->get(['id', 'waqf_name', 'waqf_deed_number']);

        return response()->json([
            'success' => true,
            'data' => [
                'references' => $references,
                'warehouses' => $warehouses,
                'products' => $products,
                'suppliers' => $suppliers,
                'waqf_tenants' => $waqfTenants,
                'waqf_units' => $waqfUnits,
                'awqaf_assets' => $awqafAssets,
                'employees' => $employees,
                'users' => $users,
                'donors' => $donors,
                'campaigns' => $campaigns,
                'cost_centers' => $costCenters,
                'accounts' => $accounts,
                'board_members' => $boardMembers,
                'volunteers' => $volunteers,
                'roles' => $roles,
            ],
        ]);
    }

    // ─── Warehouses CRUD ───
    public function listWarehouses(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        return response()->json([
            'success' => true,
            'data' => Warehouse::with('manager:id,full_name')->where('tenant_id', $tenantId)->orderBy('name')->get(),
        ]);
    }

    public function storeWarehouse(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $v = $request->validate([
            'code' => 'nullable|string|max:50',
            'name' => 'required|string|max:200',
            'city' => 'nullable|string|max:120',
            'location' => 'nullable|string|max:255',
            'manager_employee_id' => 'nullable|integer|exists:employees,id',
            'status' => 'nullable|in:active,inactive',
        ]);
        $seq = Warehouse::where('tenant_id', $tenantId)->count() + 1;
        $wh = Warehouse::create([
            'tenant_id' => $tenantId,
            'code' => $v['code'] ?: ('WH-' . str_pad((string) $seq, 2, '0', STR_PAD_LEFT)),
            'name' => trim($v['name']),
            'city' => $v['city'] ?? null,
            'location' => $v['location'] ?? null,
            'manager_employee_id' => $v['manager_employee_id'] ?? null,
            'status' => $v['status'] ?? 'active',
        ]);
        return response()->json(['success' => true, 'data' => $wh->load('manager:id,full_name')], 201);
    }

    public function updateWarehouse(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $wh = Warehouse::where('tenant_id', $tenantId)->findOrFail($id);
        $v = $request->validate([
            'code' => 'nullable|string|max:50',
            'name' => 'required|string|max:200',
            'city' => 'nullable|string|max:120',
            'location' => 'nullable|string|max:255',
            'manager_employee_id' => 'nullable|integer|exists:employees,id',
            'status' => 'nullable|in:active,inactive',
        ]);
        $wh->update($v);
        return response()->json(['success' => true, 'data' => $wh->fresh('manager:id,full_name')]);
    }

    public function deleteWarehouse(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        Warehouse::where('tenant_id', $tenantId)->where('id', $id)->delete();
        return response()->json(['success' => true]);
    }

    // ─── Products CRUD ───
    public function listProducts(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        return response()->json([
            'success' => true,
            'data' => Product::with(['category:id,name_ar', 'defaultUnit:id,name_ar'])
                ->where('tenant_id', $tenantId)
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function storeProduct(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $v = $request->validate([
            'code' => 'nullable|string|max:60',
            'barcode' => 'nullable|string|max:100',
            'name' => 'required|string|max:200',
            'category_id' => 'nullable|integer|exists:reference_lists,id',
            'default_unit_id' => 'nullable|integer|exists:reference_lists,id',
            'standard_value' => 'nullable|numeric|min:0',
            'track_expiry' => 'nullable|boolean',
            'is_active' => 'nullable|boolean',
        ]);
        $seq = Product::where('tenant_id', $tenantId)->count() + 1;
        $product = Product::create([
            'tenant_id' => $tenantId,
            'code' => $v['code'] ?: ('PRD-' . str_pad((string) $seq, 4, '0', STR_PAD_LEFT)),
            'barcode' => $v['barcode'] ?? null,
            'name' => trim($v['name']),
            'category_id' => $v['category_id'] ?? null,
            'default_unit_id' => $v['default_unit_id'] ?? null,
            'standard_value' => (float) ($v['standard_value'] ?? 0),
            'track_expiry' => (bool) ($v['track_expiry'] ?? false),
            'is_active' => $v['is_active'] ?? true,
        ]);
        return response()->json(['success' => true, 'data' => $product->load(['category:id,name_ar', 'defaultUnit:id,name_ar'])], 201);
    }

    public function updateProduct(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $product = Product::where('tenant_id', $tenantId)->findOrFail($id);
        $v = $request->validate([
            'code' => 'nullable|string|max:60',
            'barcode' => 'nullable|string|max:100',
            'name' => 'required|string|max:200',
            'category_id' => 'nullable|integer|exists:reference_lists,id',
            'default_unit_id' => 'nullable|integer|exists:reference_lists,id',
            'standard_value' => 'nullable|numeric|min:0',
            'track_expiry' => 'nullable|boolean',
            'is_active' => 'nullable|boolean',
        ]);
        $product->update($v);
        return response()->json(['success' => true, 'data' => $product->fresh(['category:id,name_ar', 'defaultUnit:id,name_ar'])]);
    }

    public function deleteProduct(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        Product::where('tenant_id', $tenantId)->where('id', $id)->delete();
        return response()->json(['success' => true]);
    }

    // ─── Suppliers & Workshops CRUD ───
    public function listSuppliers(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        return response()->json([
            'success' => true,
            'data' => Supplier::where('tenant_id', $tenantId)->orderBy('name')->get(),
        ]);
    }

    public function storeSupplier(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $v = $request->validate([
            'name' => 'required|string|max:200',
            'type' => 'nullable|in:supplier,workshop,both',
            'phone' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:200',
            'city' => 'nullable|string|max:120',
            'tax_number' => 'nullable|string|max:50',
            'notes' => 'nullable|string|max:1000',
            'is_active' => 'nullable|boolean',
        ]);
        $supplier = Supplier::create([
            'tenant_id' => $tenantId,
            'name' => trim($v['name']),
            'type' => $v['type'] ?? 'supplier',
            'phone' => $v['phone'] ?? null,
            'email' => $v['email'] ?? null,
            'city' => $v['city'] ?? null,
            'tax_number' => $v['tax_number'] ?? null,
            'notes' => $v['notes'] ?? null,
            'is_active' => $v['is_active'] ?? true,
        ]);
        return response()->json(['success' => true, 'data' => $supplier], 201);
    }

    public function updateSupplier(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $supplier = Supplier::where('tenant_id', $tenantId)->findOrFail($id);
        $v = $request->validate([
            'name' => 'required|string|max:200',
            'type' => 'nullable|in:supplier,workshop,both',
            'phone' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:200',
            'city' => 'nullable|string|max:120',
            'tax_number' => 'nullable|string|max:50',
            'notes' => 'nullable|string|max:1000',
            'is_active' => 'nullable|boolean',
        ]);
        $supplier->update($v);
        return response()->json(['success' => true, 'data' => $supplier->fresh()]);
    }

    public function deleteSupplier(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        Supplier::where('tenant_id', $tenantId)->where('id', $id)->delete();
        return response()->json(['success' => true]);
    }

    // ─── Reference Lists CRUD (supports inline quick-create from any SearchableSelect) ───
    public function listReferences(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $q = ReferenceList::where(function ($sub) use ($tenantId) {
            $sub->whereNull('tenant_id')->orWhere('tenant_id', $tenantId);
        })->orderBy('list_type')->orderBy('sort_order')->orderBy('name_ar');

        if ($request->filled('list_type')) {
            $q->where('list_type', $request->query('list_type'));
        }
        return response()->json(['success' => true, 'data' => $q->get()]);
    }

    public function storeReference(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $v = $request->validate([
            'list_type' => 'required|string|max:60',
            'code' => 'nullable|string|max:80',
            'name_ar' => 'required|string|max:200',
            'name_en' => 'nullable|string|max:200',
            'parent_value' => 'nullable|string|max:120',
            'sort_order' => 'nullable|integer',
        ]);
        $existing = ReferenceList::where('list_type', $v['list_type'])
            ->where(function ($q) use ($tenantId) {
                $q->whereNull('tenant_id')->orWhere('tenant_id', $tenantId);
            })
            ->where('name_ar', trim($v['name_ar']))
            ->when(!empty($v['parent_value']), fn ($q) => $q->where('parent_value', $v['parent_value']))
            ->first();
        if ($existing) {
            return response()->json(['success' => true, 'data' => $existing]);
        }

        $ref = ReferenceList::create([
            'tenant_id' => $tenantId,
            'list_type' => $v['list_type'],
            'code' => $v['code'] ?? null,
            'name_ar' => trim($v['name_ar']),
            'name_en' => $v['name_en'] ?? null,
            'parent_value' => $v['parent_value'] ?? null,
            'sort_order' => (int) ($v['sort_order'] ?? 99),
            'is_active' => true,
        ]);
        return response()->json(['success' => true, 'data' => $ref], 201);
    }

    public function deleteReference(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        // Tenants can only delete their own custom entries (never global defaults)
        ReferenceList::where('tenant_id', $tenantId)->where('id', $id)->delete();
        return response()->json(['success' => true]);
    }

    // ─── Waqf Tenants CRUD ───
    public function storeWaqfTenant(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $v = $request->validate([
            'name' => 'required|string|max:200',
            'id_or_cr' => 'nullable|string|max:50',
            'phone' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:200',
            'notes' => 'nullable|string|max:1000',
        ]);
        $wt = WaqfTenant::create([
            'tenant_id' => $tenantId,
            'name' => trim($v['name']),
            'id_or_cr' => $v['id_or_cr'] ?? null,
            'phone' => $v['phone'] ?? null,
            'email' => $v['email'] ?? null,
            'notes' => $v['notes'] ?? null,
            'is_active' => true,
        ]);
        return response()->json(['success' => true, 'data' => $wt], 201);
    }

    public function deleteWaqfTenant(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        WaqfTenant::where('tenant_id', $tenantId)->where('id', $id)->delete();
        return response()->json(['success' => true]);
    }

    // ─── Waqf Units CRUD ───
    public function storeWaqfUnit(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $v = $request->validate([
            'awqaf_asset_id' => 'required|integer|exists:awqaf_assets,id',
            'unit_code' => 'nullable|string|max:50',
            'unit_name' => 'required|string|max:200',
            'unit_type' => 'nullable|string|max:60',
            'annual_rent' => 'nullable|numeric|min:0',
            'status' => 'nullable|in:vacant,leased,maintenance',
        ]);
        $seq = WaqfUnit::where('tenant_id', $tenantId)->where('awqaf_asset_id', $v['awqaf_asset_id'])->count() + 1;
        $unit = WaqfUnit::create([
            'tenant_id' => $tenantId,
            'awqaf_asset_id' => $v['awqaf_asset_id'],
            'unit_code' => $v['unit_code'] ?: ('U-' . str_pad((string) $seq, 2, '0', STR_PAD_LEFT)),
            'unit_name' => trim($v['unit_name']),
            'unit_type' => $v['unit_type'] ?? 'apartment',
            'annual_rent' => (float) ($v['annual_rent'] ?? 0),
            'status' => $v['status'] ?? 'vacant',
        ]);
        return response()->json(['success' => true, 'data' => $unit->load('awqafAsset:id,waqf_name')], 201);
    }

    public function deleteWaqfUnit(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        WaqfUnit::where('tenant_id', $tenantId)->where('id', $id)->delete();
        return response()->json(['success' => true]);
    }
}
