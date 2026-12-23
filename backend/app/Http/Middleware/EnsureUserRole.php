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

        // Platform super admins and organization admins have full operational access
        if ($user->isSuperAdmin() || $user->user_type === 'admin') {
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
