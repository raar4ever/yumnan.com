<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1) Users: add accountant & auditor roles, must_change_password, invited_at
        if (Schema::hasTable('users')) {
            if (DB::getDriverName() === 'mysql') {
                DB::statement("ALTER TABLE users MODIFY COLUMN user_type VARCHAR(30) NOT NULL DEFAULT 'employee'");
            }
            Schema::table('users', function (Blueprint $table) {
                if (!Schema::hasColumn('users', 'must_change_password')) {
                    $table->boolean('must_change_password')->default(false);
                }
                if (!Schema::hasColumn('users', 'invited_at')) {
                    $table->timestamp('invited_at')->nullable();
                }
            });
        }

        // 2) Chart of Accounts: bank account metadata (bank_name, iban, opening_balance)
        if (Schema::hasTable('chart_of_accounts')) {
            Schema::table('chart_of_accounts', function (Blueprint $table) {
                if (!Schema::hasColumn('chart_of_accounts', 'bank_name')) {
                    $table->string('bank_name', 120)->nullable();
                }
                if (!Schema::hasColumn('chart_of_accounts', 'iban')) {
                    $table->string('iban', 40)->nullable();
                }
                if (!Schema::hasColumn('chart_of_accounts', 'opening_balance')) {
                    $table->decimal('opening_balance', 14, 2)->default(0);
                }
            });
        }

        // 3) Journal Entries: support draft -> approved -> posted -> reversed workflow
        if (Schema::hasTable('journal_entries')) {
            if (DB::getDriverName() === 'mysql') {
                DB::statement("ALTER TABLE journal_entries MODIFY COLUMN status VARCHAR(20) NOT NULL DEFAULT 'draft'");
            }
            Schema::table('journal_entries', function (Blueprint $table) {
                if (!Schema::hasColumn('journal_entries', 'approved_by')) {
                    $table->unsignedBigInteger('approved_by')->nullable();
                }
                if (!Schema::hasColumn('journal_entries', 'approved_at')) {
                    $table->timestamp('approved_at')->nullable();
                }
            });
        }

        // 4) Employees: Qiwa contract & document expiry dates
        if (Schema::hasTable('employees')) {
            Schema::table('employees', function (Blueprint $table) {
                if (!Schema::hasColumn('employees', 'qiwa_contract_number')) {
                    $table->string('qiwa_contract_number', 80)->nullable();
                }
                if (!Schema::hasColumn('employees', 'contract_end_date')) {
                    $table->date('contract_end_date')->nullable();
                }
                if (!Schema::hasColumn('employees', 'id_expiry_date')) {
                    $table->date('id_expiry_date')->nullable();
                }
            });
        }

        // 5) Receipt Vouchers: donation_category (zakat / sadaqah / waqf)
        if (Schema::hasTable('receipt_vouchers')) {
            Schema::table('receipt_vouchers', function (Blueprint $table) {
                if (!Schema::hasColumn('receipt_vouchers', 'donation_category')) {
                    $table->string('donation_category', 30)->default('sadaqah');
                }
            });
        }

        // 6) Governance Compliance Calendar (obligations & deadlines)
        if (!Schema::hasTable('governance_compliance_deadlines')) {
            Schema::create('governance_compliance_deadlines', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
                $table->string('title', 255);
                $table->string('category', 50)->default('ncnp_report'); // license, general_assembly, financial_statements, ncnp_report, other
                $table->date('due_date');
                $table->string('status', 30)->default('pending'); // pending, completed, overdue
                $table->string('owner_name', 150)->nullable();
                $table->string('evidence_url', 500)->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        // 7) Email Delivery Logs (SMTP verification & invite tracking)
        if (!Schema::hasTable('email_delivery_logs')) {
            Schema::create('email_delivery_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->nullable()->index();
                $table->string('recipient_email', 255);
                $table->string('subject', 255);
                $table->string('purpose', 50)->default('notification'); // invite, password_reset, smtp_test, notification
                $table->string('status', 20)->default('sent'); // sent, failed
                $table->text('error_message')->nullable();
                $table->string('smtp_host', 150)->nullable();
                $table->string('encryption', 30)->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('email_delivery_logs');
        Schema::dropIfExists('governance_compliance_deadlines');
    }
};
