<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TransparencyDisclosure;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class SettingsController extends Controller
{
    /**
     * Get organization settings, subscription details, users, and transparency documents.
     */
    public function getSettings(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = Tenant::findOrFail($tenantId);

        $users = User::where('tenant_id', $tenantId)
            ->orderBy('created_at', 'desc')
            ->get();

        $disclosures = TransparencyDisclosure::where('tenant_id', $tenantId)
            ->orderBy('published_date', 'desc')
            ->get();

        $now = now();
        $end = $tenant->subscription_end_at ? \Carbon\Carbon::parse($tenant->subscription_end_at) : null;
        $daysRemaining = ($end && $end->isFuture()) ? (int) $now->diffInDays($end, false) : 0;

        return response()->json([
            'success' => true,
            'data' => [
                'tenant' => $tenant,
                'users' => $users,
                'disclosures' => $disclosures,
                'subscription_summary' => [
                    'status' => $tenant->subscription_status,
                    'is_activated' => (bool) $tenant->is_activated,
                    'start_date' => $tenant->subscription_start_at,
                    'end_date' => $tenant->subscription_end_at,
                    'days_remaining' => $daysRemaining,
                ],
            ],
        ]);
    }

    /**
     * Update NGO profile settings.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = Tenant::findOrFail($tenantId);

        $validated = $request->validate([
            'ngo_name' => 'required|string|max:255',
            'national_address' => 'nullable|string|max:500',
            'tax_number' => 'nullable|string|max:50',
            'domain_subdomain' => 'nullable|string|max:100|unique:tenants,domain_subdomain,' . $tenant->id,
            'notes' => 'nullable|string|max:1000',
        ]);

        $tenant->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Organization profile updated successfully',
            'data' => $tenant,
        ]);
    }

    /**
     * Store new transparency disclosure document.
     */
    public function storeDisclosure(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'document_type' => 'required|in:annual_report,financial_audit,bylaws,board_formation,ncnp_license',
            'year' => 'nullable|integer|min:2000|max:2030',
            'file_url' => 'nullable|string|max:500',
            'published_date' => 'required|date',
            'is_public' => 'nullable|boolean',
            'description' => 'nullable|string|max:1000',
        ]);

        $disclosure = TransparencyDisclosure::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'is_public' => $validated['is_public'] ?? true,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Transparency document published successfully',
            'data' => $disclosure,
        ], 201);
    }

    /**
     * Add new user to the NGO.
     */
    public function storeUser(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'phone' => 'required|string|max:25',
            'national_id' => 'nullable|string|max:20',
            'user_type' => 'required|in:admin,employee,researcher,board_member',
            'password' => 'required|string|min:6',
        ]);

        $user = User::create([
            'tenant_id' => $tenantId,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'national_id' => $validated['national_id'] ?? null,
            'user_type' => $validated['user_type'],
            'password' => Hash::make($validated['password']),
            'is_active' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'User created successfully',
            'data' => $user,
        ], 201);
    }
}
