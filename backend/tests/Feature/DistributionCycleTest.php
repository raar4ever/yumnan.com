<?php

namespace Tests\Feature;

use App\Models\Beneficiary;
use App\Models\BeneficiaryDependent;
use App\Models\DistributionBlockedAttempt;
use App\Models\DistributionProgram;
use App\Models\InventoryItem;
use App\Models\InventoryTransaction;
use App\Models\JournalEntry;
use App\Models\Tenant;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\RolePermissionService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class DistributionCycleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_two_step_household_basket_delivery_threshold_duplicate_block_and_supervisor_reversal(): void
    {
        $rand = rand(1000, 9999);
        $tenant = Tenant::create([
            'ngo_name' => "جمعية اختبار التوزيع {$rand}",
            'license_number' => "NCNP-DIST-{$rand}",
            'domain_subdomain' => "dist-test-{$rand}",
            'subscription_status' => 'active',
            'is_activated' => true,
            'is_demo' => true,
            'subscription_start_at' => now()->subDay(),
            'subscription_end_at' => now()->addYear(),
        ]);

        RolePermissionService::ensureTenantSpatieSetup($tenant->id);

        $admin = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مشرف الجمعية',
            'email' => "admin-dist-{$rand}@test.local",
            'password' => bcrypt('Secret123!'),
            'user_type' => 'admin',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($admin);

        $distributor = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'موظف التسليم الميداني',
            'email' => "staff-dist-{$rand}@test.local",
            'password' => bcrypt('Secret123!'),
            'user_type' => 'distributor',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($distributor);

        // Item 4: Reject invalid Saudi Mod-10 checksum & preserve birth_date without timezone shift
        $this->actingAs($admin)->postJson('/api/v1/tenant/beneficiaries', [
            'full_name' => 'هوية غير صالحة',
            'national_id' => '1099887766', // invalid Mod-10
            'phone' => '0551112233',
            'birth_date' => '1990-01-01',
        ])->assertStatus(422);

        $createSmall = $this->actingAs($admin)->postJson('/api/v1/tenant/beneficiaries', [
            'full_name' => 'رب أسرة صغيرة',
            'national_id' => '1099887760', // valid Mod-10
            'email' => "small-{$rand}@test.local",
            'phone' => '0551112233',
            'birth_date' => '1990-01-01',
            'marital_status' => 'married',
            'monthly_income' => 2500,
            'social_status_category' => 'impoverished',
            'family_members_count' => 4,
            'status' => 'active',
        ])->assertStatus(201);

        $smallBen = Beneficiary::findOrFail($createSmall->json('data.id'));
        $smallBen->update(['status' => 'active', 'family_members_count' => 4]);
        $this->assertSame('1990-01-01', $smallBen->fresh()->toArray()['birth_date']);

        // Add dependent to small household (valid Mod-10 ID: 1088776651)
        BeneficiaryDependent::create([
            'beneficiary_id' => $smallBen->id,
            'dependent_name' => 'ابن رب الأسرة',
            'relationship' => 'son',
            'national_id' => '1088776651',
        ]);

        // Large family (> 5 members -> 2 baskets)
        $largeBen = Beneficiary::create([
            'tenant_id' => $tenant->id,
            'file_number' => "BEN-2026-9{$rand}",
            'full_name' => 'رب أسرة كبيرة',
            'national_id' => '1000000008', // 1*2=2 + 8 = 10 -> valid Mod-10
            'phone' => '0552223344',
            'family_members_count' => 7,
            'status' => 'active',
        ]);

        // Warehouse, Inventory Item & Distribution Program (threshold = 5, period = 30 days)
        $warehouse = Warehouse::create([
            'tenant_id' => $tenant->id,
            'name' => 'المستودع الرئيسي',
            'is_active' => true,
        ]);

        $item = InventoryItem::create([
            'tenant_id' => $tenant->id,
            'warehouse_id' => $warehouse->id,
            'item_code' => "BSK-{$rand}",
            'item_name' => 'سلة غذائية متكاملة',
            'category' => 'food_basket',
            'unit_of_measure' => 'سلة',
            'current_stock' => 10,
            'unit_cost' => 150,
            'reorder_level' => 3,
            'warehouse_location' => $warehouse->name,
        ]);

        $program = DistributionProgram::create([
            'tenant_id' => $tenant->id,
            'name' => 'برنامج السلة الشهرية',
            'inventory_item_id' => $item->id,
            'warehouse_id' => $warehouse->id,
            'period_days' => 30,
            'period_mode' => 'rolling_from_last',
            'double_basket_threshold' => 5,
            'low_stock_alert_threshold' => 5,
            'is_active' => true,
        ]);

        // Step 1: Verify small family via DEPENDENT'S National ID (Item 6, 7, 9)
        $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/verify', [
            'query' => '1088776651',
            'program_id' => $program->id,
        ])->assertOk()
            ->assertJsonPath('data.eligible', true)
            ->assertJsonPath('data.entitled_quantity', 1)
            ->assertJsonPath('data.family.file_number', $smallBen->file_number)
            ->assertJsonPath('data.recipient.name', 'ابن رب الأسرة')
            ->assertJsonPath('data.recipient.relation', 'ابن')
            ->assertJsonPath('data.recipient.is_registered_member', true);

        // Step 2: Deliver to small family as real distributor (Item 5, 8)
        $deliverSmall = $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/deliver', [
            'beneficiary_id' => $smallBen->id,
            'program_id' => $program->id,
            'recipient_name' => 'ابن رب الأسرة',
            'recipient_relation' => 'ابن',
            'recipient_national_id' => '1088776651',
            'verification_method' => 'national_id',
        ])->assertStatus(201)
            ->assertJsonPath('data.delivery.quantity', 1)
            ->assertJsonPath('data.delivery.delivered_by_name', 'موظف التسليم الميداني');

        $deliveryId = $deliverSmall->json('data.delivery.id');
        $this->assertEquals(9, (int) $item->fresh()->current_stock);

        // Second member (Head of Household) tries to receive in same period -> BLOCKED + logged (Item 9, 12)
        $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/verify', [
            'query' => '1099887760',
            'program_id' => $program->id,
        ])->assertOk()
            ->assertJsonPath('data.eligible', false)
            ->assertJsonPath('data.status_label', 'استلم هذه الفترة');

        $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/deliver', [
            'beneficiary_id' => $smallBen->id,
            'program_id' => $program->id,
            'recipient_name' => 'رب أسرة صغيرة',
            'recipient_relation' => 'رب الأسرة',
        ])->assertStatus(422);

        $this->assertEquals(2, DistributionBlockedAttempt::where('tenant_id', $tenant->id)->count());

        // Large family (> 5 members) receives 2 baskets in ONE click & ONE movement of qty 2 (Item 11)
        $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/verify', [
            'query' => $largeBen->file_number,
            'program_id' => $program->id,
        ])->assertOk()
            ->assertJsonPath('data.eligible', true)
            ->assertJsonPath('data.entitled_quantity', 2);

        $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/deliver', [
            'beneficiary_id' => $largeBen->id,
            'program_id' => $program->id,
            'recipient_name' => 'رب أسرة كبيرة',
            'recipient_relation' => 'رب الأسرة',
            'verification_method' => 'family_card',
        ])->assertStatus(201)
            ->assertJsonPath('data.delivery.quantity', 2);

        $this->assertEquals(7, (int) $item->fresh()->current_stock);
        $this->assertDatabaseHas('inventory_transactions', [
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $largeBen->id,
            'quantity' => 2,
        ]);

        // Item 3: Distributor CANNOT reverse (403); Admin reverses with reason -> stock restored + reversing JE
        $this->actingAs($distributor)->postJson("/api/v1/tenant/distribution/deliveries/{$deliveryId}/reverse", [
            'reason' => 'تسليم خاطئ',
        ])->assertStatus(403);

        $this->actingAs($admin)->postJson("/api/v1/tenant/distribution/deliveries/{$deliveryId}/reverse", [
            'reason' => 'تسليم مسجل بالخطأ على العائلة',
        ])->assertOk()
            ->assertJsonPath('success', true);

        // Stock restored from 7 -> 8
        $this->assertEquals(8, (int) $item->fresh()->current_stock);

        // Small family is eligible again after reversal!
        $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/verify', [
            'query' => $smallBen->file_number,
            'program_id' => $program->id,
        ])->assertOk()
            ->assertJsonPath('data.eligible', true);

        // Item 2: Timeline includes delivery + reversal
        $timeline = $this->actingAs($admin)
            ->getJson("/api/v1/tenant/beneficiaries/{$smallBen->id}/timeline")
            ->assertOk()
            ->json('data.events');
        $types = collect($timeline)->pluck('type')->all();
        $this->assertContains('basket_delivery', $types);
        $this->assertContains('delivery_reversal', $types);

        // Items 14-19: Live dashboard returns exact DB metrics
        $this->actingAs($admin)->getJson("/api/v1/tenant/distribution/dashboard?program_id={$program->id}")
            ->assertOk()
            ->assertJsonPath('data.families.total', 2)
            ->assertJsonPath('data.families.active', 2)
            ->assertJsonPath('data.baskets.total_ready', 8)
            ->assertJsonPath('data.monitoring.delivered_count', 1)
            ->assertJsonPath('data.monitoring.remaining_count', 1)
            ->assertJsonPath('data.coverage.remaining_need_baskets', 1)
            ->assertJsonPath('data.coverage.has_deficit', false);
    }

    public function test_program_15_day_default_family_delete_dependents_and_supervisor_override(): void
    {
        $rand = rand(1000, 9999);
        $tenant = Tenant::create([
            'ngo_name' => "جمعية اختبار متكامل {$rand}",
            'license_number' => "NCNP-DIST2-{$rand}",
            'domain_subdomain' => "dist2-test-{$rand}",
            'subscription_status' => 'active',
            'is_activated' => true,
            'is_demo' => true,
            'subscription_start_at' => now()->subDay(),
            'subscription_end_at' => now()->addYear(),
        ]);

        RolePermissionService::ensureTenantSpatieSetup($tenant->id);

        $admin = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مدير الجمعية',
            'email' => "admin-d2-{$rand}@test.local",
            'password' => bcrypt('Secret123!'),
            'user_type' => 'admin',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($admin);

        $distributor = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مندوب ميداني فعلي',
            'email' => "dist-d2-{$rand}@test.local",
            'password' => bcrypt('Secret123!'),
            'user_type' => 'distributor',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($distributor);

        // Items 4, 5, 6: Create family with spouse + son dependents (NO lease contract, NO dependent ID docs) -> 201, zero 500!
        $famRes = $this->actingAs($admin)->postJson('/api/v1/tenant/beneficiaries', [
            'full_name' => 'رب أسرة مع زوجة وابن',
            'national_id' => '1099887760',
            'email' => "fam-{$rand}@test.local",
            'phone' => '0551112233',
            'birth_date' => '1990-01-01',
            'housing_type' => 'rented', // rented WITHOUT lease contract must pass!
            'marital_status' => 'married',
            'sons_count' => 1,
            'daughters_count' => 0,
            'family_members_count' => 3,
            'monthly_income' => 2000,
            'social_status_category' => 'impoverished',
            'dependents' => [
                ['full_name' => 'زوجة المستفيد', 'relationship' => 'spouse', 'national_id' => ''],
                ['full_name' => 'ابن المستفيد', 'relationship' => 'son', 'national_id' => ''],
            ],
        ])->assertStatus(201);

        $benId = $famRes->json('data.id');
        $ben = Beneficiary::with('dependents')->findOrFail($benId);
        $this->assertCount(2, $ben->dependents);
        $this->assertSame('spouse', $ben->dependents->first()->relationship);

        // Item 2: Create 30-day program + 15-day program, set 15-day as default, verify uses 15 days!
        $warehouse = Warehouse::create(['tenant_id' => $tenant->id, 'name' => 'المستودع الرئيسي', 'is_active' => true]);
        $item = InventoryItem::create([
            'tenant_id' => $tenant->id,
            'warehouse_id' => $warehouse->id,
            'item_code' => "BSK2-{$rand}",
            'item_name' => 'سلة غذائية',
            'category' => 'food_basket',
            'unit_of_measure' => 'سلة',
            'current_stock' => 20,
            'unit_cost' => 100,
            'reorder_level' => 5,
            'warehouse_location' => $warehouse->name,
        ]);

        $p30 = DistributionProgram::create([
            'tenant_id' => $tenant->id,
            'name' => 'برنامج 30 يوم',
            'inventory_item_id' => $item->id,
            'warehouse_id' => $warehouse->id,
            'period_days' => 30,
            'period_mode' => 'rolling_from_last',
            'double_basket_threshold' => 5,
            'is_active' => true,
            'is_default' => true,
        ]);

        $p15Res = $this->actingAs($admin)->postJson('/api/v1/tenant/distribution/programs', [
            'name' => 'برنامج 15 يوم',
            'inventory_item_id' => $item->id,
            'warehouse_id' => $warehouse->id,
            'period_days' => 15,
            'period_mode' => 'rolling_from_last',
            'double_basket_threshold' => 5,
            'is_active' => true,
        ])->assertStatus(201);
        $p15Id = $p15Res->json('data.id');

        $this->actingAs($admin)->postJson("/api/v1/tenant/distribution/programs/{$p15Id}/set-default")->assertOk();

        // Verify without passing program_id -> must pick 15-day default!
        $this->actingAs($distributor)->postJson('/api/v1/tenant/distribution/verify', [
            'query' => $ben->file_number,
        ])->assertOk()
            ->assertJsonPath('data.program.id', $p15Id)
            ->assertJsonPath('data.program.period_days', 15);

        // Item 8: Supervisor override delivery for non-registered recipient -> recorded & appears in dashboard alerts
        $ovrRes = $this->actingAs($admin)->postJson('/api/v1/tenant/distribution/deliver', [
            'beneficiary_id' => $ben->id,
            'program_id' => $p15Id,
            'recipient_name' => 'جار العائلة المفوض',
            'recipient_relation' => 'استثناء مشرف',
            'is_supervisor_override' => true,
            'override_reason' => 'رب الأسرة منوّم بالمستشفى',
        ])->assertStatus(201);
        $deliveryId = $ovrRes->json('data.delivery.id');

        $this->actingAs($admin)->getJson("/api/v1/tenant/distribution/dashboard?program_id={$p15Id}")
            ->assertOk()
            ->assertJsonPath('data.alerts.supervisor_overrides_count', 1);

        // Item 3: Family delete blocked for distributor (403) and blocked for manager while active delivery exists (422)
        $this->actingAs($distributor)->deleteJson("/api/v1/tenant/beneficiaries/{$ben->id}")->assertStatus(403);
        $this->actingAs($admin)->deleteJson("/api/v1/tenant/beneficiaries/{$ben->id}")->assertStatus(422);

        // Reverse delivery -> counter drops to 0 (Item 7), then family & program can be cleanly deleted (Items 2 & 3)
        $this->actingAs($admin)->postJson("/api/v1/tenant/distribution/deliveries/{$deliveryId}/reverse", [
            'reason' => 'تجربة العكس قبل الحذف',
        ])->assertOk()
            ->assertJsonPath('my_delivered_today_count', 0);

        $this->actingAs($admin)->deleteJson("/api/v1/tenant/beneficiaries/{$ben->id}")->assertOk();
        $this->actingAs($admin)->deleteJson("/api/v1/tenant/distribution/programs/{$p15Id}")->assertOk();
    }
}
