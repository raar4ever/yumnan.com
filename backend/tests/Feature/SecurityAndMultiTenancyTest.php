<?php

namespace Tests\Feature;

use App\Models\CostCenter;
use App\Models\Employee;
use App\Models\InventoryItem;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SecurityAndMultiTenancyTest extends TestCase
{
    /**
     * Test Tenant Row-Level Isolation: Tenant 1 cannot access Tenant 2 resources.
     */
    public function test_tenant_data_isolation(): void
    {
        $tenant1 = Tenant::where('id', 1)->first() ?: Tenant::create([
            'ngo_name' => 'Tenant One NGO',
            'license_number' => 'NCNP-1001',
            'subdomain' => 'tenant1',
            'subscription_status' => 'active',
            'subscription_start_at' => now()->toDateString(),
            'subscription_end_at' => now()->addYear()->toDateString(),
            'is_activated' => true,
        ]);

        $tenant2 = Tenant::where('id', 2)->first() ?: Tenant::create([
            'ngo_name' => 'Tenant Two NGO',
            'license_number' => 'NCNP-1002',
            'subdomain' => 'tenant2',
            'subscription_status' => 'active',
            'subscription_start_at' => now()->toDateString(),
            'subscription_end_at' => now()->addYear()->toDateString(),
            'is_activated' => true,
        ]);

        $user1 = User::where('tenant_id', $tenant1->id)->first() ?: User::factory()->create([
            'tenant_id' => $tenant1->id,
            'user_type' => 'admin',
        ]);

        $user2 = User::where('tenant_id', $tenant2->id)->first() ?: User::factory()->create([
            'tenant_id' => $tenant2->id,
            'user_type' => 'admin',
        ]);

        // Create an inventory item for Tenant 2
        $itemTenant2 = InventoryItem::create([
            'tenant_id' => $tenant2->id,
            'item_code' => 'SKU-SEC-TEST-' . rand(1000, 9999),
            'item_name' => 'Confidential Item Tenant 2',
            'category' => 'General',
            'unit_of_measure' => 'Unit',
            'warehouse_location' => 'Riyadh Warehouse 2',
            'current_quantity' => 50,
            'min_reorder_level' => 10,
            'cost_per_unit' => 100,
            'is_in_kind_donation' => true,
        ]);

        // When User 1 requests inventory, they should NOT see Tenant 2's item
        $response = $this->actingAs($user1)->getJson('/api/v1/tenant/inventory');
        $response->assertStatus(200);

        $items = collect($response->json('data.items'));
        $this->assertFalse($items->contains('id', $itemTenant2->id), 'Security Breach: Tenant 1 accessed Tenant 2 inventory item');
    }

    /**
     * Test Subscription Suspension Gate: Suspended tenant cannot access tenant endpoints.
     */
    public function test_suspended_tenant_is_blocked(): void
    {
        $suspendedTenant = Tenant::create([
            'ngo_name' => 'Suspended NGO',
            'license_number' => 'NCNP-SUSP-' . rand(100, 999),
            'subdomain' => 'suspended-' . rand(100, 999),
            'subscription_status' => 'suspended',
            'subscription_start_at' => now()->subMonth()->toDateString(),
            'subscription_end_at' => now()->addMonths(5)->toDateString(),
            'is_activated' => false,
        ]);

        $userSuspended = User::create([
            'tenant_id' => $suspendedTenant->id,
            'name' => 'Suspended Admin',
            'email' => 'admin.susp.' . rand(1000, 9999) . '@yumnan.com',
            'password' => bcrypt('password123'),
            'user_type' => 'admin',
            'is_active' => true,
        ]);

        $response = $this->actingAs($userSuspended)->getJson('/api/v1/tenant/dashboard');
        $response->assertStatus(403);
        $response->assertJsonFragment(['status' => 'suspended']);
    }

    /**
     * Test Balanced Journal Entries Invariance: Unbalanced entries must be rejected.
     */
    public function test_unbalanced_journal_entry_is_rejected(): void
    {
        $tenant = Tenant::where('subscription_status', 'active')->first();
        $user = User::where('tenant_id', $tenant->id)->first();

        // Attempt to post unbalanced journal entry (Debit: 5000, Credit: 3000)
        $unbalancedPayload = [
            'entry_date' => now()->toDateString(),
            'description' => 'Unbalanced test transaction',
            'lines' => [
                [
                    'account_id' => 1,
                    'cost_center_id' => null,
                    'debit' => 5000,
                    'credit' => 0,
                    'description' => 'Debit side',
                ],
                [
                    'account_id' => 2,
                    'cost_center_id' => null,
                    'debit' => 0,
                    'credit' => 3000,
                    'description' => 'Credit side (unbalanced)',
                ],
            ],
        ];

        $response = $this->actingAs($user)->postJson('/api/v1/tenant/journal-entries', $unbalancedPayload);
        $response->assertStatus(422);
    }

    /**
     * Test Inventory Stock Disbursement Safeguard: Cannot disburse more than available stock.
     */
    public function test_inventory_overdraw_is_prevented(): void
    {
        $tenant = Tenant::where('subscription_status', 'active')->first();
        $user = User::where('tenant_id', $tenant->id)->first();

        $item = InventoryItem::where('tenant_id', $tenant->id)->first();
        $excessiveQuantity = $item->current_quantity + 99999;

        $payload = [
            'inventory_item_id' => $item->id,
            'transaction_type' => 'distribution_out',
            'quantity' => $excessiveQuantity,
            'unit_cost' => $item->cost_per_unit,
            'beneficiary_name' => 'Fahad Al-Harbi',
            'reference_document' => 'AID-DISBURSE-TEST',
        ];

        $response = $this->actingAs($user)->postJson('/api/v1/tenant/inventory/transactions', $payload);
        $response->assertStatus(422);
    }

    /**
     * Test Super Admin Route Protection: Tenant admin must NOT access /api/v1/admin/* endpoints.
     */
    public function test_non_super_admin_cannot_access_admin_routes(): void
    {
        $tenantAdmin = User::where('user_type', 'admin')->first();
        $superAdmin = User::where('user_type', 'super_admin')->first();

        $this->assertNotNull($tenantAdmin);
        $this->assertNotNull($superAdmin);

        $this->actingAs($tenantAdmin)
            ->getJson('/api/v1/admin/tenants')
            ->assertStatus(403)
            ->assertJsonFragment(['error_code' => 'FORBIDDEN_SUPER_ADMIN_ONLY']);

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/admin/tenants')
            ->assertStatus(200);
    }

    /**
     * Test Backend RBAC Enforcement: Roles are strictly enforced on tenant modules.
     */
    public function test_rbac_restricts_unauthorized_roles(): void
    {
        $researcher = User::where('user_type', 'researcher')->first();
        $boardMember = User::where('user_type', 'board_member')->first();

        $this->assertNotNull($researcher);
        $this->assertNotNull($boardMember);

        // Researcher can access beneficiaries, but NOT accounting or governance or settings mutations
        $this->actingAs($researcher)->getJson('/api/v1/tenant/beneficiaries')->assertStatus(200);
        $this->actingAs($researcher)->getJson('/api/v1/tenant/chart-of-accounts')->assertStatus(403);
        $this->actingAs($researcher)->getJson('/api/v1/tenant/meetings')->assertStatus(403);

        // Board member can access governance & financial statements, but NOT HR or fleet
        $this->actingAs($boardMember)->getJson('/api/v1/tenant/meetings')->assertStatus(200);
        $this->actingAs($boardMember)->getJson('/api/v1/tenant/financial-statements')->assertStatus(200);
        $this->actingAs($boardMember)->getJson('/api/v1/tenant/hr')->assertStatus(403);
        $this->actingAs($boardMember)->getJson('/api/v1/tenant/fleet')->assertStatus(403);
    }

    /**
     * Test Public NGO Portal Donation Payment Gateway Flow.
     */
    public function test_public_portal_donation_returns_verified_payment_reference(): void
    {
        $tenant = Tenant::where('subscription_status', 'active')->first();

        $this->getJson('/api/v1/public/ngo/' . $tenant->domain_subdomain)
            ->assertStatus(200)
            ->assertJsonPath('success', true);

        $response = $this->postJson('/api/v1/public/donations', [
            'tenant_id' => $tenant->id,
            'donor_name' => 'Test Donor',
            'donor_phone' => '+966501234567',
            'amount' => 150,
            'payment_method' => 'mada',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.payment.verified', true);
    }
}
