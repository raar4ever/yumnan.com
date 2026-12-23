<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class RolePermissionService
{
    public const MODULES = [
        'accounting' => 'المالية والمحاسبة',
        'beneficiaries' => 'المستفيدون والمساعدات',
        'donors' => 'المتبرعون والأوقاف',
        'hr' => 'الموارد البشرية والرواتب',
        'governance' => 'الحوكمة والمجالس',
        'inventory' => 'المستودع والتبرعات العينية',
        'volunteers' => 'التطوع والشراكات',
        'correspondence' => 'المراسلات والاتصالات',
        'fleet' => 'الأسطول والحركة',
        'settings' => 'الإعدادات والصلاحيات',
    ];

    public const ROLES = [
        'admin' => 'مدير الجمعية',
        'accountant' => 'محاسب مالي',
        'auditor' => 'مدقق داخلي / مالي',
        'researcher' => 'باحث اجتماعي',
        'board_member' => 'عضو مجلس إدارة',
        'hr_manager' => 'مدير موارد بشرية',
        'fleet_officer' => 'مسؤول الأسطول والمستودع',
        'employee' => 'موظف تشغيلي',
    ];

    public static function defaultsForRole(string $role): array
    {
        $allTrue = ['can_view' => true, 'can_create' => true, 'can_edit' => true, 'can_delete' => true, 'can_approve' => true];
        $readOnly = ['can_view' => true, 'can_create' => false, 'can_edit' => false, 'can_delete' => false, 'can_approve' => false];
        $writeNoApprove = ['can_view' => true, 'can_create' => true, 'can_edit' => true, 'can_delete' => false, 'can_approve' => false];
        $writeApprove = ['can_view' => true, 'can_create' => true, 'can_edit' => true, 'can_delete' => false, 'can_approve' => true];
        $none = ['can_view' => false, 'can_create' => false, 'can_edit' => false, 'can_delete' => false, 'can_approve' => false];

        $map = [];
        foreach (array_keys(self::MODULES) as $mod) {
            $map[$mod] = $none;
        }

        if ($role === 'admin') {
            foreach (array_keys(self::MODULES) as $mod) {
                $map[$mod] = $allTrue;
            }
            return $map;
        }

        if ($role === 'accountant') {
            $map['accounting'] = $writeApprove;
            $map['donors'] = $writeNoApprove;
            $map['hr'] = $writeApprove;
            $map['inventory'] = $writeNoApprove;
            $map['beneficiaries'] = $readOnly;
            $map['governance'] = $readOnly;
            $map['settings'] = $readOnly;
            return $map;
        }

        if ($role === 'auditor') {
            foreach (array_keys(self::MODULES) as $mod) {
                $map[$mod] = $readOnly;
            }
            return $map;
        }

        if ($role === 'researcher' || $role === 'social_worker') {
            $map['beneficiaries'] = $writeNoApprove;
            $map['donors'] = $writeNoApprove;
            $map['volunteers'] = $writeNoApprove;
            $map['correspondence'] = $writeNoApprove;
            return $map;
        }

        if ($role === 'board_member') {
            $map['accounting'] = $readOnly;
            $map['beneficiaries'] = $readOnly;
            $map['governance'] = $writeApprove;
            $map['correspondence'] = $writeNoApprove;
            return $map;
        }

        if ($role === 'hr_manager') {
            $map['hr'] = $writeApprove;
            $map['volunteers'] = $writeNoApprove;
            $map['correspondence'] = $writeNoApprove;
            return $map;
        }

        if ($role === 'fleet_officer') {
            $map['fleet'] = $writeNoApprove;
            $map['inventory'] = $writeNoApprove;
            return $map;
        }

        // employee
        $map['accounting'] = $writeNoApprove;
        $map['donors'] = $writeNoApprove;
        $map['hr'] = $writeNoApprove;
        $map['inventory'] = $writeNoApprove;
        $map['volunteers'] = $writeNoApprove;
        $map['correspondence'] = $writeNoApprove;
        $map['fleet'] = $writeNoApprove;
        $map['settings'] = $readOnly;
        return $map;
    }

    public static function matrixForTenant(int $tenantId): array
    {
        $overrides = [];
        if (Schema::hasTable('tenant_role_permissions')) {
            $rows = DB::table('tenant_role_permissions')
                ->where('tenant_id', $tenantId)
                ->get();
            foreach ($rows as $row) {
                $overrides[$row->role][$row->module] = [
                    'can_view' => (bool) $row->can_view,
                    'can_create' => (bool) $row->can_create,
                    'can_edit' => (bool) $row->can_edit,
                    'can_delete' => (bool) $row->can_delete,
                    'can_approve' => (bool) $row->can_approve,
                ];
            }
        }

        $matrix = [];
        foreach (self::ROLES as $roleKey => $roleLabel) {
            $defaults = self::defaultsForRole($roleKey);
            $mods = [];
            foreach (self::MODULES as $modKey => $modLabel) {
                $perms = $roleKey === 'admin'
                    ? $defaults[$modKey]
                    : ($overrides[$roleKey][$modKey] ?? $defaults[$modKey]);
                $mods[$modKey] = array_merge(['label' => $modLabel], $perms);
            }
            $matrix[] = [
                'role' => $roleKey,
                'label' => $roleLabel,
                'locked' => $roleKey === 'admin',
                'modules' => $mods,
            ];
        }

        return $matrix;
    }

    public static function resolveModuleFromPath(string $path): ?string
    {
        $p = ltrim(strtolower($path), '/');
        if (str_contains($p, 'chart-of-accounts') || str_contains($p, 'cost-centers') || str_contains($p, 'journal-entries') || str_contains($p, 'bank-accounts') || str_contains($p, 'vouchers') || str_contains($p, 'financial-statements') || str_contains($p, 'tenant/accounting')) {
            return 'accounting';
        }
        if (str_contains($p, 'beneficiaries') || str_contains($p, 'aid-requests') || str_contains($p, 'aid-disbursements')) {
            return 'beneficiaries';
        }
        if (str_contains($p, 'donors') || str_contains($p, 'campaigns') || str_contains($p, 'donations') || str_contains($p, 'awqaf')) {
            return 'donors';
        }
        if (str_contains($p, 'tenant/hr')) {
            return 'hr';
        }
        if (str_contains($p, 'compliance-tracker') || str_contains($p, 'governance') || str_contains($p, 'meetings') || str_contains($p, 'memberships')) {
            return 'governance';
        }
        if (str_contains($p, 'inventory')) {
            return 'inventory';
        }
        if (str_contains($p, 'volunteers')) {
            return 'volunteers';
        }
        if (str_contains($p, 'correspondence')) {
            return 'correspondence';
        }
        if (str_contains($p, 'fleet')) {
            return 'fleet';
        }
        if (str_contains($p, 'settings')) {
            return 'settings';
        }
        return null;
    }

    public static function resolveAction(string $method, string $path): string
    {
        $m = strtoupper($method);
        $p = strtolower($path);
        if ($m === 'GET' || $m === 'HEAD') {
            return 'view';
        }
        if ($m === 'DELETE') {
            return 'delete';
        }
        if (
            str_ends_with($p, '/approve')
            || str_ends_with($p, '/post')
            || str_ends_with($p, '/post-all')
            || str_ends_with($p, '/reverse')
            || str_ends_with($p, '/decision')
            || str_ends_with($p, '/action')
            || str_ends_with($p, '/sign')
            || str_ends_with($p, '/pay')
            || str_ends_with($p, '/disburse')
            || str_contains($p, 'fiscal-lock')
        ) {
            return 'approve';
        }
        if ($m === 'PUT' || $m === 'PATCH') {
            return 'edit';
        }
        return 'create';
    }

    public static function can(User $user, string $module, string $action): bool
    {
        if ($user->isSuperAdmin() || $user->user_type === 'admin') {
            return true;
        }

        $role = $user->user_type ?: 'employee';
        $tenantId = (int) ($user->tenant_id ?? 0);
        $col = 'can_' . $action;

        if ($tenantId > 0 && Schema::hasTable('tenant_role_permissions')) {
            $row = DB::table('tenant_role_permissions')
                ->where('tenant_id', $tenantId)
                ->where('role', $role)
                ->where('module', $module)
                ->first();
            if ($row && property_exists($row, $col)) {
                return (bool) $row->{$col};
            }
        }

        $defaults = self::defaultsForRole($role);
        return (bool) ($defaults[$module][$col] ?? false);
    }
}
