<?php

namespace App\Http\Middleware;

use App\Services\RolePermissionService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserRole
{
    /**
     * Enforce role-based access control on tenant API routes using the editable
     * per-tenant permission matrix (tenant_role_permissions) with strict server-side checks.
     * Super admins and tenant admins are always permitted.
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

        // Platform super admins and organization admins have full operational access,
        // UNLESS they explicitly activate an operational Role Preview via X-Preview-Role header.
        $previewRole = strtolower(trim((string) $request->header('X-Preview-Role', '')));
        $validPreviewRoles = ['accountant', 'auditor', 'researcher', 'board_member', 'hr_manager', 'fleet_officer', 'employee'];

        if ($user->isSuperAdmin() || $user->user_type === 'admin') {
            if ($previewRole === '' || $previewRole === 'admin' || !in_array($previewRole, $validPreviewRoles, true)) {
                return $next($request);
            }
            // Enforce the previewed role's live DB permissions!
            $module = RolePermissionService::resolveModuleFromPath($request->path());
            $action = RolePermissionService::resolveAction($request->method(), $request->path());
            if ($module !== null) {
                $clone = clone $user;
                $clone->user_type = $previewRole;
                // Temporarily bypass super_admin short-circuit inside RolePermissionService::can
                $roleLabel = RolePermissionService::ROLES[$previewRole] ?? $previewRole;
                $col = 'can_' . $action;
                $tenantId = (int) ($user->tenant_id ?? 0);
                $allowed = null;
                if ($tenantId > 0 && \Illuminate\Support\Facades\Schema::hasTable('tenant_role_permissions')) {
                    $row = \Illuminate\Support\Facades\DB::table('tenant_role_permissions')
                        ->where('tenant_id', $tenantId)
                        ->where('role', $previewRole)
                        ->where('module', $module)
                        ->first();
                    if ($row && property_exists($row, $col)) {
                        $allowed = (bool) $row->{$col};
                    }
                }
                if ($allowed === null) {
                    $defaults = RolePermissionService::defaultsForRole($previewRole);
                    $allowed = (bool) ($defaults[$module][$col] ?? false);
                }
                if (!$allowed) {
                    return response()->json([
                        'success' => false,
                        'error_code' => 'FORBIDDEN_INSUFFICIENT_PERMISSION',
                        'message' => "معاينة دور ({$roleLabel}): ليس لديك صلاحية تنفيذ هذا الإجراء وفق مصفوفة صلاحيات الدور.",
                        'module' => $module,
                        'action' => $action,
                        'current_role' => $previewRole,
                    ], 403);
                }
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
