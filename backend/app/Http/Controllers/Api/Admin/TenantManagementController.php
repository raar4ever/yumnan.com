<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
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
     * List all tenants and their activation statuses.
     */
    public function index(): JsonResponse
    {
        $tenants = Tenant::withCount('users')
            ->orderBy('id', 'desc')
            ->get()
            ->map(function ($tenant) {
                return [
                    'id' => $tenant->id,
                    'ngo_name' => $tenant->ngo_name,
                    'license_number' => $tenant->license_number,
                    'domain_subdomain' => $tenant->domain_subdomain,
                    'national_address' => $tenant->national_address,
                    'tax_number' => $tenant->tax_number,
                    'subscription_status' => $tenant->subscription_status,
                    'is_activated' => $tenant->is_activated,
                    'subscription_start_at' => $tenant->subscription_start_at ? $tenant->subscription_start_at->toDateString() : null,
                    'subscription_end_at' => $tenant->subscription_end_at ? $tenant->subscription_end_at->toDateString() : null,
                    'days_remaining' => $tenant->days_remaining,
                    'users_count' => $tenant->users_count,
                    'created_at' => $tenant->created_at->toIso8601String(),
                ];
            });

        return response()->json([
            'success' => true,
            'data' => $tenants,
        ]);
    }

    /**
     * Show detailed tenant info and activation logs.
     */
    public function show($id): JsonResponse
    {
        $tenant = Tenant::with(['users', 'subscriptionLogs.performer'])->findOrFail($id);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $tenant->id,
                'ngo_name' => $tenant->ngo_name,
                'license_number' => $tenant->license_number,
                'domain_subdomain' => $tenant->domain_subdomain,
                'national_address' => $tenant->national_address,
                'tax_number' => $tenant->tax_number,
                'subscription_status' => $tenant->subscription_status,
                'is_activated' => $tenant->is_activated,
                'subscription_start_at' => $tenant->subscription_start_at ? $tenant->subscription_start_at->toDateString() : null,
                'subscription_end_at' => $tenant->subscription_end_at ? $tenant->subscription_end_at->toDateString() : null,
                'days_remaining' => $tenant->days_remaining,
                'notes' => $tenant->notes,
                'users' => $tenant->users->map(fn($u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'user_type' => $u->user_type,
                    'is_active' => $u->is_active,
                ]),
                'logs' => $tenant->subscriptionLogs->map(fn($log) => [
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
     * Register a new organization / tenant.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ngo_name' => 'required|string|max:255',
            'license_number' => 'required|string|max:100|unique:tenants,license_number',
            'domain_subdomain' => 'nullable|string|max:100|unique:tenants,domain_subdomain',
            'national_address' => 'nullable|string',
            'tax_number' => 'nullable|string|max:50',
            'admin_name' => 'required|string|max:255',
            'admin_email' => 'required|email|unique:users,email',
            'admin_phone' => 'required|string|max:25',
            'admin_password' => 'required|string|min:8',
            'period_months' => 'nullable|integer|min:1',
            'notes' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $startDate = Carbon::now()->toDateString();
            $periodMonths = $validated['period_months'] ?? 12;
            $endDate = Carbon::now()->addMonths($periodMonths)->toDateString();

            $tenant = Tenant::create([
                'ngo_name' => $validated['ngo_name'],
                'license_number' => $validated['license_number'],
                'domain_subdomain' => $validated['domain_subdomain'] ?? null,
                'national_address' => $validated['national_address'] ?? null,
                'tax_number' => $validated['tax_number'] ?? null,
                'subscription_status' => 'active',
                'subscription_start_at' => $startDate,
                'subscription_end_at' => $endDate,
                'is_activated' => true,
                'activated_by' => $request->user()->id,
                'notes' => $validated['notes'] ?? null,
            ]);

            User::create([
                'tenant_id' => $tenant->id,
                'name' => $validated['admin_name'],
                'email' => $validated['admin_email'],
                'phone' => $validated['admin_phone'],
                'password' => Hash::make($validated['admin_password']),
                'user_type' => 'admin',
                'is_active' => true,
            ]);

            TenantSubscriptionLog::create([
                'tenant_id' => $tenant->id,
                'action' => 'activated',
                'period_months' => $periodMonths,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'performed_by' => $request->user()->id,
                'notes' => 'Organization created and subscription activated by admin.',
            ]);

            // Auto-provision standard NCNP Non-profit Chart of Accounts and Cost Centers
            \App\Services\TenantProvisioningService::provisionStandardOrganization($tenant);

            return response()->json([
                'success' => true,
                'message' => 'Organization created and subscription activated successfully.',
                'tenant_id' => $tenant->id,
            ], 201);
        });
    }

    /**
     * Activate or extend tenant subscription timeframe.
     */
    public function activateSubscription(Request $request, $id): JsonResponse
    {
        $validated = $request->validate([
            'period_months' => 'nullable|integer|min:1|max:60',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'notes' => 'nullable|string',
        ]);

        $tenant = Tenant::findOrFail($id);

        $startDate = $validated['start_date'] ?? Carbon::now()->toDateString();
        if (isset($validated['end_date'])) {
            $endDate = $validated['end_date'];
            $periodMonths = (int) Carbon::parse($startDate)->diffInMonths(Carbon::parse($endDate));
        } else {
            $periodMonths = $validated['period_months'] ?? 12;
            $endDate = Carbon::parse($startDate)->addMonths($periodMonths)->toDateString();
        }

        $tenant->update([
            'subscription_status' => 'active',
            'subscription_start_at' => $startDate,
            'subscription_end_at' => $endDate,
            'is_activated' => true,
            'activated_by' => $request->user()->id,
            'notes' => $validated['notes'] ?? $tenant->notes,
        ]);

        TenantSubscriptionLog::create([
            'tenant_id' => $tenant->id,
            'action' => $tenant->wasChanged('subscription_status') ? 'activated' : 'renewed',
            'period_months' => $periodMonths,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'performed_by' => $request->user()->id,
            'notes' => $validated['notes'] ?? 'Subscription timeframe activated/extended.',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Subscription activated successfully.',
            'data' => [
                'subscription_status' => $tenant->subscription_status,
                'subscription_start_at' => $tenant->subscription_start_at->toDateString(),
                'subscription_end_at' => $tenant->subscription_end_at->toDateString(),
                'days_remaining' => $tenant->days_remaining,
            ],
        ]);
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
            'start_date' => $tenant->subscription_start_at ? $tenant->subscription_start_at->toDateString() : Carbon::now()->toDateString(),
            'end_date' => $tenant->subscription_end_at ? $tenant->subscription_end_at->toDateString() : Carbon::now()->toDateString(),
            'performed_by' => $request->user()->id,
            'notes' => $validated['reason'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Subscription suspended successfully.',
        ]);
    }
}
