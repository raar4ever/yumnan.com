<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserRole
{
    /**
     * Enforce role-based access control on tenant API routes.
     * Super admins and tenant admins are always permitted.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'error_code' => 'UNAUTHENTICATED',
                'message' => 'Authentication is required.',
            ], 401);
        }

        // Platform super admins and organization admins have full operational access
        if ($user->isSuperAdmin() || $user->user_type === 'admin') {
            return $next($request);
        }

        if (!in_array($user->user_type, $roles, true)) {
            return response()->json([
                'success' => false,
                'error_code' => 'FORBIDDEN_INSUFFICIENT_ROLE',
                'message' => 'Your role does not have permission to perform this action.',
                'required_roles' => $roles,
                'current_role' => $user->user_type,
            ], 403);
        }

        return $next($request);
    }
}
