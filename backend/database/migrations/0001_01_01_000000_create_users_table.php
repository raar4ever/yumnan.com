<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Tenants (NGOs / Associations)
        Schema::create('tenants', function (Blueprint $table) {
            $table->id();
            $table->string('ngo_name');
            $table->string('license_number')->unique();
            $table->string('domain_subdomain')->nullable()->unique();
            $table->text('national_address')->nullable();
            $table->string('tax_number', 50)->nullable();
            $table->enum('subscription_status', ['active', 'suspended', 'pending', 'expired'])->default('pending');
            $table->date('subscription_start_at')->nullable();
            $table->date('subscription_end_at')->nullable();
            $table->boolean('is_activated')->default(false);
            $table->unsignedBigInteger('activated_by')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // Tenant Subscription Audit Logs
        Schema::create('tenant_subscription_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->enum('action', ['activated', 'renewed', 'suspended', 'expired']);
            $table->integer('period_months')->nullable();
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedBigInteger('performed_by')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // Users
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->string('name');
            $table->string('national_id', 20)->nullable()->index();
            $table->string('email')->unique();
            $table->string('phone', 25)->nullable();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->enum('user_type', ['super_admin', 'admin', 'employee', 'researcher', 'board_member', 'donor'])->default('admin');
            $table->boolean('is_active')->default(true);
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sessions');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('users');
        Schema::dropIfExists('tenant_subscription_logs');
        Schema::dropIfExists('tenants');
    }
};
