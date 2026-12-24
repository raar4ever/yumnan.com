<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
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

        if ($user->tenant_id && !$user->isSuperAdmin()) {
            \App\Services\RolePermissionService::ensureTenantSpatieSetup((int) $user->tenant_id);
            app(\Spatie\Permission\PermissionRegistrar::class)->setPermissionsTeamId((int) $user->tenant_id);
            if ($user->roles()->count() === 0) {
                \App\Services\RolePermissionService::syncUserRole($user);
            }
        }

        $token = $user->createToken('auth_token')->plainTextToken;
        $permissions = $user->isSuperAdmin()
            ? []
            : \App\Services\RolePermissionService::effectivePermissions($user);

        return response()->json([
            'success' => true,
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'user_type' => $user->user_type,
                'tenant_id' => $user->tenant_id,
                'must_change_password' => (bool) ($user->must_change_password ?? false),
                'roles' => $user->isSuperAdmin() ? ['super_admin'] : $user->getRoleNames()->values()->all(),
                'permissions' => $permissions,
            ],
            'tenant' => $user->tenant ? [
                'id' => $user->tenant->id,
                'ngo_name' => $user->tenant->ngo_name,
                'license_number' => $user->tenant->license_number,
                'domain_subdomain' => $user->tenant->domain_subdomain,
                'portal_logo_url' => $user->tenant->portal_logo_url,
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
        if ($user->tenant_id && !$user->isSuperAdmin()) {
            \App\Services\RolePermissionService::ensureTenantSpatieSetup((int) $user->tenant_id);
            app(\Spatie\Permission\PermissionRegistrar::class)->setPermissionsTeamId((int) $user->tenant_id);
            if ($user->roles()->count() === 0) {
                \App\Services\RolePermissionService::syncUserRole($user);
            }
        }
        $tenant = $user->tenant ?: ($user->isSuperAdmin() ? $user->getEffectiveTenant() : null);
        $permissions = $user->isSuperAdmin()
            ? []
            : \App\Services\RolePermissionService::effectivePermissions($user);

        return response()->json([
            'success' => true,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'user_type' => $user->user_type,
                'tenant_id' => $user->tenant_id,
                'must_change_password' => (bool) ($user->must_change_password ?? false),
                'roles' => $user->isSuperAdmin() ? ['super_admin'] : $user->getRoleNames()->values()->all(),
                'permissions' => $permissions,
            ],
            'tenant' => $tenant ? [
                'id' => $tenant->id,
                'ngo_name' => $tenant->ngo_name,
                'license_number' => $tenant->license_number,
                'domain_subdomain' => $tenant->domain_subdomain,
                'portal_logo_url' => $tenant->portal_logo_url,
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

        $wasFirstLogin = (bool) $user->must_change_password;
        $user->password = Hash::make($validated['new_password']);
        $user->must_change_password = false;
        if ($wasFirstLogin && empty($user->invite_accepted_at)) {
            $user->invite_accepted_at = now();
        }
        $user->save();

        if ($wasFirstLogin && $user->tenant_id) {
            try {
                \App\Models\ActivityLog::record(
                    (int) $user->tenant_id,
                    'auth',
                    'approve',
                    "قبول الدعوة وتغيير كلمة المرور الإجباري عند أول دخول بواسطة {$user->name} ({$user->email})",
                    ['user_id' => $user->id, 'invite_accepted_at' => $user->invite_accepted_at?->toIso8601String()]
                );
            } catch (\Throwable) {}
        }

        return response()->json([
            'success' => true,
            'message' => 'Password updated successfully.',
        ]);
    }

    /**
     * Initiate password reset flow by emailing a 6-digit verification code via SMTP.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
        ]);

        $user = User::where('email', $validated['email'])
            ->where('is_active', true)
            ->first();

        if ($user) {
            $code = (string) random_int(100000, 999999);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                [
                    'token' => Hash::make($code),
                    'created_at' => now(),
                ]
            );

            try {
                PlatformSetting::applyMailConfig();
                $branding = PlatformSetting::current();
                $logoUrl = str_starts_with($branding->logo_url, 'http')
                    ? $branding->logo_url
                    : rtrim((string) env('FRONTEND_URL', 'https://yumnan.com'), '/') . $branding->logo_url;

                Mail::send('emails.password-reset-code', [
                    'userName' => $user->name,
                    'code' => $code,
                    'logoUrl' => $logoUrl,
                ], function ($message) use ($user) {
                    $message->to($user->email, $user->name)
                        ->subject('رمز التحقق لإعادة تعيين كلمة المرور — منصة يمنان');
                });
            } catch (\Throwable $e) {
                Log::error('Password reset email failed', [
                    'email' => $user->email,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'إذا كان البريد الإلكتروني مسجلاً لدينا، فقد تم إرسال رمز التحقق بنجاح.',
        ]);
    }

    /**
     * Verify 6-digit OTP code and update user password.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'code' => 'required|string|size:6',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $record = DB::table('password_reset_tokens')
            ->where('email', $validated['email'])
            ->first();

        if (
            !$record ||
            !Hash::check($validated['code'], $record->token) ||
            now()->diffInMinutes($record->created_at) > 15
        ) {
            return response()->json([
                'success' => false,
                'message' => 'رمز التحقق غير صحيح أو منتهي الصلاحية.',
            ], 422);
        }

        $user = User::where('email', $validated['email'])->first();
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'تعذر العثور على الحساب.',
            ], 404);
        }

        $user->password = Hash::make($validated['password']);
        $user->must_change_password = false;
        $user->save();
        $user->tokens()->delete();

        DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.',
        ]);
    }
}
