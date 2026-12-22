<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->foreignId('plan_id')->nullable()->after('tax_number')->constrained('subscription_plans')->nullOnDelete();
            $table->decimal('agreed_amount_sar', 12, 2)->nullable()->after('plan_id');
            $table->boolean('is_demo')->default(false)->index()->after('is_activated');
        });

        // Explicitly flag known demo/test organizations so they never pollute real SaaS KPIs
        DB::table('tenants')
            ->whereIn('domain_subdomain', ['yumnan-demo', 'albir'])
            ->orWhere('domain_subdomain', 'like', '%test%')
            ->orWhere('domain_subdomain', 'like', '%-qa-%')
            ->update(['is_demo' => true]);

        // 1. SaaS Contracts (العقود والملحقات)
        Schema::create('saas_contracts', function (Blueprint $table) {
            $table->id();
            $table->string('contract_number', 60)->unique();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('plan_id')->nullable()->constrained('subscription_plans')->nullOnDelete();
            $table->foreignId('parent_contract_id')->nullable()->constrained('saas_contracts')->nullOnDelete();
            $table->string('contract_type', 30)->default('new'); // new, renewal, addendum
            $table->decimal('agreed_amount_sar', 12, 2)->default(0);
            $table->decimal('vat_sar', 12, 2)->default(0);
            $table->decimal('total_amount_sar', 12, 2)->default(0);
            $table->unsignedSmallInteger('duration_months')->default(12);
            $table->date('start_date');
            $table->date('end_date');
            $table->string('payment_schedule', 30)->default('single'); // single, installments
            $table->unsignedTinyInteger('installments_count')->default(1);
            $table->string('status', 30)->default('draft')->index(); // draft, pending_signature, signed, active, expired, cancelled
            $table->string('signed_by_name', 150)->nullable();
            $table->timestamp('signed_at')->nullable();
            $table->string('signed_document_url', 500)->nullable();
            $table->json('terms_snapshot')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // 2. Contract Installments (جدول الدفعات)
        Schema::create('saas_contract_installments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contract_id')->constrained('saas_contracts')->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->unsignedSmallInteger('installment_number');
            $table->date('due_date')->index();
            $table->decimal('amount_sar', 12, 2);
            $table->decimal('paid_amount_sar', 12, 2)->default(0);
            $table->string('status', 20)->default('due')->index(); // due, partial, paid, overdue
            $table->timestamps();
        });

        // Link subscription_invoices to contract & installment
        Schema::table('subscription_invoices', function (Blueprint $table) {
            $table->foreignId('contract_id')->nullable()->after('plan_id')->constrained('saas_contracts')->nullOnDelete();
            $table->foreignId('installment_id')->nullable()->after('contract_id')->constrained('saas_contract_installments')->nullOnDelete();
            $table->date('due_date')->nullable()->after('issued_at');
        });

        // 3. Payment Receipts (سندات القبض — لا تُحذف، تُعكس بسند عكسي مرتبط فقط)
        Schema::create('saas_payment_receipts', function (Blueprint $table) {
            $table->id();
            $table->string('receipt_number', 60)->unique();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('contract_id')->nullable()->constrained('saas_contracts')->nullOnDelete();
            $table->foreignId('installment_id')->nullable()->constrained('saas_contract_installments')->nullOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained('subscription_invoices')->nullOnDelete();
            $table->string('receipt_type', 20)->default('receipt'); // receipt, reversal
            $table->foreignId('reversed_receipt_id')->nullable()->constrained('saas_payment_receipts')->nullOnDelete();
            $table->text('reversal_reason')->nullable();
            $table->decimal('amount_sar', 12, 2);
            $table->date('payment_date');
            $table->string('payment_method', 30)->default('bank_transfer'); // bank_transfer, mada, apple_pay, cash
            $table->string('reference_number', 120)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saas_payment_receipts');
        Schema::table('subscription_invoices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('installment_id');
            $table->dropConstrainedForeignId('contract_id');
            $table->dropColumn('due_date');
        });
        Schema::dropIfExists('saas_contract_installments');
        Schema::dropIfExists('saas_contracts');
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropConstrainedForeignId('plan_id');
            $table->dropColumn(['agreed_amount_sar', 'is_demo']);
        });
    }
};
