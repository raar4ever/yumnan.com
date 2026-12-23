<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('tenant_role_permissions')) {
            Schema::create('tenant_role_permissions', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('role', 40);
                $table->string('module', 50);
                $table->boolean('can_view')->default(true);
                $table->boolean('can_create')->default(false);
                $table->boolean('can_edit')->default(false);
                $table->boolean('can_delete')->default(false);
                $table->boolean('can_approve')->default(false);
                $table->timestamps();
                $table->unique(['tenant_id', 'role', 'module'], 'tenant_role_mod_unique');
            });
        }

        if (!Schema::hasTable('notification_reads')) {
            Schema::create('notification_reads', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->nullable()->index();
                $table->unsignedBigInteger('user_id')->index();
                $table->string('notification_key', 120);
                $table->timestamp('read_at')->useCurrent();
                $table->timestamps();
                $table->unique(['user_id', 'notification_key'], 'user_notif_key_unique');
            });
        }

        Schema::table('beneficiaries', function (Blueprint $table) {
            if (!Schema::hasColumn('beneficiaries', 'city')) {
                $table->string('city', 100)->nullable()->after('phone');
            }
            if (!Schema::hasColumn('beneficiaries', 'housing_type')) {
                $table->string('housing_type', 40)->nullable()->after('city');
            }
            if (!Schema::hasColumn('beneficiaries', 'attachments_json')) {
                $table->json('attachments_json')->nullable()->after('status');
            }
        });

        Schema::table('donors', function (Blueprint $table) {
            if (!Schema::hasColumn('donors', 'donor_number')) {
                $table->string('donor_number', 50)->nullable()->after('tenant_id');
            }
            if (!Schema::hasColumn('donors', 'city')) {
                $table->string('city', 100)->nullable()->after('email');
            }
            if (!Schema::hasColumn('donors', 'notes')) {
                $table->text('notes')->nullable()->after('city');
            }
            if (!Schema::hasColumn('donors', 'last_thanked_at')) {
                $table->timestamp('last_thanked_at')->nullable()->after('notes');
            }
        });

        Schema::table('employees', function (Blueprint $table) {
            if (!Schema::hasColumn('employees', 'annual_leave_balance')) {
                $table->decimal('annual_leave_balance', 6, 2)->default(21)->after('hire_date');
            }
            if (!Schema::hasColumn('employees', 'used_leave_days')) {
                $table->decimal('used_leave_days', 6, 2)->default(0)->after('annual_leave_balance');
            }
        });

        if (Schema::hasTable('payroll_runs') && !Schema::hasColumn('payroll_runs', 'absence_deductions')) {
            Schema::table('payroll_runs', function (Blueprint $table) {
                $table->decimal('absence_deductions', 12, 2)->default(0)->after('eosb_provision');
            });
        }

        Schema::table('awqaf_assets', function (Blueprint $table) {
            if (!Schema::hasColumn('awqaf_assets', 'nazir_name')) {
                $table->string('nazir_name', 150)->nullable()->after('waqf_deed_number');
            }
            if (!Schema::hasColumn('awqaf_assets', 'nazir_phone')) {
                $table->string('nazir_phone', 40)->nullable()->after('nazir_name');
            }
            if (!Schema::hasColumn('awqaf_assets', 'market_valuation')) {
                $table->decimal('market_valuation', 14, 2)->nullable()->after('annual_rental_value');
            }
            if (!Schema::hasColumn('awqaf_assets', 'valuation_date')) {
                $table->date('valuation_date')->nullable()->after('market_valuation');
            }
            if (!Schema::hasColumn('awqaf_assets', 'annual_depreciation_rate')) {
                $table->decimal('annual_depreciation_rate', 5, 2)->default(0)->after('valuation_date');
            }
            if (!Schema::hasColumn('awqaf_assets', 'accumulated_depreciation')) {
                $table->decimal('accumulated_depreciation', 14, 2)->default(0)->after('annual_depreciation_rate');
            }
            if (!Schema::hasColumn('awqaf_assets', 'maintenance_reserve_rate')) {
                $table->decimal('maintenance_reserve_rate', 5, 2)->default(10)->after('accumulated_depreciation');
            }
            if (!Schema::hasColumn('awqaf_assets', 'maintenance_reserve_balance')) {
                $table->decimal('maintenance_reserve_balance', 14, 2)->default(0)->after('maintenance_reserve_rate');
            }
        });

        Schema::table('waqf_leases', function (Blueprint $table) {
            if (!Schema::hasColumn('waqf_leases', 'ejar_contract_ref')) {
                $table->string('ejar_contract_ref', 100)->nullable()->after('contract_number');
            }
        });

        Schema::table('inventory_items', function (Blueprint $table) {
            if (!Schema::hasColumn('inventory_items', 'batch_number')) {
                $table->string('batch_number', 80)->nullable()->after('estimated_unit_value');
            }
            if (!Schema::hasColumn('inventory_items', 'expiry_date')) {
                $table->date('expiry_date')->nullable()->after('batch_number');
            }
        });

        Schema::table('inventory_transactions', function (Blueprint $table) {
            if (!Schema::hasColumn('inventory_transactions', 'donor_id')) {
                $table->unsignedBigInteger('donor_id')->nullable()->after('item_id');
            }
            if (!Schema::hasColumn('inventory_transactions', 'batch_number')) {
                $table->string('batch_number', 80)->nullable()->after('unit_cost');
            }
            if (!Schema::hasColumn('inventory_transactions', 'expiry_date')) {
                $table->date('expiry_date')->nullable()->after('batch_number');
            }
        });

        if (!Schema::hasTable('volunteer_registrations')) {
            Schema::create('volunteer_registrations', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('opportunity_id')->nullable()->index();
                $table->string('full_name', 150);
                $table->string('national_id', 30)->nullable();
                $table->string('phone', 40);
                $table->string('email', 150)->nullable();
                $table->text('skills')->nullable();
                $table->string('status', 30)->default('pending');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('volunteer_attendance_logs')) {
            Schema::create('volunteer_attendance_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('opportunity_id')->nullable()->index();
                $table->string('volunteer_name', 150);
                $table->string('volunteer_phone', 40)->nullable();
                $table->date('attendance_date');
                $table->decimal('hours_logged', 6, 2)->default(0);
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('recorded_by')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('community_partnerships')) {
            Schema::create('community_partnerships', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('partner_name', 180);
                $table->string('partner_type', 40)->default('nonprofit');
                $table->date('agreement_date')->nullable();
                $table->date('expiry_date')->nullable();
                $table->string('status', 30)->default('active');
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        Schema::table('correspondence_records', function (Blueprint $table) {
            if (!Schema::hasColumn('correspondence_records', 'reminder_date')) {
                $table->date('reminder_date')->nullable()->after('due_date');
            }
            if (!Schema::hasColumn('correspondence_records', 'parent_correspondence_id')) {
                $table->unsignedBigInteger('parent_correspondence_id')->nullable()->after('reminder_date');
            }
        });

        if (!Schema::hasTable('vehicle_fuel_logs')) {
            Schema::create('vehicle_fuel_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('vehicle_id')->index();
                $table->date('fill_date');
                $table->decimal('liters', 8, 2);
                $table->decimal('cost', 10, 2);
                $table->unsignedInteger('odometer_km')->default(0);
                $table->string('station_name', 120)->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicle_fuel_logs');
        Schema::dropIfExists('community_partnerships');
        Schema::dropIfExists('volunteer_attendance_logs');
        Schema::dropIfExists('volunteer_registrations');
        Schema::dropIfExists('notification_reads');
        Schema::dropIfExists('tenant_role_permissions');
    }
};
