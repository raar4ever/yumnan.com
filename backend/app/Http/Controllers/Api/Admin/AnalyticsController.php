<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\PlatformPageView;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AnalyticsController extends Controller
{
    /**
     * Lightweight public page-view tracker (called on route navigation).
     */
    public function track(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'path' => 'required|string|max:255',
            'page_title' => 'nullable|string|max:255',
            'referrer' => 'nullable|string|max:500',
            'utm_source' => 'nullable|string|max:100',
            'utm_medium' => 'nullable|string|max:100',
            'utm_campaign' => 'nullable|string|max:100',
        ]);

        $ua = (string) $request->userAgent();
        $ip = (string) $request->ip();
        $visitorHash = hash('sha256', $ip . '|' . $ua . '|' . now()->toDateString());

        $uaLower = strtolower($ua);
        $deviceType = 'desktop';
        if (str_contains($uaLower, 'ipad') || str_contains($uaLower, 'tablet')) {
            $deviceType = 'tablet';
        } elseif (str_contains($uaLower, 'mobile') || str_contains($uaLower, 'android') || str_contains($uaLower, 'iphone')) {
            $deviceType = 'mobile';
        }

        $browser = 'Other';
        if (str_contains($uaLower, 'edg')) {
            $browser = 'Edge';
        } elseif (str_contains($uaLower, 'chrome') && !str_contains($uaLower, 'edg')) {
            $browser = 'Chrome';
        } elseif (str_contains($uaLower, 'safari') && !str_contains($uaLower, 'chrome')) {
            $browser = 'Safari';
        } elseif (str_contains($uaLower, 'firefox')) {
            $browser = 'Firefox';
        }

        $os = 'Other';
        if (str_contains($uaLower, 'iphone') || str_contains($uaLower, 'ipad') || str_contains($uaLower, 'ios')) {
            $os = 'iOS';
        } elseif (str_contains($uaLower, 'android')) {
            $os = 'Android';
        } elseif (str_contains($uaLower, 'mac os') || str_contains($uaLower, 'macintosh')) {
            $os = 'macOS';
        } elseif (str_contains($uaLower, 'windows')) {
            $os = 'Windows';
        } elseif (str_contains($uaLower, 'linux')) {
            $os = 'Linux';
        }

        $referrer = $validated['referrer'] ?? null;
        $referrerHost = null;
        if ($referrer) {
            $parsedHost = parse_url($referrer, PHP_URL_HOST);
            if ($parsedHost && !str_contains($parsedHost, 'yumnan.com') && !str_contains($parsedHost, '127.0.0.1') && !str_contains($parsedHost, 'localhost')) {
                $referrerHost = preg_replace('/^www\./', '', strtolower($parsedHost));
            }
        }

        PlatformPageView::create([
            'path' => '/' . ltrim($validated['path'], '/'),
            'page_title' => $validated['page_title'] ?? null,
            'referrer' => $referrer,
            'referrer_host' => $referrerHost,
            'utm_source' => $validated['utm_source'] ?? null,
            'utm_medium' => $validated['utm_medium'] ?? null,
            'utm_campaign' => $validated['utm_campaign'] ?? null,
            'device_type' => $deviceType,
            'browser' => $browser,
            'os' => $os,
            'visitor_hash' => $visitorHash,
            'ip_address' => $ip,
            'created_at' => now(),
        ]);

        return response()->json(['success' => true], 201);
    }

    /**
     * Super Admin Traffic & Visits Analytics overview.
     */
    public function summary(Request $request): JsonResponse
    {
        $days = (int) $request->query('days', 30);
        if (!in_array($days, [7, 30, 90], true)) {
            $days = 30;
        }

        $since = now()->subDays($days - 1)->startOfDay();
        $todayStart = now()->startOfDay();

        $baseQuery = PlatformPageView::where('created_at', '>=', $since);

        $totalViews = (clone $baseQuery)->count();
        $uniqueVisitors = (clone $baseQuery)->distinct('visitor_hash')->count('visitor_hash');
        $todayViews = PlatformPageView::where('created_at', '>=', $todayStart)->count();
        $todayUnique = PlatformPageView::where('created_at', '>=', $todayStart)->distinct('visitor_hash')->count('visitor_hash');

        $mobileViews = (clone $baseQuery)->where('device_type', 'mobile')->count();
        $mobileShare = $totalViews > 0 ? round(($mobileViews / $totalViews) * 100, 1) : 0;

        // Daily series
        $rawDaily = (clone $baseQuery)
            ->select(
                DB::raw('DATE(created_at) as day'),
                DB::raw('COUNT(*) as views'),
                DB::raw('COUNT(DISTINCT visitor_hash) as visitors')
            )
            ->groupBy('day')
            ->orderBy('day')
            ->get()
            ->keyBy('day');

        $dailySeries = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $d = Carbon::today()->subDays($i)->toDateString();
            $row = $rawDaily->get($d);
            $dailySeries[] = [
                'date' => $d,
                'views' => $row ? (int) $row->views : 0,
                'visitors' => $row ? (int) $row->visitors : 0,
            ];
        }

        // Top pages
        $topPages = (clone $baseQuery)
            ->select(
                'path',
                DB::raw('COUNT(*) as views'),
                DB::raw('COUNT(DISTINCT visitor_hash) as visitors')
            )
            ->groupBy('path')
            ->orderByDesc('views')
            ->limit(10)
            ->get()
            ->map(fn ($r) => [
                'path' => $r->path,
                'views' => (int) $r->views,
                'visitors' => (int) $r->visitors,
                'share' => $totalViews > 0 ? round(($r->views / $totalViews) * 100, 1) : 0,
            ]);

        // Traffic sources (Referrers / UTM)
        $sources = (clone $baseQuery)
            ->select(
                DB::raw("COALESCE(NULLIF(utm_source, ''), NULLIF(referrer_host, ''), 'زيارة مباشرة') as source"),
                DB::raw('COUNT(*) as views')
            )
            ->groupBy('source')
            ->orderByDesc('views')
            ->limit(8)
            ->get()
            ->map(fn ($r) => [
                'source' => $r->source,
                'views' => (int) $r->views,
                'share' => $totalViews > 0 ? round(($r->views / $totalViews) * 100, 1) : 0,
            ]);

        // Devices & Browsers
        $devices = (clone $baseQuery)
            ->select('device_type', DB::raw('COUNT(*) as views'))
            ->groupBy('device_type')
            ->orderByDesc('views')
            ->get()
            ->map(fn ($r) => [
                'device' => $r->device_type,
                'views' => (int) $r->views,
                'share' => $totalViews > 0 ? round(($r->views / $totalViews) * 100, 1) : 0,
            ]);

        $browsers = (clone $baseQuery)
            ->select(DB::raw("COALESCE(browser, 'Other') as browser"), DB::raw('COUNT(*) as views'))
            ->groupBy('browser')
            ->orderByDesc('views')
            ->limit(6)
            ->get()
            ->map(fn ($r) => [
                'browser' => $r->browser,
                'views' => (int) $r->views,
            ]);

        // Recent visits
        $recentVisits = PlatformPageView::orderByDesc('created_at')
            ->limit(25)
            ->get(['id', 'path', 'page_title', 'referrer_host', 'utm_source', 'device_type', 'browser', 'os', 'created_at']);

        $setting = PlatformSetting::current();

        $internalViews = (clone $baseQuery)
            ->where(function ($q) {
                $q->where('path', 'like', '/dashboard%')
                  ->orWhere('path', 'like', '/admin%')
                  ->orWhere('path', 'like', '/login%');
            })
            ->count();
        $publicViews = max(0, $totalViews - $internalViews);

        return response()->json([
            'success' => true,
            'data' => [
                'days' => $days,
                'gtm_id' => $setting->gtm_id ?: 'GTM-NWQ2BK6X',
                'google_analytics_id' => $setting->google_analytics_id,
                'kpis' => [
                    'total_views' => $totalViews,
                    'public_views' => $publicViews,
                    'internal_views' => $internalViews,
                    'unique_visitors' => $uniqueVisitors,
                    'today_views' => $todayViews,
                    'today_unique' => $todayUnique,
                    'mobile_share' => $mobileShare,
                ],
                'daily_series' => $dailySeries,
                'top_pages' => $topPages,
                'sources' => $sources,
                'devices' => $devices,
                'browsers' => $browsers,
                'recent_visits' => $recentVisits,
            ],
        ]);
    }
}
