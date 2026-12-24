<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\SaasContract;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantSubscriptionLog;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class TenantManagementController extends Controller
{
    /**
     * List all tenants with plan, agreed amount, demo flag, and activation status.
     */
    public function index(): JsonResponse
    {
        $tenants = Tenant::with([
            'plan:id,name,code,price_sar',
            'users' => fn ($q) => $q->where('user_type', 'admin')->limit(1),
            'contracts' => fn ($q) => $q->orderByDesc('id')->limit(1),
        ])
            ->withCount(['users', 'contracts'])
            ->orderBy('id', 'desc')
            ->get()
            ->map(function ($tenant) {
                $primaryAdmin = $tenant->users->first();
                $latestContract = $tenant->contracts->first();
                return [
                    'id' => $tenant->id,
                    'ngo_name' => $tenant->ngo_name,
                    'license_number' => $tenant->license_number,
                    'domain_subdomain' => $tenant->domain_subdomain,
                    'portal_logo_url' => $tenant->portal_logo_url,
                    'national_address' => $tenant->national_address,
                    'tax_number' => $tenant->tax_number,
                    'plan_id' => $tenant->plan_id,
                    'plan_name' => $tenant->plan?->name,
                    'agreed_amount_sar' => $tenant->agreed_amount_sar !== null ? (float) $tenant->agreed_amount_sar : null,
                    'is_demo' => (bool) $tenant->is_demo,
                    'admin_name' => $primaryAdmin?->name,
                    'admin_email' => $primaryAdmin?->email,
                    'admin_phone' => $primaryAdmin?->phone,
                    'subscription_status' => $tenant->subscription_status,
                    'is_activated' => $tenant->is_activated,
                    'subscription_start_at' => $tenant->subscription_start_at ? $tenant->subscription_start_at->toDateString() : null,
                    'subscription_end_at' => $tenant->subscription_end_at ? $tenant->subscription_end_at->toDateString() : null,
                    'days_remaining' => $tenant->days_remaining,
                    'users_count' => $tenant->users_count,
                    'contracts_count' => $tenant->contracts_count,
                    'latest_contract_number' => $latestContract?->contract_number,
                    'latest_payment_schedule' => $latestContract?->payment_schedule,
                    'latest_installments_count' => $latestContract?->installments_count,
                    'latest_duration_months' => $latestContract?->duration_months,
                    'created_at' => $tenant->created_at->toIso8601String(),
                ];
            });

        return response()->json([
            'success' => true,
            'data' => $tenants,
            'plans' => SubscriptionPlan::where('is_active', true)->orderBy('sort_order')->get(['id', 'name', 'code', 'price_sar', 'billing_cycle']),
        ]);
    }

    /**
     * Show detailed tenant info and activation logs.
     */
    public function show($id): JsonResponse
    {
        $tenant = Tenant::with(['plan', 'users', 'subscriptionLogs.performer', 'contracts'])->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $tenant->id,
                'ngo_name' => $tenant->ngo_name,
                'license_number' => $tenant->license_number,
                'domain_subdomain' => $tenant->domain_subdomain,
                'portal_logo_url' => $tenant->portal_logo_url,
                'national_address' => $tenant->national_address,
                'tax_number' => $tenant->tax_number,
                'plan_id' => $tenant->plan_id,
                'plan_name' => $tenant->plan?->name,
                'agreed_amount_sar' => $tenant->agreed_amount_sar,
                'is_demo' => (bool) $tenant->is_demo,
                'subscription_status' => $tenant->subscription_status,
                'is_activated' => $tenant->is_activated,
                'subscription_start_at' => $tenant->subscription_start_at ? $tenant->subscription_start_at->toDateString() : null,
                'subscription_end_at' => $tenant->subscription_end_at ? $tenant->subscription_end_at->toDateString() : null,
                'days_remaining' => $tenant->days_remaining,
                'notes' => $tenant->notes,
                'users' => $tenant->users->map(fn ($u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'user_type' => $u->user_type,
                    'is_active' => $u->is_active,
                ]),
                'logs' => $tenant->subscriptionLogs->map(fn ($log) => [
                    'id' => $log->id,
                    'action' => $log->action,
                    'period_months' => $log->period_months,
                    'start_date' => $log->start_date ? $log->start_date->toDateString() : null,
                    'end_date' => $log->end_date ? $log->end_date->toDateString() : null,
                    'performer_name' => $log->performer ? $log->performer->name : 'System',
                    'notes' => $log->notes,
                    'created_at' => $log->created_at->toIso8601String(),
                ]),
            ],
        ]);
    }

    /**
     * Register a new organization / tenant with plan, agreed amount, automatic contract & tax invoice.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ngo_name' => 'required|string|max:255',
            'license_number' => 'required|string|max:100|unique:tenants,license_number',
            'domain_subdomain' => 'nullable|string|max:100|unique:tenants,domain_subdomain',
            'national_address' => 'nullable|string',
            'tax_number' => 'nullable|string|max:50',
            'plan_id' => 'nullable|exists:subscription_plans,id',
            'agreed_amount_sar' => 'nullable|numeric|min:0',
            'is_demo' => 'nullable|boolean',
            'payment_schedule' => 'nullable|in:single,installments',
            'installments_count' => 'nullable|integer|min:1|max:12',
            'admin_name' => 'required|string|max:255',
            'admin_email' => 'required|email|unique:users,email',
            'admin_phone' => 'required|string|max:25',
            'admin_password' => 'required|string|min:8',
            'period_months' => 'nullable|integer|min:1|max:60',
            'notes' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $startDate = Carbon::today()->toDateString();
            $periodMonths = (int) ($validated['period_months'] ?? 12);
            $endDate = Carbon::today()->addMonths($periodMonths)->toDateString();

            $plan = !empty($validated['plan_id']) ? SubscriptionPlan::find($validated['plan_id']) : null;
            $agreedAmount = isset($validated['agreed_amount_sar']) && $validated['agreed_amount_sar'] !== ''
                ? (float) $validated['agreed_amount_sar']
                : ($plan ? (float) $plan->price_sar : 0.0);
            $isDemo = $request->boolean('is_demo', false);

            $tenant = Tenant::create([
                'ngo_name' => $validated['ngo_name'],
                'license_number' => $validated['license_number'],
                'domain_subdomain' => $validated['domain_subdomain'] ?? null,
                'national_address' => $validated['national_address'] ?? null,
                'tax_number' => $validated['tax_number'] ?? null,
                'plan_id' => $plan?->id,
                'agreed_amount_sar' => $agreedAmount,
                'subscription_status' => 'active',
                'subscription_start_at' => $startDate,
                'subscription_end_at' => $endDate,
                'is_activated' => true,
                'is_demo' => $isDemo,
                'activated_by' => $request->user()->id,
                'notes' => $validated['notes'] ?? null,
            ]);

            $adminUser = User::create([
                'tenant_id' => $tenant->id,
                'name' => $validated['admin_name'],
                'email' => $validated['admin_email'],
                'phone' => $validated['admin_phone'],
                'password' => Hash::make($validated['admin_password']),
                'user_type' => 'admin',
                'is_active' => true,
            ]);

            \App\Services\RolePermissionService::syncUserRole($adminUser);

            TenantSubscriptionLog::create([
                'tenant_id' => $tenant->id,
                'action' => 'activated',
                'period_months' => $periodMonths,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'performed_by' => $request->user()->id,
                'notes' => "تفعيل عند التسجيل — المبلغ المتفق عليه: {$agreedAmount} ر.س",
            ]);

            // Auto-generate numbered Contract + Installment Schedule + Linked Tax Invoices (for all non-zero agreements; demo orgs are excluded from real SaaS KPIs separately)
            $contract = null;
            if ($agreedAmount > 0) {
                $contract = ContractManagementController::createContractPackage(
                    $tenant,
                    $plan?->id,
                    $agreedAmount,
                    $periodMonths,
                    $startDate,
                    $endDate,
                    $validated['payment_schedule'] ?? 'single',
                    (int) ($validated['installments_count'] ?? 1),
                    'new',
                    null,
                    'active',
                    $request->user()->id,
                    $validated['notes'] ?? 'عقد تلقائي عند تسجيل وتفعيل المنظمة'
                );
            }

            // Auto-provision clean Chart of Accounts & zero-budget Cost Centers
            \App\Services\TenantProvisioningService::provisionStandardOrganization($tenant);

            AdminAuditLog::record(
                'tenant_created',
                "إنشاء وتفعيل منظمة: {$tenant->ngo_name} ({$tenant->license_number}) لمدة {$periodMonths} شهراً بمبلغ {$agreedAmount} ر.س" . ($contract ? " — عقد {$contract->contract_number} ({$contract->installments_count} دفعة)" : ' — بدون عقد (مبلغ 0)'),
                'tenant',
                $tenant->id
            );

            $message = $contract
                ? "تم تسجيل وتفعيل المنظمة وإصدار العقد ({$contract->contract_number}) وعدد {$contract->installments_count} فاتورة بنجاح."
                : 'تم تسجيل وتفعيل المنظمة بنجاح (لم يُصدر عقد لأن المبلغ المتفق عليه 0 ر.س).';

            return response()->json([
                'success' => true,
                'message' => $message,
                'tenant_id' => $tenant->id,
                'contract_number' => $contract?->contract_number,
                'installments_count' => $contract?->installments_count ?? 0,
            ], 201);
        });
    }

    /**
     * Edit organization details & primary admin info with full audit logging.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::with(['users' => fn ($q) => $q->where('user_type', 'admin')->limit(1)])->findOrFail($id);
        $primaryAdmin = $tenant->users->first();

        $validated = $request->validate([
            'ngo_name' => 'required|string|max:255',
            'license_number' => 'required|string|max:100|unique:tenants,license_number,' . $tenant->id,
            'domain_subdomain' => 'nullable|string|max:100|unique:tenants,domain_subdomain,' . $tenant->id,
            'national_address' => 'nullable|string|max:500',
            'tax_number' => 'nullable|string|max:50',
            'plan_id' => 'nullable|exists:subscription_plans,id',
            'agreed_amount_sar' => 'nullable|numeric|min:0',
            'is_demo' => 'nullable|boolean',
            'notes' => 'nullable|string|max:1000',
            'admin_name' => 'nullable|string|max:255',
            'admin_email' => 'nullable|email|unique:users,email,' . ($primaryAdmin?->id ?? 0),
            'admin_phone' => 'nullable|string|max:25',
        ]);

        $before = [
            'ngo_name' => $tenant->ngo_name,
            'license_number' => $tenant->license_number,
            'domain_subdomain' => $tenant->domain_subdomain,
            'agreed_amount_sar' => $tenant->agreed_amount_sar,
            'is_demo' => $tenant->is_demo,
        ];

        DB::transaction(function () use ($tenant, $primaryAdmin, $validated, $request, $before) {
            $tenant->update([
                'ngo_name' => $validated['ngo_name'],
                'license_number' => $validated['license_number'],
                'domain_subdomain' => $validated['domain_subdomain'] ?? $tenant->domain_subdomain,
                'national_address' => $validated['national_address'] ?? $tenant->national_address,
                'tax_number' => $validated['tax_number'] ?? $tenant->tax_number,
                'plan_id' => array_key_exists('plan_id', $validated) ? $validated['plan_id'] : $tenant->plan_id,
                'agreed_amount_sar' => array_key_exists('agreed_amount_sar', $validated) && $validated['agreed_amount_sar'] !== null
                    ? (float) $validated['agreed_amount_sar']
                    : $tenant->agreed_amount_sar,
                'is_demo' => $request->has('is_demo') ? $request->boolean('is_demo') : $tenant->is_demo,
                'notes' => $validated['notes'] ?? $tenant->notes,
            ]);

            if ($primaryAdmin) {
                $adminUpdates = [];
                if (!empty($validated['admin_name'])) $adminUpdates['name'] = $validated['admin_name'];
                if (!empty($validated['admin_email'])) $adminUpdates['email'] = $validated['admin_email'];
                if (!empty($validated['admin_phone'])) $adminUpdates['phone'] = $validated['admin_phone'];
                if (!empty($adminUpdates)) {
                    $primaryAdmin->update($adminUpdates);
                }
            }

            $changes = [];
            foreach ($before as $k => $oldVal) {
                if ((string) $tenant->{$k} !== (string) $oldVal) {
                    $changes[] = "{$k}: {$oldVal} → {$tenant->{$k}}";
                }
            }

            AdminAuditLog::record(
                'tenant_updated',
                "تعديل بيانات المنظمة {$tenant->ngo_name}" . (count($changes) ? ' (' . implode(' | ', $changes) . ')' : ''),
                'tenant',
                $tenant->id
            );
        });

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث بيانات المنظمة بنجاح وتسجيل العملية في سجل الإدارة.',
            'data' => $tenant->fresh(),
        ]);
    }

    /**
     * Activate or renew tenant subscription with Plan, Agreed Amount, Renewal Contract & Tax Invoice.
     */
    public function activateSubscription(Request $request, $id): JsonResponse
    {
        $validated = $request->validate([
            'period_months' => 'nullable|integer|min:1|max:60',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'plan_id' => 'nullable|exists:subscription_plans,id',
            'agreed_amount_sar' => 'nullable|numeric|min:0',
            'payment_schedule' => 'nullable|in:single,installments',
            'installments_count' => 'nullable|integer|min:1|max:12',
            'notes' => 'nullable|string',
        ]);

        $tenant = Tenant::findOrFail($id);

        $startDate = $validated['start_date'] ?? Carbon::today()->toDateString();
        if (isset($validated['end_date'])) {
            $endDate = $validated['end_date'];
            $periodMonths = max(1, (int) Carbon::parse($startDate)->diffInMonths(Carbon::parse($endDate)));
        } else {
            $periodMonths = (int) ($validated['period_months'] ?? 12);
            $endDate = Carbon::parse($startDate)->addMonths($periodMonths)->toDateString();
        }

        $planId = $validated['plan_id'] ?? $tenant->plan_id;
        $plan = $planId ? SubscriptionPlan::find($planId) : null;
        $agreedAmount = isset($validated['agreed_amount_sar']) && $validated['agreed_amount_sar'] !== ''
            ? (float) $validated['agreed_amount_sar']
            : ($tenant->agreed_amount_sar !== null ? (float) $tenant->agreed_amount_sar : ($plan ? (float) $plan->price_sar : 0.0));

        $previousContract = SaasContract::where('tenant_id', $tenant->id)->orderByDesc('id')->first();

        $contract = DB::transaction(function () use ($tenant, $validated, $startDate, $endDate, $periodMonths, $planId, $agreedAmount, $previousContract, $request) {
            $wasActive = $tenant->subscription_status === 'active';

            $tenant->update([
                'plan_id' => $planId,
                'agreed_amount_sar' => $agreedAmount,
                'subscription_status' => 'active',
                'subscription_start_at' => $startDate,
                'subscription_end_at' => $endDate,
                'is_activated' => true,
                'activated_by' => $request->user()->id,
                'notes' => $validated['notes'] ?? $tenant->notes,
            ]);

            TenantSubscriptionLog::create([
                'tenant_id' => $tenant->id,
                'action' => $wasActive ? 'renewed' : 'activated',
                'period_months' => $periodMonths,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'performed_by' => $request->user()->id,
                'notes' => ($validated['notes'] ?? 'تفعيل/تمديد الاشتراك') . " — المبلغ المتفق عليه: {$agreedAmount} ر.س",
            ]);

            $newContract = null;
            if ($agreedAmount > 0) {
                $newContract = ContractManagementController::createContractPackage(
                    $tenant,
                    $planId,
                    $agreedAmount,
                    $periodMonths,
                    $startDate,
                    $endDate,
                    $validated['payment_schedule'] ?? ($previousContract?->payment_schedule ?? 'single'),
                    (int) ($validated['installments_count'] ?? ($previousContract?->installments_count ?? 1)),
                    $previousContract ? 'renewal' : 'new',
                    $previousContract?->id,
                    'active',
                    $request->user()->id,
                    $validated['notes'] ?? 'عقد تجديد/تفعيل اشتراك'
                );
            }

            AdminAuditLog::record(
                $wasActive ? 'subscription_renewed' : 'subscription_activated',
                ($wasActive ? 'تمديد' : 'تفعيل') . " اشتراك {$tenant->ngo_name} لمدة {$periodMonths} شهراً بمبلغ {$agreedAmount} ر.س" . ($newContract ? " — عقد {$newContract->contract_number} ({$newContract->installments_count} دفعة)" : ' — بدون عقد (مبلغ 0)'),
                'tenant',
                $tenant->id
            );

            return $newContract;
        });

        $message = $contract
            ? "تم تفعيل/تمديد الاشتراك وإصدار العقد ({$contract->contract_number}) وعدد {$contract->installments_count} فاتورة بنجاح."
            : 'تم تفعيل/تمديد الاشتراك بنجاح (لم يُصدر عقد لأن المبلغ المتفق عليه 0 ر.س).';

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => [
                'subscription_status' => $tenant->subscription_status,
                'subscription_start_at' => $tenant->subscription_start_at->toDateString(),
                'subscription_end_at' => $tenant->subscription_end_at->toDateString(),
                'days_remaining' => $tenant->days_remaining,
                'agreed_amount_sar' => $tenant->agreed_amount_sar,
                'contract_number' => $contract?->contract_number,
                'installments_count' => $contract?->installments_count ?? 0,
            ],
        ]);
    }

    /**
     * Generate/complete a missing Contract + Installments + Linked Tax Invoices for an already-activated tenant.
     */
    public function generateMissingContract(Request $request, int $id): JsonResponse
    {
        $tenant = Tenant::findOrFail($id);

        $validated = $request->validate([
            'agreed_amount_sar' => 'nullable|numeric|min:1',
            'payment_schedule' => 'nullable|in:single,installments',
            'installments_count' => 'nullable|integer|min:1|max:12',
            'period_months' => 'nullable|integer|min:1|max:60',
            'notes' => 'nullable|string|max:1000',
        ]);

        $agreedAmount = isset($validated['agreed_amount_sar']) && $validated['agreed_amount_sar'] !== ''
            ? (float) $validated['agreed_amount_sar']
            : (float) ($tenant->agreed_amount_sar ?? 0);

        if ($agreedAmount <= 0) {
            return response()->json([
                'success' => false,
                'message' => 'يرجى تحديد مبلغ متفق عليه أكبر من 0 ر.س لإصدار العقد.',
            ], 422);
        }

        $startDate = $tenant->subscription_start_at
            ? $tenant->subscription_start_at->toDateString()
            : Carbon::today()->toDateString();
        $endDate = $tenant->subscription_end_at
            ? $tenant->subscription_end_at->toDateString()
            : Carbon::parse($startDate)->addMonths((int) ($validated['period_months'] ?? 12))->toDateString();
        $periodMonths = (int) ($validated['period_months'] ?? max(1, (int) round(Carbon::parse($startDate)->diffInDays(Carbon::parse($endDate)) / 30)));

        $contract = DB::transaction(function () use ($tenant, $validated, $agreedAmount, $periodMonths, $startDate, $endDate, $request) {
            $tenant->update(['agreed_amount_sar' => $agreedAmount]);

            $c = ContractManagementController::createContractPackage(
                $tenant,
                $tenant->plan_id,
                $agreedAmount,
                $periodMonths,
                $startDate,
                $endDate,
                $validated['payment_schedule'] ?? 'single',
                (int) ($validated['installments_count'] ?? 1),
                'new',
                null,
                'active',
                $request->user()->id,
                $validated['notes'] ?? 'استكمال وإصدار عقد لاشتراك مفعّل مسبقاً'
            );

            AdminAuditLog::record(
                'contract_generated_backfill',
                "استكمال إصدار عقد {$c->contract_number} للمنظمة {$tenant->ngo_name} بمبلغ {$agreedAmount} ر.س ({$c->installments_count} دفعة)",
                'contract',
                $c->id
            );

            return $c;
        });

        return response()->json([
            'success' => true,
            'message' => "تم إصدار العقد ({$contract->contract_number}) وعدد {$contract->installments_count} فاتورة بنجاح.",
            'data' => [
                'contract_id' => $contract->id,
                'contract_number' => $contract->contract_number,
                'installments_count' => $contract->installments_count,
            ],
        ], 201);
    }

    /**
     * Suspend an organization's subscription.
     */
    public function suspendSubscription(Request $request, $id): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        $tenant = Tenant::findOrFail($id);

        $tenant->update([
            'subscription_status' => 'suspended',
            'is_activated' => false,
            'notes' => $validated['reason'],
        ]);

        TenantSubscriptionLog::create([
            'tenant_id' => $tenant->id,
            'action' => 'suspended',
            'period_months' => null,
            'start_date' => $tenant->subscription_start_at ? $tenant->subscription_start_at->toDateString() : Carbon::today()->toDateString(),
            'end_date' => $tenant->subscription_end_at ? $tenant->subscription_end_at->toDateString() : Carbon::today()->toDateString(),
            'performed_by' => $request->user()->id,
            'notes' => $validated['reason'],
        ]);

        AdminAuditLog::record(
            'subscription_suspended',
            "تجميد اشتراك المنظمة {$tenant->ngo_name} — السبب: {$validated['reason']}",
            'tenant',
            $tenant->id
        );

        return response()->json([
            'success' => true,
            'message' => 'تم تجميد الاشتراك وتسجيل العملية في سجل الإدارة.',
        ]);
    }
}
