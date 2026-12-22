<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSuperAdmin
{
    /**
     * Restrict access strictly to platform super administrators.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user || !$user->isSuperAdmin()) {
            return response()->json([
                'success' => false,
                'error_code' => 'FORBIDDEN_SUPER_ADMIN_ONLY',
                'message' => 'Access denied. Platform super administrator privileges are required.',
            ], 403);
        }

        return $next($request);
    }
}
