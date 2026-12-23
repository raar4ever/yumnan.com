<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Extend tenants with NGO identity & beneficiary portal controls
        Schema::table('tenants', function (Blueprint $table) {
            if (!Schema::hasColumn('tenants', 'portal_bio')) {
                $table->text('portal_bio')->nullable()->after('national_address');
            }
            if (!Schema::hasColumn('tenants', 'portal_logo_url')) {
                $table->string('portal_logo_url')->nullable()->after('portal_bio');
            }
            if (!Schema::hasColumn('tenants', 'working_hours')) {
                $table->string('working_hours', 255)->nullable()->after('portal_logo_url');
            }
            if (!Schema::hasColumn('tenants', 'contact_phone')) {
                $table->string('contact_phone', 40)->nullable()->after('working_hours');
            }
            if (!Schema::hasColumn('tenants', 'contact_email')) {
                $table->string('contact_email', 150)->nullable()->after('contact_phone');
            }
            if (!Schema::hasColumn('tenants', 'contact_whatsapp')) {
                $table->string('contact_whatsapp', 40)->nullable()->after('contact_email');
            }
            if (!Schema::hasColumn('tenants', 'beneficiary_registration_open')) {
                $table->boolean('beneficiary_registration_open')->default(true)->after('contact_whatsapp');
            }
        });

        // 2. Extend beneficiaries for verification workflow, rejection details & digital card code
        if (Schema::hasTable('beneficiaries')) {
            // Convert status to string(40) so pending_verification / active / rejected / missing_documents / suspended all work cleanly
            try {
                DB::statement("ALTER TABLE `beneficiaries` MODIFY COLUMN `status` VARCHAR(40) NOT NULL DEFAULT 'active'");
            } catch (\Throwable) {
                // SQLite or non-MySQL fallback
            }

            Schema::table('beneficiaries', function (Blueprint $table) {
                if (!Schema::hasColumn('beneficiaries', 'rejection_reason')) {
                    $table->text('rejection_reason')->nullable()->after('status');
                }
                if (!Schema::hasColumn('beneficiaries', 'rejected_at')) {
                    $table->timestamp('rejected_at')->nullable()->after('rejection_reason');
                }
                if (!Schema::hasColumn('beneficiaries', 'correction_instructions')) {
                    $table->text('correction_instructions')->nullable()->after('rejected_at');
                }
                if (!Schema::hasColumn('beneficiaries', 'card_code')) {
                    $table->string('card_code', 64)->nullable()->unique()->after('correction_instructions');
                }
            });
        }

        // 3. OTP table for beneficiary registration, login & status tracking (with attempt limits)
        if (!Schema::hasTable('beneficiary_otps')) {
            Schema::create('beneficiary_otps', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('phone', 30)->index();
                $table->string('national_id', 30)->nullable()->index();
                $table->string('purpose', 30)->default('login'); // register | login | track
                $table->string('code_hash');
                $table->unsignedTinyInteger('attempts')->default(0);
                $table->timestamp('expires_at');
                $table->timestamp('verified_at')->nullable();
                $table->string('ip_address', 64)->nullable();
                $table->timestamps();
            });
        }

        // 4. Scoped Beneficiary Session tokens (strictly isolated from staff Sanctum tokens)
        if (!Schema::hasTable('beneficiary_sessions')) {
            Schema::create('beneficiary_sessions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('beneficiary_id')->index();
                $table->string('token_hash', 64)->unique();
                $table->timestamp('expires_at');
                $table->timestamp('last_used_at')->nullable();
                $table->timestamps();
            });
        }

        // 5. Beneficiary Status Timeline & Notifications
        if (!Schema::hasTable('beneficiary_status_logs')) {
            Schema::create('beneficiary_status_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('beneficiary_id')->index();
                $table->string('event_type', 50); // registered | status_changed | document_uploaded | profile_update_requested | profile_update_reviewed | entitlement_issued | pickup_confirmed
                $table->string('from_status', 40)->nullable();
                $table->string('to_status', 40)->nullable();
                $table->string('title', 255);
                $table->text('notes')->nullable();
                $table->string('actor_name', 150)->nullable();
                $table->boolean('is_read')->default(false);
                $table->timestamps();
            });
        }

        // 6. Beneficiary Entitlements (ready baskets & approved disbursements with unique single-use pickup code)
        if (!Schema::hasTable('beneficiary_entitlements')) {
            Schema::create('beneficiary_entitlements', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('beneficiary_id')->index();
                $table->unsignedBigInteger('aid_request_id')->nullable()->index();
                $table->unsignedBigInteger('aid_disbursement_id')->nullable()->index();
                $table->unsignedBigInteger('inventory_item_id')->nullable()->index();
                $table->string('entitlement_type', 30); // in_kind_basket | cash_disbursement
                $table->string('title', 255);
                $table->decimal('quantity', 10, 2)->default(1);
                $table->decimal('amount', 12, 2)->default(0);
                $table->string('pickup_code', 40)->unique();
                $table->date('pickup_date')->nullable();
                $table->string('pickup_time_window', 100)->nullable();
                $table->string('pickup_location', 255)->nullable();
                $table->string('status', 30)->default('ready'); // ready | delivered | cancelled
                $table->timestamp('delivered_at')->nullable();
                $table->unsignedBigInteger('delivered_by_user_id')->nullable();
                $table->string('delivered_by_name', 150)->nullable();
                $table->unsignedBigInteger('journal_entry_id')->nullable();
                $table->string('voucher_number', 60)->nullable();
                $table->unsignedBigInteger('inventory_transaction_id')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        // 7. Beneficiary Profile Update Requests (reviewed by NGO staff)
        if (!Schema::hasTable('beneficiary_profile_requests')) {
            Schema::create('beneficiary_profile_requests', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('beneficiary_id')->index();
                $table->json('requested_changes_json');
                $table->text('reason')->nullable();
                $table->string('status', 30)->default('pending'); // pending | approved | rejected
                $table->unsignedBigInteger('reviewed_by')->nullable();
                $table->text('review_notes')->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('beneficiary_profile_requests');
        Schema::dropIfExists('beneficiary_entitlements');
        Schema::dropIfExists('beneficiary_status_logs');
        Schema::dropIfExists('beneficiary_sessions');
        Schema::dropIfExists('beneficiary_otps');
    }
};
