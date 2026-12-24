<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\VolunteerOpportunity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class VolunteerController extends Controller
{
    /**
     * Get volunteer opportunities, public registrations, attendance logs, partnerships, and metrics.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $opportunities = VolunteerOpportunity::where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        $registrations = Schema::hasTable('volunteer_registrations')
            ? DB::table('volunteer_registrations')
                ->leftJoin('volunteer_opportunities', 'volunteer_opportunities.id', '=', 'volunteer_registrations.opportunity_id')
                ->where('volunteer_registrations.tenant_id', $tenantId)
                ->select('volunteer_registrations.*', 'volunteer_opportunities.title as opportunity_title')
                ->orderByDesc('volunteer_registrations.id')
                ->limit(100)
                ->get()
            : collect();

        $attendanceLogs = Schema::hasTable('volunteer_attendance_logs')
            ? DB::table('volunteer_attendance_logs')
                ->leftJoin('volunteer_opportunities', 'volunteer_opportunities.id', '=', 'volunteer_attendance_logs.opportunity_id')
                ->where('volunteer_attendance_logs.tenant_id', $tenantId)
                ->select('volunteer_attendance_logs.*', 'volunteer_opportunities.title as opportunity_title')
                ->orderByDesc('volunteer_attendance_logs.attendance_date')
                ->orderByDesc('volunteer_attendance_logs.id')
                ->limit(100)
                ->get()
            : collect();

        $partnerships = Schema::hasTable('community_partnerships')
            ? DB::table('community_partnerships')
                ->where('tenant_id', $tenantId)
                ->orderByDesc('id')
                ->get()
            : collect();

        $oppRates = $opportunities->pluck('economic_value_per_hour', 'id');
        $totalVolunteers = (int) $opportunities->sum('target_volunteers');
        $loggedHours = round((float) $attendanceLogs->sum('hours_logged'), 2);
        // Hours & economic value strictly from verified actual attendance logs (zero planned estimates)
        $totalHours = $loggedHours;
        $totalEconomicImpact = round((float) $attendanceLogs->sum(function ($log) use ($oppRates) {
            $rate = (float) ($oppRates[$log->opportunity_id] ?? 35.0);
            return ((float) $log->hours_logged) * $rate;
        }), 2);

        return response()->json([
            'success' => true,
            'data' => [
                'opportunities' => $opportunities,
                'registrations' => $registrations,
                'attendance_logs' => $attendanceLogs,
                'partnerships' => $partnerships,
                'metrics' => [
                    'total_opportunities' => $opportunities->count(),
                    'total_volunteers' => $totalVolunteers,
                    'total_hours' => $totalHours,
                    'logged_hours' => $loggedHours,
                    'pending_registrations' => $registrations->where('status', 'pending')->count(),
                    'active_partnerships' => $partnerships->where('status', 'active')->count(),
                    'total_economic_impact' => $totalEconomicImpact,
                    'hourly_value_source' => '35 ر.س/ساعة — معيار القيمة الاقتصادية لوزارة الموارد البشرية',
                ],
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'target_volunteers' => 'required|integer|min:1',
            'allocated_hours' => 'required|integer|min:1',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'economic_value_per_hour' => 'nullable|numeric|min:0',
        ]);

        $opportunity = VolunteerOpportunity::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'economic_value_per_hour' => $validated['economic_value_per_hour'] ?? 35.00,
            'status' => 'open',
        ]));

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'volunteers',
                'create',
                "إنشاء فرصة تطوعية جديدة: {$opportunity->title} (مستهدف {$opportunity->target_volunteers} متطوع)",
                ['opportunity_id' => $opportunity->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل الفرصة التطوعية بنجاح.',
            'data' => $opportunity,
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $opportunity = VolunteerOpportunity::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'target_volunteers' => 'required|integer|min:1',
            'allocated_hours' => 'required|integer|min:1',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'economic_value_per_hour' => 'nullable|numeric|min:0',
            'status' => 'nullable|in:open,in_progress,completed,cancelled',
        ]);

        $opportunity->update($validated);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'volunteers',
                'update',
                "تحديث بيانات الفرصة التطوعية: {$opportunity->title}",
                ['opportunity_id' => $opportunity->id, 'status' => $opportunity->status]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث الفرصة التطوعية بنجاح.',
            'data' => $opportunity,
        ]);
    }

    public function updateRegistrationStatus(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $validated = $request->validate([
            'status' => 'required|in:pending,approved,rejected',
        ]);

        DB::table('volunteer_registrations')
            ->where('tenant_id', $tenantId)
            ->where('id', $id)
            ->update(['status' => $validated['status'], 'updated_at' => now()]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'volunteers',
                'approve',
                "تحديث حالة طلب تسجيل متطوع #{$id} إلى ({$validated['status']})",
                ['registration_id' => $id, 'status' => $validated['status']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث حالة طلب التطوع بنجاح.',
        ]);
    }

    public function storeAttendance(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $validated = $request->validate([
            'opportunity_id' => 'nullable|exists:volunteer_opportunities,id',
            'volunteer_name' => 'required|string|max:150',
            'volunteer_phone' => 'nullable|string|max:40',
            'attendance_date' => 'required|date',
            'hours_logged' => 'required|numeric|min:0.5|max:24',
            'notes' => 'nullable|string|max:500',
        ]);

        $id = DB::table('volunteer_attendance_logs')->insertGetId([
            'tenant_id' => $tenantId,
            'opportunity_id' => $validated['opportunity_id'] ?? null,
            'volunteer_name' => $validated['volunteer_name'],
            'volunteer_phone' => $validated['volunteer_phone'] ?? null,
            'attendance_date' => $validated['attendance_date'],
            'hours_logged' => (float) $validated['hours_logged'],
            'notes' => $validated['notes'] ?? null,
            'recorded_by' => $request->user()->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'volunteers',
                'create',
                "توثيق حضور المتطوع {$validated['volunteer_name']} بواقع {$validated['hours_logged']} ساعة بتاريخ {$validated['attendance_date']}",
                ['attendance_log_id' => $id, 'hours' => (float) $validated['hours_logged']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم توثيق حضور المتطوع وساعاته التطوعية بنجاح.',
            'data' => DB::table('volunteer_attendance_logs')->find($id),
        ], 201);
    }

    public function storePartnership(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $validated = $request->validate([
            'partner_name' => 'required|string|max:180',
            'partner_type' => 'required|in:government,private,nonprofit,academic',
            'agreement_date' => 'nullable|date',
            'expiry_date' => 'nullable|date',
            'status' => 'nullable|in:active,pending,expired',
            'notes' => 'nullable|string|max:1000',
        ]);

        $id = DB::table('community_partnerships')->insertGetId([
            'tenant_id' => $tenantId,
            'partner_name' => $validated['partner_name'],
            'partner_type' => $validated['partner_type'],
            'agreement_date' => $validated['agreement_date'] ?? now()->toDateString(),
            'expiry_date' => $validated['expiry_date'] ?? null,
            'status' => $validated['status'] ?? 'active',
            'notes' => $validated['notes'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'volunteers',
                'create',
                "تسجيل شراكة مجتمعية جديدة مع {$validated['partner_name']} ({$validated['partner_type']})",
                ['partnership_id' => $id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل الشراكة المجتمعية بنجاح.',
            'data' => DB::table('community_partnerships')->find($id),
        ], 201);
    }
}
