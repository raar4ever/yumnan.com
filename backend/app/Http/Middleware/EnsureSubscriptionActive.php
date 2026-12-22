<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSubscriptionActive
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        // Super admins have global access
        if ($user && $user->isSuperAdmin()) {
            return $next($request);
        }

        if (!$user || !$user->tenant) {
            return response()->json([
                'success' => false,
                'error_code' => 'TENANT_NOT_FOUND',
                'message' => 'User does not belong to any active organization.',
            ], 403);
        }

        if (!$user->tenant->isSubscriptionActive()) {
            return response()->json([
                'success' => false,
                'error_code' => 'SUBSCRIPTION_INACTIVE_OR_EXPIRED',
                'message' => 'The organization subscription is inactive or expired. Please contact the platform administration to activate or renew the license.',
                'subscription' => [
                    'status' => $user->tenant->subscription_status,
                    'start_at' => $user->tenant->subscription_start_at,
                    'end_at' => $user->tenant->subscription_end_at,
                    'is_activated' => $user->tenant->is_activated,
                ],
            ], 403);
        }

        return $next($request);
    }
}
