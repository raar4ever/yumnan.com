<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Beneficiary;
use App\Models\InventoryItem;
use App\Models\Tenant;
use App\Models\User;
use App\Services\RolePermissionService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BeneficiaryPortalTest extends TestCase
{
    use DatabaseTransactions;

    private function captureNextEmailOtp(callable $trigger): string
    {
        $capturedCode = '';
        Event::listen(MessageSending::class, function (MessageSending $event) use (&$capturedCode) {
            $body = (string) $event->message->getTextBody();
            if (preg_match('/\b(\d{6})\b/', $body, $m)) {
                $capturedCode = $m[1];
            }
        });
        $trigger();
        return $capturedCode;
    }

    private function createNgoAndStaff(string $slugSuffix): array
    {
        $rand = rand(1000, 9999);
        $tenant = Tenant::create([
            'ngo_name' => "جمعية اختبار المستفيدين {$slugSuffix}",
            'license_number' => "NCNP-BEN-{$rand}",
            'domain_subdomain' => "ben-portal-{$slugSuffix}-{$rand}",
            'national_address' => 'الرياض - حي العليا',
            'portal_bio' => 'جمعية خيرية مرخصة لرعاية الأسر',
            'working_hours' => 'الأحد - الخميس، 8 ص - 4 م',
            'contact_phone' => '0112223344',
            'beneficiary_registration_open' => true,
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
            'email' => "admin-{$slugSuffix}-{$rand}@ben.test",
            'password' => bcrypt('Secret123!'),
            'user_type' => 'admin',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($admin);

        return [$tenant, $admin];
    }

    public function test_beneficiary_portal_full_end_to_end_cycle(): void
    {
        [$tenantA, $adminA] = $this->createNgoAndStaff('a');
        [$tenantB] = $this->createNgoAndStaff('b');
        $slugA = $tenantA->domain_subdomain;

        // 1. NGO public identity endpoint
        $this->getJson("/api/v1/public/ngo/{$slugA}/beneficiary")
            ->assertOk()
            ->assertJsonPath('data.ngo_name', $tenantA->ngo_name)
            ->assertJsonPath('data.beneficiary_registration_open', true);

        // 2. Request EMAIL OTP (never returns dev_otp!) & register beneficiary strictly into Tenant A
        $otpCode = $this->captureNextEmailOtp(function () use ($slugA) {
            $this->postJson("/api/v1/public/ngo/{$slugA}/beneficiary/otp/request", [
                'email' => 'ben-test-a@yumnan.test',
                'phone' => '0551112233',
                'purpose' => 'register',
            ])->assertOk()
                ->assertJsonPath('delivery_channel', 'email')
                ->assertJsonPath('delivery_status', 'sent')
                ->assertJsonPath('expires_in_seconds', 600)
                ->assertJsonMissingPath('dev_otp');
        });
        $this->assertMatchesRegularExpression('/^\d{6}$/', $otpCode);

        $regRes = $this->postJson("/api/v1/public/ngo/{$slugA}/beneficiary/register", [
            'full_name' => 'مستفيد اختبار شامل',
            'national_id' => '1099887766',
            'email' => 'ben-test-a@yumnan.test',
            'phone' => '0551112233',
            'otp_code' => $otpCode,
            'city' => 'الرياض',
            'family_members_count' => 4,
            'monthly_income' => 2000,
            'monthly_expenses' => 3500,
            'iban' => 'SA4420000001234567891234',
        ])->assertStatus(201)
            ->assertJsonPath('data.status', 'pending_verification');

        $benToken = $regRes->json('data.token');
        $beneficiary = Beneficiary::where('tenant_id', $tenantA->id)->where('national_id', '1099887766')->firstOrFail();
        $this->assertSame('ben-test-a@yumnan.test', $beneficiary->email);

        // Confirm beneficiary does NOT exist in Tenant B
        $this->assertDatabaseMissing('beneficiaries', [
            'tenant_id' => $tenantB->id,
            'national_id' => '1099887766',
        ]);

        // 3. Prevent duplicate national_id registration in the same NGO
        $otpDup = $this->captureNextEmailOtp(function () use ($slugA) {
            $this->postJson("/api/v1/public/ngo/{$slugA}/beneficiary/otp/request", [
                'email' => 'ben-test-a@yumnan.test',
                'phone' => '0551112233',
                'purpose' => 'register',
            ])->assertOk()->assertJsonMissingPath('dev_otp');
        });

        $dupRes = $this->postJson("/api/v1/public/ngo/{$slugA}/beneficiary/register", [
            'full_name' => 'مستفيد مكرر',
            'national_id' => '1099887766',
            'email' => 'ben-test-a@yumnan.test',
            'phone' => '0551112233',
            'otp_code' => $otpDup,
        ])->assertStatus(422)
            ->assertJsonPath('error_code', 'DUPLICATE_NATIONAL_ID');
        // Ensure duplicate error does NOT leak previous file_number
        $this->assertStringNotContainsString($beneficiary->file_number, (string) $dupRes->json('message'));

        // 3b. Beneficiary uploads a real document -> staff rejects with reason -> staff approves
        Storage::fake('public');
        $docRes = $this->withHeader('X-Beneficiary-Token', $benToken)
            ->post("/api/v1/public/ngo/{$slugA}/beneficiary/documents", [
                'document_label' => 'عقد إيجار موحد',
                'file' => UploadedFile::fake()->create('lease.pdf', 120, 'application/pdf'),
            ])->assertStatus(201);
        $docId = $docRes->json('data.id');
        $this->assertNotEmpty($docId);

        // Reject without reason -> 422
        $this->actingAs($adminA)->postJson("/api/v1/tenant/beneficiaries/{$beneficiary->id}/documents/{$docId}/review", [
            'decision' => 'rejected',
        ])->assertStatus(422);

        // Reject with reason -> 200
        $this->actingAs($adminA)->postJson("/api/v1/tenant/beneficiaries/{$beneficiary->id}/documents/{$docId}/review", [
            'decision' => 'rejected',
            'review_notes' => 'العقد منتهي الصلاحية',
        ])->assertOk();

        // Approve -> 200
        $this->actingAs($adminA)->postJson("/api/v1/tenant/beneficiaries/{$beneficiary->id}/documents/{$docId}/review", [
            'decision' => 'approved',
        ])->assertOk();

        // 4. Add family member + reject with reason then activate
        $this->actingAs($adminA)->postJson("/api/v1/tenant/beneficiaries/{$beneficiary->id}/dependents", [
            'full_name' => 'ابن المستفيد',
            'relationship' => 'ابن',
            'national_id' => '1122334455',
        ])->assertStatus(201);

        $this->actingAs($adminA)->putJson("/api/v1/tenant/beneficiaries/{$beneficiary->id}/status", [
            'status' => 'rejected',
            'rejection_reason' => 'صورة عقد الإيجار غير واضحة',
            'correction_instructions' => 'يرجى إعادة رفع عقد إيجار ساري من منصة إيجار',
        ])->assertOk();

        // Check masked ID, masked IBAN, rejection reason & family member in /me
        $meRes = $this->withHeader('X-Beneficiary-Token', $benToken)
            ->getJson("/api/v1/public/ngo/{$slugA}/beneficiary/me")
            ->assertOk()
            ->assertJsonPath('data.profile.status', 'rejected')
            ->assertJsonPath('data.profile.national_id_masked', '10******66')
            ->assertJsonPath('data.profile.iban_masked', 'SA44****************1234')
            ->assertJsonPath('data.profile.rejection_reason', 'صورة عقد الإيجار غير واضحة')
            ->assertJsonCount(1, 'data.dependents');

        // Confirm token is rejected on Tenant B (strict tenant isolation)
        $this->withHeader('X-Beneficiary-Token', $benToken)
            ->getJson("/api/v1/public/ngo/{$tenantB->domain_subdomain}/beneficiary/me")
            ->assertStatus(401);

        // 5. Activate beneficiary, seed inventory basket, issue unique pickup code, redeem ONCE, block duplicate
        $this->actingAs($adminA)->putJson("/api/v1/tenant/beneficiaries/{$beneficiary->id}/status", [
            'status' => 'active',
        ])->assertOk();

        $basket = InventoryItem::create([
            'tenant_id' => $tenantA->id,
            'item_code' => 'BSK-TEST-01',
            'item_name' => 'سلة غذائية رمضانية',
            'unit_of_measure' => 'سلة',
            'current_stock' => 10,
            'reorder_level' => 2,
            'estimated_unit_value' => 150,
        ]);

        $entRes = $this->actingAs($adminA)->postJson('/api/v1/tenant/beneficiaries/entitlements', [
            'beneficiary_id' => $beneficiary->id,
            'entitlement_type' => 'in_kind_basket',
            'title' => 'سلة غذائية شهرية',
            'inventory_item_id' => $basket->id,
            'quantity' => 2,
            'pickup_location' => 'مستودع الفرع الرئيسي',
        ])->assertStatus(201);

        $pickupCode = $entRes->json('data.pickup_code');
        $this->assertStringStartsWith('PKP-', $pickupCode);

        // First scan/redemption -> succeeds, deducts 2 from stock (10 -> 8), creates balanced journal entry
        $this->actingAs($adminA)->postJson('/api/v1/tenant/beneficiaries/redeem', [
            'pickup_code' => $pickupCode,
        ])->assertOk();

        $this->assertEquals(8.0, (float) $basket->fresh()->current_stock);

        // Second scan/redemption of the SAME code -> MUST FAIL (422 ALREADY_DELIVERED) & stock stays 8!
        $this->actingAs($adminA)->postJson('/api/v1/tenant/beneficiaries/redeem', [
            'pickup_code' => $pickupCode,
        ])->assertStatus(422)
            ->assertJsonPath('error_code', 'ALREADY_DELIVERED');

        $this->assertEquals(8.0, (float) $basket->fresh()->current_stock);

        // 6. Saudi National ID / Iqama barcode lookup + audit trail with masked ID
        $ent2 = $this->actingAs($adminA)->postJson('/api/v1/tenant/beneficiaries/entitlements', [
            'beneficiary_id' => $beneficiary->id,
            'entitlement_type' => 'in_kind_basket',
            'title' => 'سلة إضافية للتحقق بالهوية',
            'inventory_item_id' => $basket->id,
            'quantity' => 1,
            'pickup_location' => 'مستودع الفرع الرئيسي',
        ])->assertStatus(201);
        $pickupCode2 = $ent2->json('data.pickup_code');

        // Direct 10-digit Saudi ID lookup
        $this->actingAs($adminA)->getJson('/api/v1/tenant/beneficiaries/lookup-code?code=1099887766')
            ->assertOk()
            ->assertJsonPath('match_type', 'national_id')
            ->assertJsonPath('identification_method', 'national_id')
            ->assertJsonPath('data.beneficiary.national_id_masked', '10******66')
            ->assertJsonCount(1, 'data.ready_entitlements');

        // Scanned barcode payload containing Saudi ID
        $this->actingAs($adminA)->getJson('/api/v1/tenant/beneficiaries/lookup-code?code=' . urlencode('KSA-ID|1099887766|V1'))
            ->assertOk()
            ->assertJsonPath('match_type', 'national_id')
            ->assertJsonPath('identification_method', 'national_id');

        // Redeem using national_id identification method -> audit log records method & masked ID ONLY
        $this->actingAs($adminA)->postJson('/api/v1/tenant/beneficiaries/redeem', [
            'pickup_code' => $pickupCode2,
            'identification_method' => 'national_id',
        ])->assertOk()
            ->assertJsonPath('data.entitlement.identification_method', 'national_id');

        $entList = $this->actingAs($adminA)->getJson('/api/v1/tenant/beneficiaries/entitlements')
            ->assertOk()
            ->json('data.entitlements');
        $matchedRow = collect($entList)->firstWhere('pickup_code', $pickupCode2);
        $this->assertNotNull($matchedRow);
        $this->assertSame('national_id', $matchedRow['identification_method']);

        $auditLog = ActivityLog::where('tenant_id', $tenantA->id)
            ->where('module', 'beneficiaries')
            ->where('action', 'approve')
            ->latest('id')
            ->firstOrFail();

        $this->assertStringContainsString('هوية/إقامة', (string) $auditLog->description);
        $this->assertStringContainsString('10******66', (string) $auditLog->description);
        $this->assertStringNotContainsString('1099887766', (string) $auditLog->description);
        $this->assertStringNotContainsString('1099887766', json_encode($auditLog->toArray()));

        // 7. RBAC enforcement: ONLY distributor role (and admin) can lookup/redeem; researcher/accountant/auditor/employee get 403
        $ent3 = $this->actingAs($adminA)->postJson('/api/v1/tenant/beneficiaries/entitlements', [
            'beneficiary_id' => $beneficiary->id,
            'entitlement_type' => 'in_kind_basket',
            'title' => 'سلة اختبار صلاحية دور التوزيع',
            'inventory_item_id' => $basket->id,
            'quantity' => 1,
            'pickup_location' => 'مستودع الفرع الرئيسي',
        ])->assertStatus(201);
        $pickupCode3 = $ent3->json('data.pickup_code');

        foreach (['researcher', 'accountant', 'auditor', 'employee'] as $blockedRole) {
            $blockedUser = User::create([
                'tenant_id' => $tenantA->id,
                'name' => "موظف {$blockedRole}",
                'email' => "{$blockedRole}-" . rand(1000, 9999) . "@ben.test",
                'password' => bcrypt('Secret123!'),
                'user_type' => $blockedRole,
                'is_active' => true,
            ]);
            RolePermissionService::syncUserRole($blockedUser);

            $this->actingAs($blockedUser)
                ->getJson('/api/v1/tenant/beneficiaries/lookup-code?code=1099887766')
                ->assertStatus(403);

            $this->actingAs($blockedUser)
                ->postJson('/api/v1/tenant/beneficiaries/redeem', [
                    'pickup_code' => $pickupCode3,
                    'identification_method' => 'national_id',
                ])
                ->assertStatus(403);
        }

        $distributor = User::create([
            'tenant_id' => $tenantA->id,
            'name' => 'موظف التوزيع الميداني',
            'email' => 'distributor-' . rand(1000, 9999) . '@ben.test',
            'password' => bcrypt('Secret123!'),
            'user_type' => 'distributor',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($distributor);

        $this->actingAs($distributor)
            ->getJson('/api/v1/tenant/beneficiaries/lookup-code?code=1099887766')
            ->assertOk()
            ->assertJsonPath('match_type', 'national_id');

        $this->actingAs($distributor)
            ->postJson('/api/v1/tenant/beneficiaries/redeem', [
                'pickup_code' => $pickupCode3,
                'identification_method' => 'national_id',
            ])
            ->assertOk()
            ->assertJsonPath('data.entitlement.delivered_by_name', 'موظف التوزيع الميداني')
            ->assertJsonPath('data.entitlement.identification_method', 'national_id');

        // 8. Verify BOTH NGO manager notification bell AND beneficiary portal notification received delivery alert
        $adminNotifs = $this->actingAs($adminA)
            ->getJson('/api/v1/tenant/notifications')
            ->assertOk()
            ->json('notifications');
        $deliveryNotif = collect($adminNotifs)->firstWhere('id', 'ent_delivered_' . $ent3->json('data.id'));
        $this->assertNotNull($deliveryNotif);
        $this->assertSame('تم تسليم مستحق لمستفيد', $deliveryNotif['title']);
        $this->assertStringContainsString('موظف التوزيع الميداني', (string) $deliveryNotif['message']);
        $this->assertStringContainsString('هوية/إقامة', (string) $deliveryNotif['message']);

        $benMe = $this->withHeader('X-Beneficiary-Token', $benToken)
            ->getJson("/api/v1/public/ngo/{$slugA}/beneficiary/me")
            ->assertOk()
            ->json('data');
        $this->assertGreaterThanOrEqual(1, (int) $benMe['unread_notifications_count']);
        $benDeliveryNotif = collect($benMe['timeline'] ?? [])->first(
            fn ($n) => str_contains((string) ($n['title'] ?? ''), 'تم تسليم المستحق')
                && str_contains((string) ($n['notes'] ?? ''), 'هوية/إقامة')
        );
        $this->assertNotNull($benDeliveryNotif);
    }

    public function test_extended_beneficiary_registration_with_location_docs_signature_and_aid_link(): void
    {
        [$tenant, $admin] = $this->createNgoAndStaff('ext');
        $slug = $tenant->domain_subdomain;
        Storage::fake('public');

        $otp = $this->captureNextEmailOtp(function () use ($slug) {
            $this->postJson("/api/v1/public/ngo/{$slug}/beneficiary/otp/request", [
                'email' => 'ext-ben@yumnan.test',
                'phone' => '0559998877',
                'purpose' => 'register',
            ])->assertOk()->assertJsonMissingPath('dev_otp');
        });

        $res = $this->post("/api/v1/public/ngo/{$slug}/beneficiary/register", [
            'full_name' => 'مستفيد التسجيل الموسع',
            'national_id' => '1088776655',
            'email' => 'ext-ben@yumnan.test',
            'birth_date' => '1988-05-14',
            'nationality' => 'المملكة العربية السعودية',
            'is_social_security_registered' => '1',
            'phone' => '0559998877',
            'secondary_phone' => '0551110099',
            'city' => 'الرياض',
            'district' => 'العليا',
            'street' => 'طريق الملك فهد',
            'building_number' => '4120',
            'nearby_landmark' => 'بجوار جامع الملك خالد',
            'location_lat' => '24.6911',
            'location_lng' => '46.6853',
            'housing_type' => 'rented',
            'marital_status' => 'married',
            'sons_count' => 2,
            'daughters_count' => 3,
            'monthly_income' => 2500,
            'monthly_rent_amount' => 1800,
            'requested_aid_type' => 'food_basket',
            'declaration_accepted' => '1',
            'applicant_name' => 'مستفيد التسجيل الموسع',
            'applicant_signature' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
            'otp_code' => $otp,
            'doc_national_id' => UploadedFile::fake()->create('id.pdf', 100, 'application/pdf'),
            'doc_lease_contract' => UploadedFile::fake()->create('lease.pdf', 100, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertStatus(201);

        $appNo = $res->json('data.application_number');
        $this->assertStringStartsWith('APP-', (string) $appNo);
        $this->assertNotEmpty($res->json('data.application_date_gregorian'));
        $hijri = (string) $res->json('data.application_date_hijri');
        $this->assertNotEmpty($hijri);
        $this->assertNotSame($res->json('data.application_date_gregorian'), $hijri);
        $this->assertStringStartsWith('AID-', (string) $res->json('data.aid_request_number'));

        $ben = Beneficiary::where('tenant_id', $tenant->id)->where('national_id', '1088776655')->firstOrFail();
        $this->assertTrue($ben->is_social_security_registered);
        $this->assertSame(2, $ben->sons_count);
        $this->assertSame(3, $ben->daughters_count);
        // 1 (applicant) + 1 (spouse) + 2 sons + 3 daughters = 7
        $this->assertSame(7, $ben->family_members_count);
        $this->assertSame('https://www.google.com/maps?q=24.6911,46.6853', $ben->location_map_url);
        $this->assertSame('0551110099', $ben->secondary_phone);
        $this->assertEquals(1800.0, (float) $ben->monthly_rent_amount);
        $this->assertTrue($ben->declaration_accepted);
        $this->assertNotEmpty($ben->applicant_signature);
        $this->assertNotNull($ben->received_at);
        $this->assertCount(2, $ben->attachments_json ?? []);

        // Linked aid request created automatically in committee queue
        $this->assertDatabaseHas('aid_requests', [
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $ben->id,
            'aid_type' => 'food_basket',
            'status' => 'committee_review',
        ]);

        // Verify real distributor account receives housing location_map_url on lookup, while non-distributor gets 403
        $distributor = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مندوب التوزيع',
            'email' => 'dist-loc-' . rand(1000, 9999) . '@ben.test',
            'password' => bcrypt('Secret123!'),
            'user_type' => 'distributor',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($distributor);

        $lookupPayload = $this->actingAs($distributor)
            ->getJson('/api/v1/tenant/beneficiaries/lookup-code?code=1088776655')
            ->assertOk()
            ->assertJsonPath('data.beneficiary.location_map_url', 'https://www.google.com/maps?q=24.6911,46.6853')
            ->assertJsonPath('data.beneficiary.national_id_masked', '10******55')
            ->json('data.beneficiary');
        $this->assertArrayNotHasKey('national_id', $lookupPayload);
        $this->assertArrayNotHasKey('birth_date', $lookupPayload);
        $this->assertArrayNotHasKey('attachments_json', $lookupPayload);
        $this->assertArrayNotHasKey('applicant_signature', $lookupPayload);

        // Real distributor reading beneficiaries list & timeline MUST NOT see raw national_id, birth_date, docs, or signature
        $distTimeline = $this->actingAs($distributor)
            ->getJson("/api/v1/tenant/beneficiaries/{$ben->id}/timeline")
            ->assertOk()
            ->json('data.beneficiary');
        $this->assertSame('10******55', $distTimeline['national_id']);
        $this->assertNull($distTimeline['birth_date']);
        $this->assertNull($distTimeline['attachments_json']);
        $this->assertNull($distTimeline['applicant_signature']);
        $this->assertSame('https://www.google.com/maps?q=24.6911,46.6853', $distTimeline['location_map_url']);
        $this->assertStringNotContainsString('1088776655', json_encode($distTimeline));

        // Distributor MUST be blocked (403) from Settings & Users/Permissions
        $this->actingAs($distributor)
            ->getJson('/api/v1/tenant/settings')
            ->assertStatus(403);
        $this->actingAs($distributor)
            ->postJson('/api/v1/tenant/beneficiaries', ['full_name' => 'ممنوع'])
            ->assertStatus(403);

        $accountant = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'محاسب',
            'email' => 'acc-loc-' . rand(1000, 9999) . '@ben.test',
            'password' => bcrypt('Secret123!'),
            'user_type' => 'accountant',
            'is_active' => true,
        ]);
        RolePermissionService::syncUserRole($accountant);

        $this->actingAs($accountant)
            ->getJson('/api/v1/tenant/beneficiaries/lookup-code?code=1088776655')
            ->assertStatus(403);
    }

    public function test_email_only_otp_delivery_logging_cooldown_and_no_dev_otp(): void
    {
        [$tenant, $admin] = $this->createNgoAndStaff('mail');
        $slug = $tenant->domain_subdomain;

        // 1. Request EMAIL OTP -> succeeds, NEVER returns dev_otp, valid 10 min (600s), cooldown 60s
        $otpRes = $this->postJson("/api/v1/public/ngo/{$slug}/beneficiary/otp/request", [
            'email' => 'beneficiary-otp@yumnan.test',
            'purpose' => 'register',
            'enforce_cooldown' => true,
        ])->assertOk()
            ->assertJsonPath('delivery_channel', 'email')
            ->assertJsonPath('delivery_status', 'sent')
            ->assertJsonPath('cooldown_seconds', 60)
            ->assertJsonPath('expires_in_seconds', 600)
            ->assertJsonMissingPath('dev_otp');

        $logId = $otpRes->json('delivery_log_id');
        $this->assertNotNull($logId);

        // 2. Controlled resend cooldown blocks immediate duplicate OTP request with 429
        $this->postJson("/api/v1/public/ngo/{$slug}/beneficiary/otp/request", [
            'email' => 'beneficiary-otp@yumnan.test',
            'purpose' => 'register',
            'enforce_cooldown' => true,
        ])->assertStatus(429)
            ->assertJsonPath('error_code', 'OTP_COOLDOWN');

        // 3. NGO admin email delivery log endpoint lists the sent OTP entry
        $logs = $this->actingAs($admin)->getJson('/api/v1/tenant/settings/email-logs')
            ->assertOk()
            ->json('data');
        $matched = collect($logs)->firstWhere('id', $logId);
        $this->assertNotNull($matched);
        $this->assertSame('sent', $matched['status']);
        $this->assertSame('beneficiary_otp', $matched['purpose']);

        // 4. Test email endpoint from NGO settings logs success for valid domain
        $this->actingAs($admin)->postJson('/api/v1/tenant/settings/email-test', [
            'recipient_email' => 'ngo-test@yumnan.test',
        ])->assertOk()
            ->assertJsonPath('data.status', 'sent');

        // 5. Non-existent / invalid domain MUST fail honestly (422) and log status='failed' in email_delivery_logs
        $failRes = $this->actingAs($admin)->postJson('/api/v1/tenant/settings/email-test', [
            'recipient_email' => 'nobody@nonexistent-domain-xyz999.invalid',
        ])->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('data.status', 'failed');
        $failLogId = $failRes->json('data.log_id');
        $this->assertNotNull($failLogId);

        $logsAfterFail = $this->actingAs($admin)->getJson('/api/v1/tenant/settings/email-logs')
            ->assertOk()
            ->json('data');
        $failedRow = collect($logsAfterFail)->firstWhere('id', $failLogId);
        $this->assertNotNull($failedRow);
        $this->assertSame('failed', $failedRow['status']);
        $this->assertNotEmpty($failedRow['error_message']);
    }

    public function test_organization_logo_upload_replace_and_delete(): void
    {
        [$tenant, $admin] = $this->createNgoAndStaff('logo');
        $slug = $tenant->domain_subdomain;
        Storage::fake('public');

        // 1. Upload initial PNG logo
        $file1 = UploadedFile::fake()->image('org-logo-1.png', 200, 200);
        $up1 = $this->actingAs($admin)
            ->post('/api/v1/tenant/settings/logo', ['logo' => $file1], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('success', true);
        $url1 = (string) $up1->json('data.portal_logo_url');
        $this->assertStringContainsString("/api/v1/public/tenants/{$tenant->id}/logo?v=", $url1);

        // Serving the logo endpoint directly returns HTTP 200 with image/png
        $this->get("/api/v1/public/tenants/{$tenant->id}/logo")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');

        // Reflected in /auth/me and public beneficiary portal NGO info
        $admin->unsetRelation('tenant');
        $this->actingAs($admin)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('tenant.portal_logo_url', $url1);

        $this->getJson("/api/v1/public/ngo/{$slug}/beneficiary")
            ->assertOk()
            ->assertJsonPath('data.portal_logo_url', $url1);

        // 2. Replace logo with a new file
        $file2 = UploadedFile::fake()->image('org-logo-2.png', 240, 240);
        $up2 = $this->actingAs($admin)
            ->post('/api/v1/tenant/settings/logo', ['logo' => $file2], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('success', true);
        $url2 = (string) $up2->json('data.portal_logo_url');
        $this->assertNotSame($url1, $url2);

        // 3. Delete logo -> returns null and clears tenant.portal_logo_url
        $this->actingAs($admin)
            ->deleteJson('/api/v1/tenant/settings/logo')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.portal_logo_url', null);

        $admin->unsetRelation('tenant');
        $this->actingAs($admin)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('tenant.portal_logo_url', null);
    }
}
