<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('payroll_runs')) {
            Schema::create('payroll_runs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
                $table->string('payroll_month', 7);
                $table->string('status', 20)->default('draft'); // draft, approved, paid
                $table->unsignedInteger('employees_count')->default(0);
                $table->decimal('gross_salaries', 14, 2)->default(0);
                $table->decimal('employee_gosi', 14, 2)->default(0);
                $table->decimal('employer_gosi', 14, 2)->default(0);
                $table->decimal('eosb_provision', 14, 2)->default(0);
                $table->decimal('net_salaries', 14, 2)->default(0);
                $table->string('payment_reference', 120)->nullable();
                $table->unsignedBigInteger('journal_entry_id')->nullable();
                $table->unsignedBigInteger('approved_by')->nullable();
                $table->timestamp('approved_at')->nullable();
                $table->timestamp('paid_at')->nullable();
                $table->timestamps();

                $table->unique(['tenant_id', 'payroll_month']);
            });
        }

        if (Schema::hasTable('ncnp_compliance_tracker')) {
            Schema::table('ncnp_compliance_tracker', function (Blueprint $table) {
                if (!Schema::hasColumn('ncnp_compliance_tracker', 'evaluator_name')) {
                    $table->string('evaluator_name', 150)->nullable();
                }
                if (!Schema::hasColumn('ncnp_compliance_tracker', 'is_locked')) {
                    $table->boolean('is_locked')->default(false);
                }
                if (!Schema::hasColumn('ncnp_compliance_tracker', 'approved_at')) {
                    $table->timestamp('approved_at')->nullable();
                }
            });
        }

        if (Schema::hasTable('governance_meetings')) {
            Schema::table('governance_meetings', function (Blueprint $table) {
                if (!Schema::hasColumn('governance_meetings', 'approval_status')) {
                    $table->string('approval_status', 30)->default('draft');
                }
                if (!Schema::hasColumn('governance_meetings', 'signed_by')) {
                    $table->string('signed_by', 150)->nullable();
                }
                if (!Schema::hasColumn('governance_meetings', 'signed_at')) {
                    $table->timestamp('signed_at')->nullable();
                }
            });
        }

        if (Schema::hasTable('tenants')) {
            Schema::table('tenants', function (Blueprint $table) {
                if (!Schema::hasColumn('tenants', 'fiscal_lock_date')) {
                    $table->date('fiscal_lock_date')->nullable();
                }
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('payroll_runs');
    }
};
