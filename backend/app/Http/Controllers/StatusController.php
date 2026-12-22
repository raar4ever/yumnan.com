<?php

namespace App\Http\Controllers;

use App\Models\AidRequest;
use App\Models\Beneficiary;
use App\Models\CorrespondenceRecord;
use App\Models\DonationCart;
use App\Models\Employee;
use App\Models\GovernanceMeeting;
use App\Models\Tenant;
use App\Models\User;
use App\Models\VolunteerOpportunity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StatusController extends Controller
{
    /**
     * Display Backend Service Status & Live Platform Statistics.
     */
    public function index(Request $request)
    {
        $dbConnected = false;
        $dbLatency = 0;
        $dbError = null;

        $start = microtime(true);
        try {
            DB::connection()->getPdo();
            DB::select('SELECT 1');
            $dbLatency = round((microtime(true) - $start) * 1000, 2);
            $dbConnected = true;
        } catch (\Throwable $e) {
            $dbError = $e->getMessage();
        }

        $stats = [
            'tenants' => [
                'total' => $dbConnected ? Tenant::count() : 0,
                'active' => $dbConnected ? Tenant::where('is_activated', true)->count() : 0,
            ],
            'users' => [
                'total' => $dbConnected ? User::count() : 0,
                'super_admins' => $dbConnected ? User::where('user_type', 'super_admin')->count() : 0,
            ],
            'beneficiaries' => $dbConnected ? Beneficiary::count() : 0,
            'aid_requests' => $dbConnected ? AidRequest::count() : 0,
            'employees' => $dbConnected ? Employee::count() : 0,
            'volunteers' => $dbConnected ? VolunteerOpportunity::count() : 0,
            'governance_meetings' => $dbConnected ? GovernanceMeeting::count() : 0,
            'correspondence' => $dbConnected ? CorrespondenceRecord::count() : 0,
            'donations_completed' => $dbConnected ? (float) DonationCart::where('status', 'completed')->sum('amount') : 0,
        ];

        $system = [
            'app_name' => config('app.name', 'يُمنان - Yumnan Platform'),
            'php_version' => PHP_VERSION,
            'laravel_version' => app()->version(),
            'environment' => config('app.env'),
            'debug' => config('app.debug'),
            'server_time' => now()->setTimezone('Asia/Riyadh')->format('Y-m-d H:i:s T'),
            'db_connection' => config('database.default'),
            'db_name' => config('database.connections.' . config('database.default') . '.database'),
            'db_latency' => $dbLatency,
            'db_connected' => $dbConnected,
            'db_error' => $dbError,
            'api_base_url' => url('/api/v1'),
            'cors_origins' => config('cors.allowed_origins'),
        ];

        if ($request->wantsJson() || $request->is('api/*')) {
            return response()->json([
                'success' => true,
                'status' => $dbConnected ? 'healthy' : 'degraded',
                'system' => $system,
                'stats' => $stats,
            ]);
        }

        return view('status', compact('system', 'stats'));
    }

    /**
     * Public Health Check API for monitoring & round-trip latency testing.
     */
    public function health()
    {
        $start = microtime(true);
        $dbConnected = false;
        try {
            DB::select('SELECT 1');
            $dbConnected = true;
            $latency = round((microtime(true) - $start) * 1000, 2);
        } catch (\Throwable $e) {
            $latency = null;
        }

        return response()->json([
            'status' => $dbConnected ? 'operational' : 'error',
            'timestamp' => now()->toIso8601String(),
            'latency_ms' => $latency,
            'database' => $dbConnected ? 'connected' : 'disconnected',
            'api_version' => 'v1',
            'app_name' => config('app.name', 'Yumnan'),
        ]);
    }
}
