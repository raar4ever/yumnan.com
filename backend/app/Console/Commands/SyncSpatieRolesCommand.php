<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Models\User;
use App\Services\RolePermissionService;
use Illuminate\Console\Command;

class SyncSpatieRolesCommand extends Command
{
    protected $signature = 'yumnan:sync-spatie-roles';
    protected $description = 'Sync all tenants and users into spatie/laravel-permission multi-tenant roles and permissions.';

    public function handle(): int
    {
        $tenants = Tenant::all();
        foreach ($tenants as $tenant) {
            RolePermissionService::ensureTenantSpatieSetup($tenant->id);
        }

        $users = User::whereNotNull('tenant_id')->where('user_type', '!=', 'super_admin')->get();
        foreach ($users as $user) {
            RolePermissionService::syncUserRole($user);
        }

        $this->info("Synced {$tenants->count()} tenants and {$users->count()} users into Spatie Permission.");
        return self::SUCCESS;
    }
}
