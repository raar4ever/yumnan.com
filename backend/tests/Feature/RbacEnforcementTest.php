<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RbacEnforcementTest extends TestCase
{
    use DatabaseTransactions;

    public function test_accountant_and_auditor_real_login_and_editable_permission_matrix(): void
    {
        $tenant = Tenant::create([
            'ngo_name' => 'جمعية اختبار الصلاحيات',
            'license_number' => 'LIC-RBAC-' . rand(1000, 9999),
            'domain_subdomain' => 'rbac-test-ngo-' . rand(100, 999),
            'subscription_status' => 'active',
            'is_activated' => true,
            'subscription_start_at' => now()->subDays(5),
            'subscription_end_at' => now()->addYear(),
        ]);

        $admin = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مدير الجمعية',
            'email' => 'admin@rbac-test.local',
            'password' => Hash::make('Admin@12345'),
            'user_type' => 'admin',
            'is_active' => true,
        ]);

        $accountant = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'محاسب فعلي',
            'email' => 'accountant@rbac-test.local',
            'password' => Hash::make('Acc@12345'),
            'user_type' => 'accountant',
            'is_active' => true,
        ]);

        $auditor = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مدقق فعلي',
            'email' => 'auditor@rbac-test.local',
            'password' => Hash::make('Aud@12345'),
            'user_type' => 'auditor',
            'is_active' => true,
        ]);

        // 1. Real login for Accountant & Auditor
        $accLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'accountant@rbac-test.local',
            'password' => 'Acc@12345',
        ]);
        $accLogin->assertOk();
        $accToken = $accLogin->json('token');

        $audLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'auditor@rbac-test.local',
            'password' => 'Aud@12345',
        ]);
        $audLogin->assertOk();
        $audToken = $audLogin->json('token');

        // 2. Auditor can READ financial statements & COA, but is BLOCKED (403) from creating accounts or mutating settings
        $this->withToken($audToken)->getJson('/api/v1/tenant/chart-of-accounts')->assertOk();
        $this->withToken($audToken)->getJson('/api/v1/tenant/financial-statements')->assertOk();
        $this->withToken($audToken)->postJson('/api/v1/tenant/chart-of-accounts', [
            'account_code' => '5999',
            'account_name' => 'حساب ممنوع للمدقق',
            'account_type' => 'expense',
            'level' => 3,
        ])->assertStatus(403);
        $this->withToken($audToken)->postJson('/api/v1/tenant/settings/profile', [
            'ngo_name' => 'تعديل غير مصرح',
        ])->assertStatus(403);

        // 3. Accountant can CREATE accounting records, but is BLOCKED (403) from mutating settings
        $this->app['auth']->forgetGuards();
        $this->withToken($accToken)->postJson('/api/v1/tenant/chart-of-accounts', [
            'account_code' => '5998',
            'account_name' => 'مصروف اختبار المحاسب',
            'account_type' => 'expense',
            'level' => 3,
        ])->assertStatus(201);
        $this->withToken($accToken)->postJson('/api/v1/tenant/settings/profile', [
            'ngo_name' => 'تعديل غير مصرح للمحاسب',
        ])->assertStatus(403);

        // 4. Admin edits the Permission Matrix on the server: revokes Accountant's accounting create permission
        $this->app['auth']->forgetGuards();
        $adminToken = $admin->createToken('test')->plainTextToken;
        $this->withToken($adminToken)->putJson('/api/v1/tenant/settings/permissions', [
            'permissions' => [
                [
                    'role' => 'accountant',
                    'module' => 'accounting',
                    'can_view' => true,
                    'can_create' => false,
                    'can_edit' => false,
                    'can_delete' => false,
                    'can_approve' => false,
                ],
            ],
        ])->assertOk();

        // 5. Server immediately enforces the updated Spatie matrix: Accountant is now 403 on creating accounts!
        $this->app['auth']->forgetGuards();
        $this->withToken($accToken)->postJson('/api/v1/tenant/chart-of-accounts', [
            'account_code' => '5997',
            'account_name' => 'مصروف بعد سحب الصلاحية',
            'account_type' => 'expense',
            'level' => 3,
        ])->assertStatus(403);

        // 6. Verify Spatie Permission models directly + X-Preview-Role: auditor returns 403 for Admin previewing Auditor
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->withHeader('X-Preview-Role', 'auditor')
            ->postJson('/api/v1/tenant/chart-of-accounts', [
                'account_code' => '5996',
                'account_name' => 'اختبار معاينة المدقق',
                'account_type' => 'expense',
                'level' => 3,
            ])->assertStatus(403);

        app(\Spatie\Permission\PermissionRegistrar::class)->setPermissionsTeamId($tenant->id);
        $this->assertTrue($auditor->fresh()->hasRole('auditor'));
        $this->assertTrue($auditor->fresh()->hasPermissionTo('accounting.view', 'web'));
        $this->assertFalse($auditor->fresh()->hasPermissionTo('accounting.create', 'web'));

        // 7. Create a custom Spatie role scoped to this tenant & verify live /tenant/my-permissions
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->withHeader('X-Preview-Role', '')
            ->postJson('/api/v1/tenant/settings/roles', [
                'role_name' => 'zakat_officer',
                'permissions' => ['beneficiaries.view', 'beneficiaries.create'],
            ])->assertStatus(201);

        $this->withToken($adminToken)
            ->withHeader('X-Preview-Role', 'researcher')
            ->getJson('/api/v1/tenant/my-permissions')
            ->assertOk()
            ->assertJsonPath('engine', 'spatie/laravel-permission')
            ->assertJsonMissing(['permissions' => ['donors.view']]);
    }

    public function test_real_ngo_admin_created_by_super_admin_logs_in_with_full_permissions_and_zero_403(): void
    {
        $superAdmin = User::where('user_type', 'super_admin')->first() ?? User::create([
            'tenant_id' => null,
            'name' => 'Super Admin',
            'email' => 'sa-' . rand(1000, 9999) . '@yumnan.test',
            'password' => bcrypt('Secret123!'),
            'user_type' => 'super_admin',
            'is_active' => true,
        ]);

        $email = 'real-ngo-' . rand(1000, 9999) . '@yumnan.test';
        $password = 'NgoPass123!';

        // 1. Super Admin creates a brand new NGO
        $createRes = $this->actingAs($superAdmin)->postJson('/api/v1/admin/tenants', [
            'ngo_name' => 'وقف اختبار الدخول الحقيقي',
            'license_number' => 'NCNP-REAL-' . rand(1000, 9999),
            'domain_subdomain' => 'real-ngo-' . rand(1000, 9999),
            'admin_name' => 'المدير التنفيذي الحقيقي',
            'admin_email' => $email,
            'admin_phone' => '0551234567',
            'admin_password' => $password,
            'period_months' => 12,
            'agreed_amount_sar' => 0,
            'is_demo' => true,
        ])->assertStatus(201);

        $tenantId = (int) $createRes->json('tenant_id');
        $ngoAdmin = User::where('email', $email)->firstOrFail();

        // 2. Verify Spatie role 'admin' was bound automatically on creation
        app(\Spatie\Permission\PermissionRegistrar::class)->setPermissionsTeamId($tenantId);
        $this->assertTrue($ngoAdmin->hasRole('admin'));

        // 3. Log in via real /api/v1/auth/login (NOT Super Admin preview!)
        $this->app['auth']->forgetGuards();
        $loginRes = $this->postJson('/api/v1/auth/login', [
            'email' => $email,
            'password' => $password,
        ])->assertOk()
            ->assertJsonPath('user.user_type', 'admin')
            ->assertJsonPath('user.tenant_id', $tenantId)
            ->assertJsonPath('user.roles.0', 'admin');

        $token = (string) $loginRes->json('token');
        $this->assertNotEmpty($token);
        $this->assertContains('accounting.view', $loginRes->json('user.permissions'));
        $this->assertContains('beneficiaries.view', $loginRes->json('user.permissions'));
        $this->assertContains('settings.view', $loginRes->json('user.permissions'));

        // 4. Call real tenant endpoints with real NGO admin token -> ALL 200 OK (zero 403!)
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('user.roles.0', 'admin');
        $this->withToken($token)->getJson('/api/v1/tenant/my-permissions')->assertOk()->assertJsonPath('role', 'admin');
        $this->withToken($token)->getJson('/api/v1/tenant/dashboard')->assertOk();
        $this->withToken($token)->getJson('/api/v1/tenant/beneficiaries')->assertOk();
        $this->withToken($token)->getJson('/api/v1/tenant/settings')->assertOk();
    }
}
