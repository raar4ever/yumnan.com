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
        // General Assembly Memberships
        Schema::create('general_assembly_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('member_code', 50)->index();
            $table->string('full_name');
            $table->string('national_id', 20)->index();
            $table->enum('membership_type', ['founding', 'active', 'associate', 'honorary'])->default('active');
            $table->decimal('annual_fee', 12, 2)->default(500.00);
            $table->enum('fee_status', ['paid', 'due', 'exempt'])->default('due');
            $table->boolean('voting_eligible')->default(false);
            $table->date('join_date');
            $table->date('fee_paid_date')->nullable();
            $table->string('phone', 25)->nullable();
            $table->string('email')->nullable();
            $table->enum('status', ['active', 'expired', 'suspended'])->default('active');
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // Transparency & Public Disclosure Documents
        Schema::create('transparency_disclosures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('title');
            $table->enum('document_type', ['annual_report', 'financial_audit', 'bylaws', 'board_formation', 'ncnp_license']);
            $table->integer('year')->nullable();
            $table->string('file_url')->nullable();
            $table->date('published_date');
            $table->boolean('is_public')->default(true);
            $table->text('description')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('transparency_disclosures');
        Schema::dropIfExists('general_assembly_members');
    }
};
