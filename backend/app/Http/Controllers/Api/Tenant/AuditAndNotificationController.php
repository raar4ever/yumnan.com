<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Vehicle;
use App\Models\AidRequest;
use App\Models\EmployeeLeaveRequest;
use App\Models\GovernanceMeeting;
use App\Models\InventoryItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Carbon\Carbon;

class AuditAndNotificationController extends Controller
{
    /**
     * Get paginated audit trail / activity logs for the tenant.
     */
    public function activityLogs(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $query = ActivityLog::where('tenant_id', $tenantId)
            ->orderBy('created_at', 'desc')
            ->orderBy('id', 'desc');

        if ($request->has('module') && $request->module !== 'all') {
            $query->where('module', $request->module);
        }

        if ($request->has('search') && !empty($request->search)) {
            $s = $request->search;
            $query->where(function ($q) use ($s) {
                $q->where('description', 'like', "%{$s}%")
                  ->orWhere('user_name', 'like', "%{$s}%")
                  ->orWhere('action', 'like', "%{$s}%");
            });
        }

        $totalCount = (clone $query)->count();
        $limit = 200;
        $logs = $query->limit($limit)->get();

        return response()->json([
            'logs' => $logs,
            'total_count' => $totalCount,
            'limit' => $limit,
            'modules' => [
                ['id' => 'all', 'label' => 'كافة العمليات'],
                ['id' => 'financial', 'label' => 'الإدارة المالية'],
                ['id' => 'beneficiaries', 'label' => 'المستفيدين والمساعدات'],
                ['id' => 'governance', 'label' => 'الحوكمة والمجالس'],
                ['id' => 'volunteers', 'label' => 'التطوع والشراكات'],
                ['id' => 'correspondence', 'label' => 'المراسلات والاتصالات'],
                ['id' => 'fleet', 'label' => 'الأسطول والحركة'],
                ['id' => 'hr', 'label' => 'الموارد البشرية'],
                ['id' => 'inventory', 'label' => 'المخازن والمستودعات'],
                ['id' => 'auth', 'label' => 'الأمان والدخول'],
            ],
        ]);
    }

    /**
     * Get real-time aggregated notifications across all active modules.
     */
    public function notifications(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $now = Carbon::now();
        $in30Days = Carbon::now()->addDays(30);

        $notifications = [];

        // 0. Recent Beneficiary Entitlement Deliveries (for NGO manager & staff bell)
        if (\Illuminate\Support\Facades\Schema::hasTable('beneficiary_entitlements')) {
            $methodLabels = [
                'pickup_code' => 'كود مستحق',
                'beneficiary_card' => 'بطاقة مستفيد',
                'national_id' => 'هوية/إقامة',
            ];
            $recentDeliveries = \App\Models\BeneficiaryEntitlement::with('beneficiary:id,full_name,file_number')
                ->where('tenant_id', $tenantId)
                ->where('status', 'delivered')
                ->whereNotNull('delivered_at')
                ->where('delivered_at', '>=', $now->copy()->subDays(14))
                ->orderByDesc('delivered_at')
                ->limit(10)
                ->get();

            foreach ($recentDeliveries as $ent) {
                $benName = $ent->beneficiary?->full_name ?? 'مستفيد';
                $byName = $ent->delivered_by_name ?: 'موظف التوزيع';
                $mLabel = $methodLabels[$ent->identification_method ?? 'pickup_code'] ?? 'كود مستحق';
                $notifications[] = [
                    'id' => 'ent_delivered_' . $ent->id,
                    'category' => 'beneficiaries',
                    'severity' => 'success',
                    'title' => 'تم تسليم مستحق لمستفيد',
                    'message' => "تم تسليم ({$ent->title}) للمستفيد {$benName} — بواسطة {$byName} (طريقة التعريف: {$mLabel}).",
                    'target_tab' => 'distribution',
                    'time_ago' => $ent->delivered_at
                        ? $ent->delivered_at->timezone('Asia/Riyadh')->format('Y-m-d H:i')
                        : 'اليوم',
                    'created_at' => $ent->delivered_at?->toIso8601String() ?? $now->toIso8601String(),
                ];
            }
        }

        // 1. Fleet Expiring Documents
        $expiringVehicles = Vehicle::where('tenant_id', $tenantId)
            ->where(function ($q) use ($now, $in30Days) {
                $q->whereBetween('registration_expiry', [$now, $in30Days])
                  ->orWhereBetween('insurance_expiry', [$now, $in30Days])
                  ->orWhereBetween('inspection_expiry', [$now, $in30Days]);
            })->get();

        foreach ($expiringVehicles as $veh) {
            $notifications[] = [
                'id' => 'veh_' . $veh->id,
                'category' => 'fleet',
                'severity' => 'warning',
                'title' => 'وثيقة مركبة تقترب من الانتهاء',
                'message' => "المركبة ({$veh->make_model} - لوحة {$veh->plate_number}) تتطلب تجديد الوثائق الرسمية خلال 30 يوماً.",
                'target_tab' => 'fleet',
                'time_ago' => 'اليوم',
                'created_at' => $now->toIso8601String(),
            ];
        }

        // 2. Pending Aid Requests (لجنة المساعدات)
        $pendingAid = AidRequest::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->count();

        if ($pendingAid > 0) {
            $notifications[] = [
                'id' => 'aid_pending',
                'category' => 'beneficiaries',
                'severity' => 'info',
                'title' => 'طلبات مساعدات معلقة للدراسة',
                'message' => "يوجد {$pendingAid} طلب إعانة بحاجة إلى دراسة الباحث الاجتماعي واعتماد لجنة المساعدات.",
                'target_tab' => 'beneficiaries',
                'time_ago' => 'مستمر',
                'created_at' => $now->toIso8601String(),
            ];
        }

        // 3. Pending HR Leaves
        $pendingLeaves = EmployeeLeaveRequest::where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->count();

        if ($pendingLeaves > 0) {
            $notifications[] = [
                'id' => 'hr_leaves',
                'category' => 'hr',
                'severity' => 'info',
                'title' => 'طلبات إجازات معلقة',
                'message' => "يوجد {$pendingLeaves} طلب إجازة موظفين بانتظار الاعتماد الإداري.",
                'target_tab' => 'hr',
                'time_ago' => 'مستمر',
                'created_at' => $now->toIso8601String(),
            ];
        }

        // 4. Upcoming Board Meetings
        $upcomingMeetings = GovernanceMeeting::where('tenant_id', $tenantId)
            ->where('status', 'scheduled')
            ->whereBetween('meeting_date', [$now->toDateString(), $now->copy()->addDays(14)->toDateString()])
            ->get();

        foreach ($upcomingMeetings as $m) {
            $meetingDateStr = $m->meeting_date ? $m->meeting_date->toDateString() : '';
            $notifications[] = [
                'id' => 'meeting_' . $m->id,
                'category' => 'governance',
                'severity' => 'success',
                'title' => 'اجتماع مجلس إدارة قادم',
                'message' => "اجتماع المجلس بعنوان: ({$m->meeting_title}) مقرر عقده بتاريخ {$meetingDateStr}.",
                'target_tab' => 'governance',
                'time_ago' => 'قريباً',
                'created_at' => $now->toIso8601String(),
            ];
        }

        // 5. Low Inventory Items & Expiring Batches
        $lowStockItems = InventoryItem::where('tenant_id', $tenantId)
            ->whereColumn('current_stock', '<=', 'reorder_level')
            ->count();

        if ($lowStockItems > 0) {
            $notifications[] = [
                'id' => 'inv_low',
                'category' => 'inventory',
                'severity' => 'warning',
                'title' => 'أصناف مخزون بلغت نقطة إعادة الطلب',
                'message' => "يوجد {$lowStockItems} صنفاً في المستودع بلغ أو قارب على النفاد.",
                'target_tab' => 'inventory',
                'time_ago' => 'تنبيه مخزني',
                'created_at' => $now->toIso8601String(),
            ];
        }

        if (\Illuminate\Support\Facades\Schema::hasColumn('inventory_items', 'expiry_date')) {
            $expiringItems = InventoryItem::where('tenant_id', $tenantId)
                ->whereNotNull('expiry_date')
                ->where('current_stock', '>', 0)
                ->whereBetween('expiry_date', [$now->toDateString(), $in30Days->toDateString()])
                ->count();
            if ($expiringItems > 0) {
                $notifications[] = [
                    'id' => 'inv_expiring',
                    'category' => 'inventory',
                    'severity' => 'warning',
                    'title' => 'دفعات مخزون تقترب من انتهاء الصلاحية',
                    'message' => "يوجد {$expiringItems} صنفاً/دفعة تنتهي صلاحيتها خلال 30 يوماً.",
                    'target_tab' => 'inventory',
                    'time_ago' => 'تنبيه صلاحية',
                    'created_at' => $now->toIso8601String(),
                ];
            }
        }

        // 6. Correspondence Reminders Due
        if (\Illuminate\Support\Facades\Schema::hasColumn('correspondence_records', 'reminder_date')) {
            $dueReminders = \App\Models\CorrespondenceRecord::where('tenant_id', $tenantId)
                ->whereNotNull('reminder_date')
                ->where('status', '!=', 'archived')
                ->where('reminder_date', '<=', $now->copy()->addDays(3)->toDateString())
                ->get();
            foreach ($dueReminders as $corr) {
                $notifications[] = [
                    'id' => 'corr_rem_' . $corr->id,
                    'category' => 'correspondence',
                    'severity' => 'info',
                    'title' => 'تذكير متابعة معاملة إدارية',
                    'message' => "المعاملة ({$corr->tracking_number} — {$corr->subject}) موعد تذكيرها {$corr->reminder_date}.",
                    'target_tab' => 'correspondence',
                    'time_ago' => 'تذكير',
                    'created_at' => $now->toIso8601String(),
                ];
            }
        }

        // 7. Pending Public Volunteer Registrations
        if (\Illuminate\Support\Facades\Schema::hasTable('volunteer_registrations')) {
            $pendingVols = \Illuminate\Support\Facades\DB::table('volunteer_registrations')
                ->where('tenant_id', $tenantId)
                ->where('status', 'pending')
                ->count();
            if ($pendingVols > 0) {
                $notifications[] = [
                    'id' => 'vol_pending',
                    'category' => 'volunteers',
                    'severity' => 'info',
                    'title' => 'طلبات تسجيل متطوعين جديدة',
                    'message' => "يوجد {$pendingVols} طلب تسجيل تطوعي من البوابة العامة بانتظار المراجعة.",
                    'target_tab' => 'volunteers',
                    'time_ago' => 'جديد',
                    'created_at' => $now->toIso8601String(),
                ];
            }
        }

        // Attach per-user read status
        $readKeys = [];
        if (\Illuminate\Support\Facades\Schema::hasTable('notification_reads')) {
            $readKeys = \Illuminate\Support\Facades\DB::table('notification_reads')
                ->where('user_id', $request->user()->id)
                ->pluck('notification_key')
                ->flip()
                ->all();
        }

        $unreadCount = 0;
        foreach ($notifications as &$n) {
            $n['is_read'] = isset($readKeys[$n['id']]);
            if (!$n['is_read']) {
                $unreadCount++;
            }
        }
        unset($n);

        return response()->json([
            'success' => true,
            'unread_count' => $unreadCount,
            'total_count' => count($notifications),
            'notifications' => $notifications,
        ]);
    }

    /**
     * Mark one or all notifications as read for the authenticated user.
     */
    public function markNotificationRead(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'notification_key' => 'nullable|string|max:120',
            'notification_keys' => 'nullable|array',
            'notification_keys.*' => 'string|max:120',
        ]);

        $keys = [];
        if (!empty($validated['notification_key'])) {
            $keys[] = $validated['notification_key'];
        }
        if (!empty($validated['notification_keys'])) {
            $keys = array_merge($keys, $validated['notification_keys']);
        }

        if (\Illuminate\Support\Facades\Schema::hasTable('notification_reads')) {
            foreach (array_unique($keys) as $key) {
                \Illuminate\Support\Facades\DB::table('notification_reads')->updateOrInsert(
                    ['user_id' => $user->id, 'notification_key' => $key],
                    ['tenant_id' => $user->tenant_id, 'read_at' => now(), 'updated_at' => now(), 'created_at' => now()]
                );
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث حالة الإشعارات بنجاح.',
        ]);
    }
}
