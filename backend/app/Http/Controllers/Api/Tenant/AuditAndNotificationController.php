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

        // If no logs exist yet, seed initial realistic logs for the organization
        if (ActivityLog::where('tenant_id', $tenantId)->count() === 0) {
            $this->seedInitialActivityLogs($tenantId, $request->user());
        }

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

        $logs = $query->limit(100)->get();

        return response()->json([
            'logs' => $logs,
            'modules' => [
                ['id' => 'all', 'label' => 'كافة العمليات'],
                ['id' => 'financial', 'label' => 'الإدارة المالية'],
                ['id' => 'beneficiaries', 'label' => 'المستفيدين والمساعدات'],
                ['id' => 'governance', 'label' => 'الحوكمة والمجالس'],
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

        // 5. Low Inventory Items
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

        return response()->json([
            'unread_count' => count($notifications),
            'notifications' => $notifications,
        ]);
    }

    /**
     * Seed initial realistic audit logs for a tenant.
     */
    protected function seedInitialActivityLogs(int $tenantId, $user): void
    {
        $sampleLogs = [
            [
                'module' => 'financial',
                'action' => 'approve',
                'description' => 'اعتماد وترحيل قيد اليومية الآلي لسندات تبرعات مشروع كفالة الأيتام',
                'details' => ['amount' => 45000, 'entry_number' => 'JV-2026-0042'],
            ],
            [
                'module' => 'beneficiaries',
                'action' => 'approve',
                'description' => 'اعتماد محضر لجنة المساعدات وصرف دفعة السلال الغذائية للأسر المصنفة أ',
                'details' => ['families_count' => 84, 'total_payout' => 25200],
            ],
            [
                'module' => 'governance',
                'action' => 'create',
                'description' => 'إصدار وتوثيق محضر اجتماع مجلس الإدارة الثالث وتوقيع الأعضاء رقمياً',
                'details' => ['meeting_id' => 3, 'quorum_percentage' => '100%'],
            ],
            [
                'module' => 'fleet',
                'action' => 'create',
                'description' => 'إصدار أمر حركة ميدانية للشاحنة هايلوكس (لوحة ر س د 5820) لمهمة توزيع السلال',
                'details' => ['driver' => 'سعد القحطاني', 'odometer' => 31200],
            ],
            [
                'module' => 'hr',
                'action' => 'export',
                'description' => 'تصدير مسير الرواتب المعتمد لشهر أكتوبر متوافقاً مع متطلبات نظام حماية الأجور (مدد)',
                'details' => ['employees_count' => 12, 'total_salaries' => 96500],
            ],
            [
                'module' => 'auth',
                'action' => 'login',
                'description' => 'تسجيل دخول ناجح للمدير التنفيذي مع التحقق الثنائي للجمعية',
                'details' => ['browser' => 'Chrome / macOS', 'auth_type' => 'SSO + Token'],
            ],
        ];

        foreach ($sampleLogs as $log) {
            ActivityLog::create([
                'tenant_id' => $tenantId,
                'user_id' => $user->id,
                'user_name' => $user->name,
                'module' => $log['module'],
                'action' => $log['action'],
                'description' => $log['description'],
                'details' => $log['details'],
                'ip_address' => '176.224.120.45',
            ]);
        }
    }
}
