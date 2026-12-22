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
        Schema::create('waqf_leases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('awqaf_asset_id')->nullable()->constrained('awqaf_assets')->nullOnDelete();
            $table->string('contract_number')->index();
            $table->string('tenant_name');
            $table->string('tenant_id_number')->nullable();
            $table->string('tenant_phone');
            $table->string('unit_name');
            $table->decimal('annual_rent', 14, 2);
            $table->enum('payment_frequency', ['annual', 'semi_annual', 'quarterly', 'monthly'])->default('quarterly');
            $table->date('start_date');
            $table->date('end_date');
            $table->decimal('total_due', 14, 2)->default(0);
            $table->decimal('total_collected', 14, 2)->default(0);
            $table->enum('status', ['active', 'expired', 'terminated', 'pending_payment'])->default('active');
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('waqf_lease_installments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('waqf_lease_id')->constrained('waqf_leases')->cascadeOnDelete();
            $table->integer('installment_number')->default(1);
            $table->date('due_date');
            $table->decimal('amount', 14, 2);
            $table->decimal('paid_amount', 14, 2)->default(0);
            $table->timestamp('paid_at')->nullable();
            $table->string('payment_method')->nullable();
            $table->string('receipt_voucher_number')->nullable();
            $table->enum('status', ['pending', 'paid', 'overdue', 'partially_paid'])->default('pending');
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('waqf_lease_installments');
        Schema::dropIfExists('waqf_leases');
    }
};

