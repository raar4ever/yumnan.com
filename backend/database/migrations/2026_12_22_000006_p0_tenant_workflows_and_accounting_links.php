<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('campaigns')) {
            Schema::create('campaigns', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
                $table->string('code', 40)->index();
                $table->string('title');
                $table->text('description')->nullable();
                $table->decimal('goal_amount', 14, 2)->default(0);
                $table->decimal('raised_amount', 14, 2)->default(0);
                $table->date('start_date')->nullable();
                $table->date('end_date')->nullable();
                $table->foreignId('cost_center_id')->nullable()->constrained('cost_centers')->nullOnDelete();
                $table->string('restriction_type', 40)->default('temporarily_restricted');
                $table->boolean('is_published_on_portal')->default(true);
                $table->string('status', 30)->default('active');
                $table->timestamps();
            });
        }

        if (Schema::hasTable('receipt_vouchers')) {
            Schema::table('receipt_vouchers', function (Blueprint $table) {
                if (!Schema::hasColumn('receipt_vouchers', 'donor_id')) {
                    $table->unsignedBigInteger('donor_id')->nullable()->after('tenant_id');
                }
                if (!Schema::hasColumn('receipt_vouchers', 'campaign_id')) {
                    $table->unsignedBigInteger('campaign_id')->nullable()->after('cost_center_id');
                }
                if (!Schema::hasColumn('receipt_vouchers', 'bank_account_id')) {
                    $table->unsignedBigInteger('bank_account_id')->nullable()->after('campaign_id');
                }
                if (!Schema::hasColumn('receipt_vouchers', 'transfer_reference')) {
                    $table->string('transfer_reference', 120)->nullable()->after('payment_method');
                }
                if (!Schema::hasColumn('receipt_vouchers', 'journal_entry_id')) {
                    $table->unsignedBigInteger('journal_entry_id')->nullable()->after('status');
                }
            });
        }

        if (Schema::hasTable('waqf_lease_installments')) {
            Schema::table('waqf_lease_installments', function (Blueprint $table) {
                if (!Schema::hasColumn('waqf_lease_installments', 'journal_entry_id')) {
                    $table->unsignedBigInteger('journal_entry_id')->nullable()->after('receipt_voucher_number');
                }
            });
        }

        if (Schema::hasTable('aid_requests')) {
            Schema::table('aid_requests', function (Blueprint $table) {
                if (!Schema::hasColumn('aid_requests', 'need_score')) {
                    $table->unsignedTinyInteger('need_score')->nullable()->after('recommended_amount');
                }
                if (!Schema::hasColumn('aid_requests', 'installments_count')) {
                    $table->unsignedTinyInteger('installments_count')->default(1)->after('need_score');
                }
                if (!Schema::hasColumn('aid_requests', 'disbursed_amount')) {
                    $table->decimal('disbursed_amount', 14, 2)->default(0)->after('installments_count');
                }
                if (!Schema::hasColumn('aid_requests', 'cost_center_id')) {
                    $table->unsignedBigInteger('cost_center_id')->nullable()->after('disbursed_amount');
                }
                if (!Schema::hasColumn('aid_requests', 'journal_entry_id')) {
                    $table->unsignedBigInteger('journal_entry_id')->nullable()->after('cost_center_id');
                }
            });
        }

        if (!Schema::hasTable('aid_disbursements')) {
            Schema::create('aid_disbursements', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
                $table->foreignId('aid_request_id')->constrained('aid_requests')->cascadeOnDelete();
                $table->foreignId('beneficiary_id')->constrained('beneficiaries')->cascadeOnDelete();
                $table->unsignedTinyInteger('installment_number')->default(1);
                $table->decimal('amount', 14, 2);
                $table->date('due_date')->nullable();
                $table->timestamp('disbursed_at')->nullable();
                $table->string('payment_method', 40)->default('bank_transfer');
                $table->string('reference_number', 120)->nullable();
                $table->unsignedBigInteger('journal_entry_id')->nullable();
                $table->string('status', 30)->default('scheduled');
                $table->unsignedBigInteger('disbursed_by')->nullable();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('inventory_transactions')) {
            Schema::table('inventory_transactions', function (Blueprint $table) {
                if (!Schema::hasColumn('inventory_transactions', 'unit_cost')) {
                    $table->decimal('unit_cost', 12, 2)->default(0)->after('quantity');
                }
                if (!Schema::hasColumn('inventory_transactions', 'journal_entry_id')) {
                    $table->unsignedBigInteger('journal_entry_id')->nullable()->after('created_by');
                }
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('aid_disbursements');
        Schema::dropIfExists('campaigns');
    }
};
