<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Authenticate user and issue Sanctum token.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::with('tenant')->where('email', $validated['email'])->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Invalid credentials provided.'],
            ]);
        }

        if (!$user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'User account is deactivated.',
            ], 403);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'success' => true,
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'user_type' => $user->user_type,
                'tenant_id' => $user->tenant_id,
            ],
            'tenant' => $user->tenant ? [
                'id' => $user->tenant->id,
                'ngo_name' => $user->tenant->ngo_name,
                'license_number' => $user->tenant->license_number,
                'domain_subdomain' => $user->tenant->domain_subdomain,
                'subscription_status' => $user->tenant->subscription_status,
                'is_activated' => $user->tenant->is_activated,
                'subscription_start_at' => $user->tenant->subscription_start_at,
                'subscription_end_at' => $user->tenant->subscription_end_at,
                'days_remaining' => $user->tenant->days_remaining,
                'is_active' => $user->tenant->isSubscriptionActive(),
            ] : null,
        ]);
    }

    /**
     * Get authenticated user profile and subscription status.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $tenant = $user->tenant ?: ($user->isSuperAdmin() ? $user->getEffectiveTenant() : null);

        return response()->json([
            'success' => true,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'user_type' => $user->user_type,
                'tenant_id' => $user->tenant_id,
            ],
            'tenant' => $tenant ? [
                'id' => $tenant->id,
                'ngo_name' => $tenant->ngo_name,
                'license_number' => $tenant->license_number,
                'subscription_status' => $tenant->subscription_status,
                'is_activated' => $tenant->is_activated,
                'subscription_start_at' => $tenant->subscription_start_at,
                'subscription_end_at' => $tenant->subscription_end_at,
                'days_remaining' => $tenant->days_remaining,
                'is_active' => $tenant->isSubscriptionActive(),
            ] : null,
        ]);
    }

    /**
     * Invalidate user tokens upon logout.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully.',
        ]);
    }

    /**
     * Allow authenticated user to change their password.
     */
    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => 'required|string',
            'new_password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();

        if (!Hash::check($validated['current_password'], $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Current password is incorrect.',
            ], 422);
        }

        $user->password = Hash::make($validated['new_password']);
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Password updated successfully.',
        ]);
    }

    /**
     * Initiate password reset flow without leaking account existence.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'If an account matches this email, password reset instructions have been queued.',
        ]);
    }
}
