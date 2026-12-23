<?php

namespace Tests\Feature;

use App\Models\AidRequest;
use App\Models\Campaign;
use App\Models\NcnpComplianceTracker;
use App\Models\Tenant;
use App\Models\User;
use App\Services\RolePermissionService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class PublicPortalAndRegressionsTest extends TestCase
{
    use DatabaseTransactions;

    private function createTenantAndAdmin(): array
    {
        $rand = rand(1000, 9999);
        $tenant = Tenant::create([
            'ngo_name' => 'جمعية اختبار الانحدار',
            'license_number' => 'NCNP-REG-' . $rand,
            'domain_subdomain' => 'reg-test-ngo-' . $rand,
            'subscription_status' => 'active',
            'is_activated' => true,
            'subscription_start_at' => now()->subDay(),
            'subscription_end_at' => now()->addYear(),
        ]);

        RolePermissionService::ensureTenantSpatieSetup($tenant->id);

        $admin = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مدير الجمعية',
            'email' => "admin-reg-{$rand}@reg-test.test",
            'password' => bcrypt('Secret123!'),
            'user_type' => 'admin',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($admin);

        return [$tenant, $admin];
    }

    public function test_public_aid_request_succeeds_even_without_assistance_type_and_reaches_committee(): void
    {
        [$tenant] = $this->createTenantAndAdmin();

        $res = $this->postJson('/api/v1/public/aid-requests', [
            'tenant_id' => $tenant->id,
            'full_name' => 'مستفيد اختبار بوابة',
            'national_id' => '1098765432',
            'phone' => '0551234567',
            'marital_status' => 'married',
            'family_members_count' => 4,
            'monthly_income' => 2500,
            'monthly_expenses' => 3800,
            'social_status_category' => 'impoverished',
            'assistance_type' => '',
            'requested_amount' => 900,
            'notes' => 'اختبار طلب مساعدة 900 ر.س',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['data' => ['request_number', 'file_number', 'need_score', 'status']]);

        $this->assertDatabaseHas('aid_requests', [
            'tenant_id' => $tenant->id,
            'requested_amount' => 900,
            'status' => 'committee_review',
        ]);
    }

    public function test_public_portal_governance_score_matches_internal_average(): void
    {
        [$tenant] = $this->createTenantAndAdmin();

        // Empty tenant -> null
        $emptyRes = $this->getJson('/api/v1/public/ngo/' . $tenant->domain_subdomain);
        $emptyRes->assertOk()->assertJsonPath('data.tenant.governance_score', null);

        // Seed 6 standards with [50, 10, 10, 0, 0, 0] -> avg = 11.7
        $scores = [50, 10, 10, 0, 0, 0];
        foreach ($scores as $idx => $score) {
            NcnpComplianceTracker::create([
                'tenant_id' => $tenant->id,
                'standard_code' => 'NCNP-STD-' . ($idx + 1),
                'category' => 'compliance',
                'standard_name' => "معيار {$idx}",
                'weight_percentage' => 100 / 6,
                'achieved_score' => $score,
                'status' => $score > 0 ? 'partially_compliant' : 'under_review',
            ]);
        }

        $res = $this->getJson('/api/v1/public/ngo/' . $tenant->domain_subdomain);
        $res->assertOk()->assertJsonPath('data.tenant.governance_score', 11.7);
    }

    public function test_campaign_codes_are_monotonically_unique_after_deletion(): void
    {
        [$tenant, $admin] = $this->createTenantAndAdmin();

        $c1 = $this->actingAs($admin)->postJson('/api/v1/tenant/campaigns', [
            'title' => 'حملة 1',
            'goal_amount' => 5000,
        ])->assertStatus(201)->json('data');

        $c2 = $this->actingAs($admin)->postJson('/api/v1/tenant/campaigns', [
            'title' => 'حملة 2',
            'goal_amount' => 6000,
        ])->assertStatus(201)->json('data');

        Campaign::where('id', $c1['id'])->delete();

        $c3 = $this->actingAs($admin)->postJson('/api/v1/tenant/campaigns', [
            'title' => 'حملة 3',
            'goal_amount' => 7000,
        ])->assertStatus(201)->json('data');

        $this->assertNotEquals($c2['code'], $c3['code']);
        $this->assertStringEndsWith('-003', $c3['code']);
    }

    public function test_activity_logs_enforced_via_spatie_rbac(): void
    {
        [$tenant, $admin] = $this->createTenantAndAdmin();

        $this->actingAs($admin)
            ->getJson('/api/v1/tenant/activity-logs')
            ->assertOk();

        $this->actingAs($admin)
            ->withHeader('X-Preview-Role', 'auditor')
            ->getJson('/api/v1/tenant/activity-logs')
            ->assertOk();

        $this->actingAs($admin)
            ->withHeader('X-Preview-Role', 'researcher')
            ->getJson('/api/v1/tenant/activity-logs')
            ->assertStatus(403);
    }
}
