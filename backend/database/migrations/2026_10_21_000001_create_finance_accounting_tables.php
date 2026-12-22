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
        // 1. Chart of Accounts (دليل الحسابات الشجري)
        Schema::create('chart_of_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('parent_id')->nullable()->constrained('chart_of_accounts')->nullOnDelete();
            $table->string('account_code', 50)->index();
            $table->string('account_name', 255);
            $table->enum('account_type', ['asset', 'liability', 'net_asset', 'revenue', 'expense']);
            $table->enum('restriction_type', ['unrestricted', 'temporarily_restricted', 'permanently_restricted'])->default('unrestricted');
            $table->tinyInteger('level')->default(1);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['tenant_id', 'account_code']);
        });

        // 2. Cost Centers & Projects (مراكز التكلفة والمشاريع)
        Schema::create('cost_centers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('center_code', 50);
            $table->string('center_name', 255);
            $table->enum('category', ['project', 'program', 'department', 'awqaf', 'administrative']);
            $table->decimal('allocated_budget', 15, 2)->default(0.00);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['tenant_id', 'center_code']);
        });

        // 3. Journal Entries (قيود اليومية)
        Schema::create('journal_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('entry_number', 50)->index();
            $table->date('entry_date');
            $table->enum('entry_type', ['automated', 'manual', 'closing', 'reversing'])->default('automated');
            $table->enum('source_module', ['aid_payout', 'donation', 'salary', 'depreciation', 'manual']);
            $table->unsignedBigInteger('source_id')->nullable();
            $table->text('description');
            $table->enum('status', ['draft', 'posted', 'reversed'])->default('draft');
            $table->foreignId('posted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['tenant_id', 'entry_number']);
        });

        // 4. Journal Entry Lines (سطور قيود اليومية)
        Schema::create('journal_entry_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('journal_entry_id')->constrained('journal_entries')->onDelete('cascade');
            $table->foreignId('account_id')->constrained('chart_of_accounts')->onDelete('restrict');
            $table->foreignId('cost_center_id')->nullable()->constrained('cost_centers')->nullOnDelete();
            $table->decimal('debit', 15, 2)->default(0.00);
            $table->decimal('credit', 15, 2)->default(0.00);
            $table->string('memo', 255)->nullable();
            $table->timestamps();
        });

        // 5. Receipt Vouchers & Donations (سندات القبض والتبرعات)
        Schema::create('receipt_vouchers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('voucher_number', 50)->index();
            $table->date('voucher_date');
            $table->decimal('amount', 15, 2);
            $table->string('donor_name', 255)->nullable();
            $table->string('donor_phone', 25)->nullable();
            $table->enum('payment_method', ['cash', 'bank_transfer', 'credit_card', 'cheque', 'online']);
            $table->foreignId('cost_center_id')->nullable()->constrained('cost_centers')->nullOnDelete();
            $table->enum('restriction_type', ['unrestricted', 'temporarily_restricted', 'permanently_restricted'])->default('unrestricted');
            $table->foreignId('journal_entry_id')->nullable()->constrained('journal_entries')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->enum('status', ['draft', 'confirmed', 'cancelled'])->default('confirmed');
            $table->timestamps();

            $table->unique(['tenant_id', 'voucher_number']);
        });

        // 6. Payment Vouchers & Aid Payouts (أوامر وسندات الصرف)
        Schema::create('payment_vouchers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('voucher_number', 50)->index();
            $table->date('voucher_date');
            $table->decimal('amount', 15, 2);
            $table->string('payee_name', 255);
            $table->unsignedBigInteger('beneficiary_id')->nullable();
            $table->foreignId('cost_center_id')->nullable()->constrained('cost_centers')->nullOnDelete();
            $table->enum('payment_method', ['bank_transfer', 'cheque', 'cash', 'sarie_batch']);
            $table->foreignId('journal_entry_id')->nullable()->constrained('journal_entries')->nullOnDelete();
            $table->enum('status', ['draft', 'approved', 'paid', 'rejected'])->default('draft');
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['tenant_id', 'voucher_number']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payment_vouchers');
        Schema::dropIfExists('receipt_vouchers');
        Schema::dropIfExists('journal_entry_lines');
        Schema::dropIfExists('journal_entries');
        Schema::dropIfExists('cost_centers');
        Schema::dropIfExists('chart_of_accounts');
    }
};
