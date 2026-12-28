<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionService
{
    public const GUARD = 'web';

    public const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve'];

    public const MODULES = [
        'accounting' => 'المالية والمحاسبة',
        'beneficiaries' => 'المستفيدون والمساعدات',
        'distribution' => 'التوزيع وتسليم المستحقات',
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
        'distributor' => 'مسؤول التوزيع والتسليمات',
        'accountant' => 'محاسب مالي',
        'auditor' => 'مدقق داخلي / مالي',
        'researcher' => 'باحث اجتماعي',
        'board_member' => 'عضو مجلس إدارة',
        'hr_manager' => 'مدير موارد بشرية',
        'fleet_officer' => 'مسؤول الأسطول والمستودع',
        'employee' => 'موظف تشغيلي',
    ];

    public static function permissionName(string $module, string $action): string
    {
        return "{$module}.{$action}";
    }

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

        if ($role === 'distributor') {
            $map['distribution'] = $writeApprove;
            $map['beneficiaries'] = $readOnly;
            return $map;
        }

        if ($role === 'accountant') {
            $map['accounting'] = $writeApprove;
            $map['donors'] = $writeNoApprove;
            $map['hr'] = $writeApprove;
            $map['inventory'] = $writeNoApprove;
            $map['beneficiaries'] = $readOnly;
            $map['governance'] = $readOnly;
            return $map;
        }

        if ($role === 'auditor') {
            foreach (array_keys(self::MODULES) as $mod) {
                $map[$mod] = $mod === 'distribution' ? $none : $readOnly;
            }
            return $map;
        }

        if ($role === 'researcher' || $role === 'social_worker') {
            $map['beneficiaries'] = $writeNoApprove;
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

    /**
     * Ensure all 50 canonical Spatie permissions exist globally and all default roles exist for this tenant.
     */
    public static function ensureTenantSpatieSetup(int $tenantId): void
    {
        if ($tenantId <= 0 || !Schema::hasTable('permissions') || !Schema::hasTable('roles')) {
            return;
        }

        $existingPerms = Permission::where('guard_name', self::GUARD)->pluck('name')->flip();
        $createdAnyPerm = false;
        foreach (array_keys(self::MODULES) as $mod) {
            foreach (self::ACTIONS as $act) {
                $name = self::permissionName($mod, $act);
                if (!isset($existingPerms[$name])) {
                    Permission::findOrCreate($name, self::GUARD);
                    $createdAnyPerm = true;
                }
            }
        }

        $registrar = app(PermissionRegistrar::class);
        $registrar->setPermissionsTeamId($tenantId);

        $existingRoles = Role::where('tenant_id', $tenantId)
            ->where('guard_name', self::GUARD)
            ->pluck('name')
            ->flip();

        $createdAnyRole = false;
        foreach (array_keys(self::ROLES) as $roleName) {
            if (!isset($existingRoles[$roleName])) {
                $role = Role::create([
                    'tenant_id' => $tenantId,
                    'name' => $roleName,
                    'guard_name' => self::GUARD,
                ]);
                $defaults = self::defaultsForRole($roleName);
                $permNames = [];
                foreach ($defaults as $mod => $flags) {
                    foreach (self::ACTIONS as $act) {
                        if (!empty($flags['can_' . $act])) {
                            $permNames[] = self::permissionName($mod, $act);
                        }
                    }
                }
                $role->syncPermissions($permNames);
                $createdAnyRole = true;
            }
        }

        if ($createdAnyPerm || $createdAnyRole) {
            $registrar->forgetCachedPermissions();
        }
    }

    /**
     * Assign/sync a user's Spatie role within their tenant team.
     */
    public static function syncUserRole(User $user): void
    {
        if ($user->isSuperAdmin()) {
            return;
        }
        $tenantId = (int) ($user->tenant_id ?? 0);
        if ($tenantId <= 0 || !Schema::hasTable('roles')) {
            return;
        }

        self::ensureTenantSpatieSetup($tenantId);
        $roleName = array_key_exists((string) $user->user_type, self::ROLES)
            ? (string) $user->user_type
            : 'employee';

        app(PermissionRegistrar::class)->setPermissionsTeamId($tenantId);
        $role = Role::where('tenant_id', $tenantId)
            ->where('name', $roleName)
            ->where('guard_name', self::GUARD)
            ->first();

        if ($role) {
            $user->syncRoles([$role]);
        }
    }

    /**
     * Save updated permissions for one or more roles directly into Spatie roles & permissions
     * (100% pure Spatie single source of truth — zero legacy mirror table writes).
     */
    public static function saveTenantPermissions(int $tenantId, array $rows): void
    {
        self::ensureTenantSpatieSetup($tenantId);
        $registrar = app(PermissionRegistrar::class);
        $registrar->setPermissionsTeamId($tenantId);

        $byRole = [];
        foreach ($rows as $row) {
            $r = (string) $row['role'];
            $m = (string) $row['module'];
            if ($r === 'admin') {
                continue;
            }
            $byRole[$r][$m] = [
                'can_view' => (bool) $row['can_view'],
                'can_create' => (bool) $row['can_create'],
                'can_edit' => (bool) $row['can_edit'],
                'can_delete' => (bool) $row['can_delete'],
                'can_approve' => (bool) $row['can_approve'],
            ];
        }

        foreach ($byRole as $roleName => $modUpdates) {
            $role = Role::where('tenant_id', $tenantId)
                ->where('name', $roleName)
                ->where('guard_name', self::GUARD)
                ->first();
            if (!$role) {
                continue;
            }

            $currentPerms = $role->permissions()->pluck('name')->flip()->all();
            foreach ($modUpdates as $mod => $flags) {
                foreach (self::ACTIONS as $act) {
                    $pName = self::permissionName($mod, $act);
                    if (!empty($flags['can_' . $act])) {
                        $currentPerms[$pName] = true;
                    } else {
                        unset($currentPerms[$pName]);
                    }
                }
            }
            $role->syncPermissions(array_keys($currentPerms));
        }

        $registrar->forgetCachedPermissions();
    }

    /**
     * Create a new custom Spatie role scoped to this tenant.
     */
    public static function createCustomRole(int $tenantId, string $roleName, array $permissionNames = []): Role
    {
        self::ensureTenantSpatieSetup($tenantId);
        $registrar = app(PermissionRegistrar::class);
        $registrar->setPermissionsTeamId($tenantId);

        $cleanName = strtolower(trim(preg_replace('/[^a-zA-Z0-9_\-]+/', '_', $roleName) ?: 'custom_role', '_'));
        $role = Role::firstOrCreate([
            'tenant_id' => $tenantId,
            'name' => $cleanName,
            'guard_name' => self::GUARD,
        ]);

        if (!empty($permissionNames)) {
            $validPerms = Permission::where('guard_name', self::GUARD)
                ->whereIn('name', $permissionNames)
                ->pluck('name')
                ->all();
            $role->syncPermissions($validPerms);
        }

        $registrar->forgetCachedPermissions();
        return $role->load('permissions');
    }

    /**
     * Return live Spatie permission names for a user (or previewed role).
     */
    public static function effectivePermissions(User $user, ?string $previewRole = null): array
    {
        $tenantId = (int) ($user->tenant_id ?? 0);
        if ($previewRole === null && ($user->isSuperAdmin() || $user->user_type === 'admin')) {
            $all = [];
            foreach (array_keys(self::MODULES) as $mod) {
                foreach (self::ACTIONS as $act) {
                    $all[] = self::permissionName($mod, $act);
                }
            }
            return $all;
        }

        if ($tenantId > 0 && Schema::hasTable('roles')) {
            self::ensureTenantSpatieSetup($tenantId);
            app(PermissionRegistrar::class)->setPermissionsTeamId($tenantId);

            if ($previewRole !== null) {
                $role = Role::where('tenant_id', $tenantId)
                    ->where('name', $previewRole)
                    ->where('guard_name', self::GUARD)
                    ->first();
                return $role ? $role->permissions()->pluck('name')->values()->all() : [];
            }

            if ($user->roles()->where('roles.tenant_id', $tenantId)->count() === 0) {
                self::syncUserRole($user);
                $user->unsetRelation('roles')->unsetRelation('permissions');
            }

            return $user->getAllPermissions()->pluck('name')->unique()->values()->all();
        }

        return [];
    }

    /**
     * Build the full editable permission matrix directly from Spatie roles & permissions.
     */
    public static function matrixForTenant(int $tenantId): array
    {
        self::ensureTenantSpatieSetup($tenantId);
        app(PermissionRegistrar::class)->setPermissionsTeamId($tenantId);

        $spatieRoles = Schema::hasTable('roles')
            ? Role::with('permissions')
                ->where('tenant_id', $tenantId)
                ->where('guard_name', self::GUARD)
                ->get()
                ->keyBy('name')
            : collect();

        $matrix = [];
        foreach (self::ROLES as $roleKey => $roleLabel) {
            $defaults = self::defaultsForRole($roleKey);
            $roleModel = $spatieRoles->get($roleKey);
            $grantedSet = $roleModel
                ? $roleModel->permissions->pluck('name')->flip()->all()
                : null;

            $mods = [];
            foreach (self::MODULES as $modKey => $modLabel) {
                if ($roleKey === 'admin') {
                    $perms = $defaults[$modKey];
                } elseif ($grantedSet !== null) {
                    $perms = [
                        'can_view' => isset($grantedSet[self::permissionName($modKey, 'view')]),
                        'can_create' => isset($grantedSet[self::permissionName($modKey, 'create')]),
                        'can_edit' => isset($grantedSet[self::permissionName($modKey, 'edit')]),
                        'can_delete' => isset($grantedSet[self::permissionName($modKey, 'delete')]),
                        'can_approve' => isset($grantedSet[self::permissionName($modKey, 'approve')]),
                    ];
                } else {
                    $perms = $defaults[$modKey];
                }
                $mods[$modKey] = array_merge(['label' => $modLabel], $perms);
            }

            $matrix[] = [
                'role' => $roleKey,
                'label' => $roleLabel,
                'locked' => $roleKey === 'admin',
                'engine' => 'spatie/laravel-permission',
                'modules' => $mods,
            ];
        }

        // Include any custom Spatie roles created by this tenant
        foreach ($spatieRoles as $roleKey => $roleModel) {
            if (array_key_exists($roleKey, self::ROLES)) {
                continue;
            }
            $grantedSet = $roleModel->permissions->pluck('name')->flip()->all();
            $mods = [];
            foreach (self::MODULES as $modKey => $modLabel) {
                $mods[$modKey] = [
                    'label' => $modLabel,
                    'can_view' => isset($grantedSet[self::permissionName($modKey, 'view')]),
                    'can_create' => isset($grantedSet[self::permissionName($modKey, 'create')]),
                    'can_edit' => isset($grantedSet[self::permissionName($modKey, 'edit')]),
                    'can_delete' => isset($grantedSet[self::permissionName($modKey, 'delete')]),
                    'can_approve' => isset($grantedSet[self::permissionName($modKey, 'approve')]),
                ];
            }
            $customRoleLabels = [
                'enterdata' => 'مدخل بيانات',
                'data_entry' => 'مدخل بيانات',
                'hr_manager' => 'مدير الموارد البشرية',
                'fleet_officer' => 'مسؤول الأسطول والحركة',
            ];
            $matrix[] = [
                'role' => $roleKey,
                'label' => $customRoleLabels[strtolower($roleKey)] ?? $roleKey,
                'locked' => false,
                'is_custom' => true,
                'engine' => 'spatie/laravel-permission',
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
        if (str_contains($p, 'beneficiaries/lookup-code') || str_contains($p, 'beneficiaries/redeem') || str_contains($p, 'tenant/distribution')) {
            return 'distribution';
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
        if (str_contains($p, 'compliance-tracker') || str_contains($p, 'governance') || str_contains($p, 'meetings') || str_contains($p, 'memberships') || str_contains($p, 'activity-logs')) {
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
            || str_ends_with($p, '/redeem')
            || str_contains($p, 'fiscal-lock')
        ) {
            return 'approve';
        }
        if ($m === 'PUT' || $m === 'PATCH') {
            return 'edit';
        }
        return 'create';
    }

    /**
     * Evaluate permission via Spatie Permission (multi-tenant teams mode).
     * Supports both real user Spatie roles/direct permissions AND live role preview override.
     */
    public static function can(User $user, string $module, string $action, ?string $previewRole = null): bool
    {
        $tenantId = (int) ($user->tenant_id ?? 0);
        $permName = self::permissionName($module, $action);

        if ($previewRole === null && ($user->isSuperAdmin() || $user->user_type === 'admin')) {
            return true;
        }

        if ($tenantId > 0 && Schema::hasTable('roles')) {
            self::ensureTenantSpatieSetup($tenantId);
            app(PermissionRegistrar::class)->setPermissionsTeamId($tenantId);

            if ($previewRole !== null) {
                $role = Role::where('tenant_id', $tenantId)
                    ->where('name', $previewRole)
                    ->where('guard_name', self::GUARD)
                    ->first();
                return $role ? $role->hasPermissionTo($permName, self::GUARD) : false;
            }

            // Ensure user has their Spatie role synced if not yet assigned
            if ($user->roles()->where('roles.tenant_id', $tenantId)->count() === 0) {
                self::syncUserRole($user);
                $user->unsetRelation('roles')->unsetRelation('permissions');
            }

            return $user->hasPermissionTo($permName, self::GUARD);
        }

        $role = $previewRole ?: ($user->user_type ?: 'employee');
        $defaults = self::defaultsForRole($role);
        return (bool) ($defaults[$module]['can_' . $action] ?? false);
    }
}
