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
        // 1. Donors & Grantors (الداعمين والمانحين)
        Schema::create('donors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->enum('donor_type', ['individual', 'company', 'grantor_foundation', 'government'])->default('individual');
            $table->string('name', 255);
            $table->string('phone', 25)->nullable()->index();
            $table->string('email', 255)->nullable();
            $table->enum('donor_tier', ['platinum', 'gold', 'regular', 'one_time'])->default('one_time');
            $table->decimal('total_contributions', 15, 2)->default(0.00);
            $table->timestamps();
        });

        // 2. Awqaf Assets & Endowments (أصول وعقود الأوقاف)
        Schema::create('awqaf_assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('waqf_name', 255);
            $table->string('waqf_deed_number', 100);
            $table->foreignId('cost_center_id')->nullable()->constrained('cost_centers')->nullOnDelete();
            $table->decimal('annual_rental_value', 15, 2)->default(0.00);
            $table->text('waqf_condition_text');
            $table->timestamps();
        });

        // 3. Volunteer Opportunities (الفرص التطوعية وساعات التطوع)
        Schema::create('volunteer_opportunities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('title', 255);
            $table->integer('target_volunteers')->default(5);
            $table->integer('allocated_hours')->default(20);
            $table->date('start_date');
            $table->date('end_date');
            $table->decimal('economic_value_per_hour', 6, 2)->default(35.00);
            $table->enum('status', ['open', 'in_progress', 'completed', 'canceled'])->default('open');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('volunteer_opportunities');
        Schema::dropIfExists('awqaf_assets');
        Schema::dropIfExists('donors');
    }
};
