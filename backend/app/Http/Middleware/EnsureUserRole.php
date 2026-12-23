<?php

namespace App\Http\Middleware;

use App\Services\RolePermissionService;
use Closure;
use Illuminate\Http\Request;
use Spatie\Permission\PermissionRegistrar;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserRole
{
    /**
     * Enforce multi-tenant RBAC powered by spatie/laravel-permission (teams mode = tenant_id).
     * Supports live operational Role Preview via X-Preview-Role for Admins / Super Admins.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'error_code' => 'UNAUTHENTICATED',
                'message' => 'يرجى تسجيل الدخول للمتابعة.',
            ], 401);
        }

        $tenantId = (int) ($user->tenant_id ?? 0);
        if ($tenantId > 0) {
            app(PermissionRegistrar::class)->setPermissionsTeamId($tenantId);
        }

        $previewRole = strtolower(trim((string) $request->header('X-Preview-Role', '')));
        $validPreviewRoles = ['distributor', 'accountant', 'auditor', 'researcher', 'board_member', 'hr_manager', 'fleet_officer', 'employee'];

        // Super admins & org admins have full access UNLESS testing a specific role via X-Preview-Role
        if ($user->isSuperAdmin() || $user->user_type === 'admin') {
            if ($previewRole === '' || $previewRole === 'admin' || !in_array($previewRole, $validPreviewRoles, true)) {
                return $next($request);
            }

            $module = RolePermissionService::resolveModuleFromPath($request->path());
            $action = RolePermissionService::resolveAction($request->method(), $request->path());
            if ($module !== null && !RolePermissionService::can($user, $module, $action, $previewRole)) {
                $roleLabel = RolePermissionService::ROLES[$previewRole] ?? $previewRole;
                return response()->json([
                    'success' => false,
                    'error_code' => 'FORBIDDEN_INSUFFICIENT_PERMISSION',
                    'message' => "معاينة دور ({$roleLabel}): ليس لديك صلاحية تنفيذ هذا الإجراء وفق مصفوفة الصلاحيات (Spatie RBAC).",
                    'module' => $module,
                    'action' => $action,
                    'current_role' => $previewRole,
                ], 403);
            }

            return $next($request);
        }

        $module = RolePermissionService::resolveModuleFromPath($request->path());
        $action = RolePermissionService::resolveAction($request->method(), $request->path());

        if ($module !== null) {
            if (!RolePermissionService::can($user, $module, $action)) {
                return response()->json([
                    'success' => false,
                    'error_code' => 'FORBIDDEN_INSUFFICIENT_PERMISSION',
                    'message' => 'ليس لديك صلاحية تنفيذ هذا الإجراء وفق مصفوفة صلاحيات دورك.',
                    'module' => $module,
                    'action' => $action,
                    'current_role' => $user->user_type,
                ], 403);
            }
            return $next($request);
        }

        if (!in_array($user->user_type, $roles, true)) {
            return response()->json([
                'success' => false,
                'error_code' => 'FORBIDDEN_INSUFFICIENT_ROLE',
                'message' => 'دورك الوظيفي لا يملك صلاحية الوصول لهذا المورد.',
                'required_roles' => $roles,
                'current_role' => $user->user_type,
            ], 403);
        }

        return $next($request);
    }
}
