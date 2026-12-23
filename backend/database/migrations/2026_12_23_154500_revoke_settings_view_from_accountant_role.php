<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('roles') || !Schema::hasTable('permissions')) {
            return;
        }

        $registrar = app(PermissionRegistrar::class);
        $accountantRoles = Role::where('name', 'accountant')->where('guard_name', 'web')->get();
        foreach ($accountantRoles as $role) {
            if ($role->tenant_id) {
                $registrar->setPermissionsTeamId((int) $role->tenant_id);
            }
            $role->revokePermissionTo(['settings.view', 'settings.create', 'settings.edit', 'settings.delete', 'settings.approve']);
        }
        $registrar->forgetCachedPermissions();
    }

    public function down(): void
    {
        // No-op
    }
};
