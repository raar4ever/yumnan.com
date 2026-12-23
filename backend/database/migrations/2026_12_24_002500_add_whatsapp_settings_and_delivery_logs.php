<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            if (!Schema::hasColumn('tenants', 'whatsapp_sender_number')) {
                $table->string('whatsapp_sender_number', 30)->nullable()->after('contact_whatsapp');
            }
            if (!Schema::hasColumn('tenants', 'whatsapp_provider')) {
                $table->string('whatsapp_provider', 30)->default('meta_cloud')->after('whatsapp_sender_number');
            }
            if (!Schema::hasColumn('tenants', 'whatsapp_phone_number_id')) {
                $table->string('whatsapp_phone_number_id', 120)->nullable()->after('whatsapp_provider');
            }
            if (!Schema::hasColumn('tenants', 'whatsapp_access_token')) {
                $table->text('whatsapp_access_token')->nullable()->after('whatsapp_phone_number_id');
            }
            if (!Schema::hasColumn('tenants', 'whatsapp_api_url')) {
                $table->string('whatsapp_api_url', 500)->nullable()->after('whatsapp_access_token');
            }
            if (!Schema::hasColumn('tenants', 'whatsapp_enabled')) {
                $table->boolean('whatsapp_enabled')->default(false)->after('whatsapp_api_url');
            }
        });

        if (!Schema::hasTable('whatsapp_delivery_logs')) {
            Schema::create('whatsapp_delivery_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('beneficiary_id')->nullable()->index();
                $table->string('sender_number', 30)->nullable();
                $table->string('recipient_phone', 30)->index();
                $table->string('purpose', 40)->default('notification'); // otp, status_update, entitlement_issued, pickup_confirmed, test
                $table->text('message_summary');
                $table->string('status', 25)->default('failed'); // queued, sent, delivered, failed
                $table->string('provider_message_id', 160)->nullable()->index();
                $table->text('error_message')->nullable();
                $table->unsignedSmallInteger('attempt_count')->default(1);
                $table->timestamp('sent_at')->nullable();
                $table->timestamp('delivered_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('whatsapp_delivery_logs');

        Schema::table('tenants', function (Blueprint $table) {
            foreach ([
                'whatsapp_sender_number',
                'whatsapp_provider',
                'whatsapp_phone_number_id',
                'whatsapp_access_token',
                'whatsapp_api_url',
                'whatsapp_enabled',
            ] as $col) {
                if (Schema::hasColumn('tenants', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
