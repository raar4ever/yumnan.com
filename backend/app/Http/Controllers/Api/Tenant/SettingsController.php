<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TransparencyDisclosure;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class SettingsController extends Controller
{
    /**
     * Get organization settings, subscription details, users, and transparency documents.
     */
    public function getSettings(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = Tenant::with(['plan:id,name,code,price_sar'])->findOrFail($tenantId);

        $inviteLogsByEmail = \Illuminate\Support\Facades\Schema::hasTable('email_delivery_logs')
            ? \Illuminate\Support\Facades\DB::table('email_delivery_logs')
                ->where('tenant_id', $tenantId)
                ->where('purpose', 'invite')
                ->orderByDesc('id')
                ->get()
                ->unique('recipient_email')
                ->keyBy('recipient_email')
            : collect();

        $users = User::where('tenant_id', $tenantId)
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($u) use ($inviteLogsByEmail) {
                $arr = $u->toArray();
                $log = $inviteLogsByEmail->get($u->email);
                $arr['invite_status'] = $log ? $log->status : ($u->invited_at ? 'sent' : 'none');
                $arr['invite_error'] = $log?->error_message;
                $arr['invite_sent_at'] = $u->invited_at ? $u->invited_at->toIso8601String() : ($log?->created_at ?? null);
                $arr['invite_delivered_at'] = ($log && $log->status === 'sent') ? $log->created_at : null;
                $arr['invite_accepted_at'] = $u->invite_accepted_at ? $u->invite_accepted_at->toIso8601String() : null;
                $arr['must_change_password'] = (bool) ($u->must_change_password ?? false);
                return $arr;
            });

        $disclosures = TransparencyDisclosure::where('tenant_id', $tenantId)
            ->orderBy('published_date', 'desc')
            ->get();

        $latestContract = \App\Models\SaasContract::with(['receipts'])
            ->where('tenant_id', $tenantId)
            ->orderByDesc('id')
            ->first();

        $paidSar = $latestContract
            ? round((float) $latestContract->receipts->sum(fn ($r) => $r->receipt_type === 'reversal' ? -$r->amount_sar : $r->amount_sar), 2)
            : 0.0;
        $totalSar = $latestContract ? (float) $latestContract->total_amount_sar : 0.0;
        $daysRemaining = $tenant->days_remaining;

        return response()->json([
            'success' => true,
            'data' => [
                'tenant' => $tenant,
                'users' => $users,
                'disclosures' => $disclosures,
                'permission_matrix' => [
                    ['role' => 'admin', 'label' => 'مدير الجمعية', 'accounting' => 'كامل (إنشاء/اعتماد/ترحيل/إقفال)', 'beneficiaries' => 'كامل', 'hr' => 'كامل', 'governance' => 'كامل واعتماد', 'audit' => 'قراءة', 'settings' => 'كامل'],
                    ['role' => 'distributor', 'label' => 'مسؤول التوزيع والتسليمات', 'accounting' => 'بدون صلاحية', 'beneficiaries' => 'قراءة ومسح الكاميرا وتأكيد التسليم فقط', 'hr' => 'بدون صلاحية', 'governance' => 'بدون صلاحية', 'audit' => 'بدون صلاحية', 'settings' => 'بدون صلاحية'],
                    ['role' => 'accountant', 'label' => 'محاسب مالي', 'accounting' => 'إنشاء وتعديل وترحيل السندات والقيود', 'beneficiaries' => 'صرف مالي', 'hr' => 'مسيرات الرواتب وحماية الأجور', 'governance' => 'قراءة التقارير المالية', 'audit' => 'قراءة', 'settings' => 'قراءة'],
                    ['role' => 'auditor', 'label' => 'مدقق داخلي / مالي', 'accounting' => 'قراءة فقط (القيود والميزان والتقارير)', 'beneficiaries' => 'قراءة فقط', 'hr' => 'قراءة فقط', 'governance' => 'قراءة وتقييم الأدلة', 'audit' => 'قراءة كاملة وتصدير', 'settings' => 'قراءة فقط'],
                    ['role' => 'researcher', 'label' => 'باحث اجتماعي', 'accounting' => 'بدون صلاحية', 'beneficiaries' => 'ملفات المستفيدين والبحث الاجتماعي', 'hr' => 'بدون صلاحية', 'governance' => 'بدون صلاحية', 'audit' => 'بدون صلاحية', 'settings' => 'بدون صلاحية'],
                    ['role' => 'board_member', 'label' => 'عضو مجلس إدارة', 'accounting' => 'قراءة القوائم والتقارير', 'beneficiaries' => 'قراءة المؤشرات', 'hr' => 'بدون صلاحية', 'governance' => 'الاجتماعات والقرارات والتصويت', 'audit' => 'قراءة', 'settings' => 'بدون صلاحية'],
                    ['role' => 'employee', 'label' => 'موظف تشغيلي', 'accounting' => 'بدون صلاحية', 'beneficiaries' => 'عرض وإدخال أساسي', 'hr' => 'إجازات وعهد شخصية', 'governance' => 'بدون صلاحية', 'audit' => 'بدون صلاحية', 'settings' => 'بدون صلاحية'],
                ],
                'role_permissions' => \App\Services\RolePermissionService::matrixForTenant($tenantId),
                'permission_modules' => \App\Services\RolePermissionService::MODULES,
                'subscription_summary' => [
                    'status' => $tenant->subscription_status,
                    'is_activated' => (bool) $tenant->is_activated,
                    'plan_name' => $tenant->plan?->name ?? 'اتفاق مخصص',
                    'agreed_amount_sar' => $tenant->agreed_amount_sar !== null ? (float) $tenant->agreed_amount_sar : null,
                    'contract_number' => $latestContract?->contract_number,
                    'contract_total_sar' => $totalSar,
                    'paid_sar' => $paidSar,
                    'remaining_sar' => max(0.0, round($totalSar - $paidSar, 2)),
                    'start_date' => $tenant->subscription_start_at ? $tenant->subscription_start_at->toDateString() : null,
                    'end_date' => $tenant->subscription_end_at ? $tenant->subscription_end_at->toDateString() : null,
                    'days_remaining' => $daysRemaining,
                    'renewal_alert' => $tenant->is_activated && $daysRemaining <= 30,
                    'fiscal_lock_date' => $tenant->fiscal_lock_date,
                ],
            ],
        ]);
    }

    /**
     * Update NGO profile settings.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = Tenant::findOrFail($tenantId);

        $validated = $request->validate([
            'ngo_name' => 'required|string|max:255',
            'national_address' => 'nullable|string|max:500',
            'location_map_url' => 'nullable|url|max:500',
            'portal_bio' => 'nullable|string|max:1500',
            'portal_logo_url' => 'nullable|string|max:500',
            'working_hours' => 'nullable|string|max:255',
            'contact_phone' => 'nullable|string|max:40',
            'contact_email' => 'nullable|email|max:150',
            'contact_whatsapp' => 'nullable|string|max:40',
            'beneficiary_registration_open' => 'nullable|boolean',
            'tax_number' => 'nullable|string|max:50',
            'domain_subdomain' => 'nullable|string|max:100|unique:tenants,domain_subdomain,' . $tenant->id,
            'notes' => 'nullable|string|max:1000',
        ]);

        $tenant->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Organization profile updated successfully',
            'data' => $tenant,
        ]);
    }

    /**
     * Store new transparency disclosure document.
     */
    public function storeDisclosure(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'document_type' => 'required|in:annual_report,financial_audit,bylaws,board_formation,ncnp_license',
            'year' => 'nullable|integer|min:2000|max:2030',
            'file_url' => 'nullable|string|max:500',
            'published_date' => 'required|date',
            'is_public' => 'nullable|boolean',
            'description' => 'nullable|string|max:1000',
        ]);

        $disclosure = TransparencyDisclosure::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'is_public' => $validated['is_public'] ?? true,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Transparency document published successfully',
            'data' => $disclosure,
        ], 201);
    }

    /**
     * Add new user to the NGO with RBAC role, optional email invite, and forced password change on first login.
     */
    public function storeUser(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = Tenant::find($tenantId);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'phone' => 'required|string|max:25',
            'national_id' => 'nullable|string|max:20',
            'user_type' => 'required|in:admin,distributor,accountant,auditor,employee,researcher,board_member,hr_manager,fleet_officer',
            'password' => 'nullable|string|min:8',
            'send_invite' => 'nullable|boolean',
            'must_change_password' => 'nullable|boolean',
        ]);

        $plainPassword = !empty($validated['password'])
            ? $validated['password']
            : ('Ymn@' . \Illuminate\Support\Str::random(8));
        $sendInvite = $request->boolean('send_invite', true);
        $mustChange = $request->has('must_change_password')
            ? $request->boolean('must_change_password')
            : true;

        $user = User::create([
            'tenant_id' => $tenantId,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'national_id' => $validated['national_id'] ?? null,
            'user_type' => $validated['user_type'],
            'password' => Hash::make($plainPassword),
            'is_active' => true,
            'must_change_password' => $mustChange,
            'invited_at' => $sendInvite ? now() : null,
        ]);

        try {
            \App\Services\RolePermissionService::syncUserRole($user);
        } catch (\Throwable) {}

        $inviteSent = false;
        $inviteError = null;
        if ($sendInvite) {
            \App\Models\PlatformSetting::applyMailConfig();
            $smtp = \App\Models\PlatformSetting::current();
            $loginUrl = rtrim((string) env('FRONTEND_URL', 'https://yumnan.com'), '/') . '/login';
            $ngoName = $tenant?->ngo_name ?? 'منصة يمنان';
            $subject = "دعوة انضمام إلى {$ngoName} — منصة يمنان";
            $body = "مرحباً {$user->name}،\n\nتمت دعوتك للانضمام إلى بوابة ({$ngoName}) على منصة يمنان.\n"
                . "رابط الدخول: {$loginUrl}\n"
                . "البريد الإلكتروني: {$user->email}\n"
                . "كلمة المرور المؤقتة: {$plainPassword}\n\n"
                . "سيُطلب منك تغيير كلمة المرور فور تسجيل الدخول الأول لحماية حسابك.";

            try {
                \Illuminate\Support\Facades\Mail::raw($body, function ($m) use ($user, $subject) {
                    $m->to($user->email, $user->name)->subject($subject);
                });
                $inviteSent = true;
            } catch (\Throwable $e) {
                $inviteError = $e->getMessage();
            }

            if (\Illuminate\Support\Facades\Schema::hasTable('email_delivery_logs')) {
                \Illuminate\Support\Facades\DB::table('email_delivery_logs')->insert([
                    'tenant_id' => $tenantId,
                    'recipient_email' => $user->email,
                    'subject' => $subject,
                    'purpose' => 'invite',
                    'status' => $inviteSent ? 'sent' : 'failed',
                    'error_message' => $inviteError,
                    'smtp_host' => $smtp->mail_host ?: config('mail.mailers.smtp.host'),
                    'encryption' => $smtp->mail_encryption ?: config('mail.mailers.smtp.encryption'),
                    'created_at' => now(),
                ]);
            }
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'auth',
                'create',
                "إضافة مستخدم جديد ({$user->name} — {$user->user_type}) مع " . ($mustChange ? 'إلزام تغيير كلمة المرور' : 'دخول مباشر') . ($inviteSent ? ' وإرسال دعوة بريدية' : ''),
                ['user_id' => $user->id, 'role' => $user->user_type, 'invite_sent' => $inviteSent]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $inviteSent
                ? 'تم إنشاء المستخدم وإرسال الدعوة البريدية بنجاح (مع إلزام تغيير كلمة المرور عند الدخول الأول).'
                : 'تم إنشاء المستخدم بنجاح (مع إلزام تغيير كلمة المرور عند الدخول الأول).',
            'invite_sent' => $inviteSent,
            'temporary_password' => empty($validated['password']) ? $plainPassword : null,
            'data' => $user,
        ], 201);
    }

    /**
     * Resend email invitation with a fresh temporary password and force password change on first login.
     */
    public function resendInvite(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = Tenant::find($tenantId);
        $user = User::where('tenant_id', $tenantId)->findOrFail($id);

        $tempPassword = 'Ymn@' . \Illuminate\Support\Str::random(8);
        $user->update([
            'password' => Hash::make($tempPassword),
            'must_change_password' => true,
            'invited_at' => now(),
        ]);

        \App\Models\PlatformSetting::applyMailConfig();
        $smtp = \App\Models\PlatformSetting::current();
        $loginUrl = rtrim((string) env('FRONTEND_URL', 'https://yumnan.com'), '/') . '/login';
        $ngoName = $tenant?->ngo_name ?? 'منصة يمنان';
        $subject = "دعوة انضمام إلى {$ngoName} — منصة يمنان";
        $body = "مرحباً {$user->name}،\n\nتمت دعوتك للانضمام إلى بوابة ({$ngoName}) على منصة يمنان.\n"
            . "رابط الدخول: {$loginUrl}\n"
            . "البريد الإلكتروني: {$user->email}\n"
            . "كلمة المرور المؤقتة: {$tempPassword}\n\n"
            . "سيُطلب منك تغيير كلمة المرور فور تسجيل الدخول الأول.";

        $sent = false;
        $err = null;
        try {
            \Illuminate\Support\Facades\Mail::raw($body, function ($m) use ($user, $subject) {
                $m->to($user->email, $user->name)->subject($subject);
            });
            $sent = true;
        } catch (\Throwable $e) {
            $err = $e->getMessage();
        }

        if (\Illuminate\Support\Facades\Schema::hasTable('email_delivery_logs')) {
            \Illuminate\Support\Facades\DB::table('email_delivery_logs')->insert([
                'tenant_id' => $tenantId,
                'recipient_email' => $user->email,
                'subject' => $subject,
                'purpose' => 'invite',
                'status' => $sent ? 'sent' : 'failed',
                'error_message' => $err,
                'smtp_host' => $smtp->mail_host ?: config('mail.mailers.smtp.host'),
                'encryption' => $smtp->mail_encryption ?: config('mail.mailers.smtp.encryption'),
                'created_at' => now(),
            ]);
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'auth',
                'update',
                "إعادة إرسال دعوة بريدية للمستخدم {$user->name} ({$user->email}) — الحالة: " . ($sent ? 'تم الإرسال' : 'فشل'),
                ['user_id' => $user->id, 'invite_sent' => $sent]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $sent
                ? "تم إرسال الدعوة البريدية إلى {$user->email} بنجاح."
                : "تم تحديث كلمة المرور المؤقتة وتعذّر إرسال البريد: {$err}",
            'invite_sent' => $sent,
            'temporary_password' => $tempPassword,
        ]);
    }

    /**
     * Save editable role permission matrix for the tenant (enforced server-side by EnsureUserRole).
     */
    public function updatePermissions(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'permissions' => 'required|array|min:1',
            'permissions.*.role' => 'required|string|max:60',
            'permissions.*.module' => 'required|string|in:accounting,beneficiaries,donors,hr,governance,inventory,volunteers,correspondence,fleet,settings',
            'permissions.*.can_view' => 'required|boolean',
            'permissions.*.can_create' => 'required|boolean',
            'permissions.*.can_edit' => 'required|boolean',
            'permissions.*.can_delete' => 'required|boolean',
            'permissions.*.can_approve' => 'required|boolean',
        ]);

        \App\Services\RolePermissionService::saveTenantPermissions($tenantId, $validated['permissions']);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'auth',
                'update',
                'تحديث مصفوفة الصلاحيات المخصصة للأدوار (Spatie Permission) بواسطة ' . $request->user()->name,
                ['updated_rows' => count($validated['permissions'])]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم حفظ مصفوفة الصلاحيات في Spatie Permission وتفعيلها فوراً على الخادم.',
            'data' => \App\Services\RolePermissionService::matrixForTenant($tenantId),
        ]);
    }

    /**
     * Create a new custom Spatie role scoped to this tenant.
     */
    public function storeCustomRole(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $validated = $request->validate([
            'role_name' => 'required|string|min:2|max:50|regex:/^[a-zA-Z0-9_\-]+$/',
            'permissions' => 'nullable|array',
            'permissions.*' => 'string|max:60',
        ], [
            'role_name.regex' => 'اسم الدور البرمجي يجب أن يحتوي على أحرف إنجليزية وأرقام أو شرطة سفلية فقط (مثال: zakat_officer).',
        ]);

        $role = \App\Services\RolePermissionService::createCustomRole(
            $tenantId,
            $validated['role_name'],
            $validated['permissions'] ?? []
        );

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'auth',
                'create',
                "إنشاء دور مخصص جديد ({$role->name}) في Spatie Permission بواسطة " . $request->user()->name,
                ['role_name' => $role->name]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم إنشاء الدور المخصص ({$role->name}) بنجاح في Spatie Permission.",
            'data' => \App\Services\RolePermissionService::matrixForTenant($tenantId),
        ], 201);
    }

    /**
     * Return live effective Spatie permissions for the authenticated user (or active X-Preview-Role).
     */
    public function myPermissions(Request $request): JsonResponse
    {
        $user = $request->user();
        $rawPreview = strtolower(trim((string) $request->header('X-Preview-Role', '')));
        $previewRole = ($rawPreview !== '' && $rawPreview !== 'admin' && ($user->isSuperAdmin() || $user->user_type === 'admin'))
            ? $rawPreview
            : null;

        $permissions = \App\Services\RolePermissionService::effectivePermissions($user, $previewRole);

        return response()->json([
            'success' => true,
            'role' => $previewRole ?: $user->user_type,
            'engine' => 'spatie/laravel-permission',
            'permissions' => $permissions,
        ]);
    }
}
