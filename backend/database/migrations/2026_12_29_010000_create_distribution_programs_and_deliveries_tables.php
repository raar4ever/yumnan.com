<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('distribution_programs')) {
            Schema::create('distribution_programs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('name', 180);
                $table->unsignedBigInteger('inventory_item_id')->nullable()->index();
                $table->unsignedBigInteger('warehouse_id')->nullable()->index();
                $table->unsignedInteger('period_days')->default(30);
                $table->string('period_mode', 30)->default('rolling_from_last'); // rolling_from_last | fixed_cycle
                $table->date('cycle_start_date')->nullable();
                $table->date('cycle_end_date')->nullable();
                $table->unsignedInteger('double_basket_threshold')->default(5);
                $table->unsignedInteger('low_stock_alert_threshold')->default(20);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('distribution_deliveries')) {
            Schema::create('distribution_deliveries', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('program_id')->index();
                $table->unsignedBigInteger('beneficiary_id')->index();
                $table->unsignedBigInteger('warehouse_id')->nullable()->index();
                $table->unsignedBigInteger('inventory_item_id')->nullable();
                $table->unsignedBigInteger('inventory_transaction_id')->nullable();
                $table->unsignedBigInteger('journal_entry_id')->nullable();
                $table->string('pickup_code', 40)->unique();
                $table->unsignedInteger('quantity')->default(1);
                $table->decimal('unit_cost', 12, 2)->default(0);
                $table->decimal('total_cost', 12, 2)->default(0);
                $table->string('recipient_name', 180);
                $table->string('recipient_relation', 80)->default('رب الأسرة');
                $table->string('recipient_national_id_masked', 30)->nullable();
                $table->boolean('is_supervisor_override')->default(false);
                $table->string('override_reason', 400)->nullable();
                $table->unsignedBigInteger('override_by_user_id')->nullable();
                $table->unsignedBigInteger('delivered_by_user_id')->nullable();
                $table->string('delivered_by_name', 150)->nullable();
                $table->timestamp('delivered_at')->index();
                $table->string('period_key', 40)->nullable()->index();
                $table->date('next_eligible_at')->nullable();
                $table->string('status', 20)->default('delivered')->index(); // delivered | reversed
                $table->timestamp('reversed_at')->nullable();
                $table->unsignedBigInteger('reversed_by_user_id')->nullable();
                $table->string('reversed_by_name', 150)->nullable();
                $table->string('reversal_reason', 400)->nullable();
                $table->unsignedBigInteger('reversal_journal_entry_id')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('distribution_blocked_attempts')) {
            Schema::create('distribution_blocked_attempts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('program_id')->nullable()->index();
                $table->unsignedBigInteger('beneficiary_id')->nullable()->index();
                $table->string('attempted_query', 120);
                $table->string('reason', 80); // already_delivered_in_period | non_member_blocked | inactive_family
                $table->unsignedBigInteger('attempted_by_user_id')->nullable();
                $table->string('attempted_by_name', 150)->nullable();
                $table->timestamp('attempted_at')->index();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('inventory_transactions')) {
            Schema::table('inventory_transactions', function (Blueprint $table) {
                if (!Schema::hasColumn('inventory_transactions', 'pickup_code')) {
                    $table->string('pickup_code', 40)->nullable()->after('beneficiary_id');
                }
                if (!Schema::hasColumn('inventory_transactions', 'recipient_name')) {
                    $table->string('recipient_name', 180)->nullable()->after('pickup_code');
                }
            });
        }

        // Seed a default active Distribution Program for each tenant that already has an inventory item
        if (Schema::hasTable('inventory_items')) {
            $tenantIds = DB::table('inventory_items')->distinct()->pluck('tenant_id');
            foreach ($tenantIds as $tid) {
                $exists = DB::table('distribution_programs')->where('tenant_id', $tid)->exists();
                if ($exists) {
                    continue;
                }
                $firstItem = DB::table('inventory_items')->where('tenant_id', $tid)->orderBy('id')->first();
                if ($firstItem) {
                    DB::table('distribution_programs')->insert([
                        'tenant_id' => $tid,
                        'name' => 'برنامج السلال الغذائية الدوري',
                        'inventory_item_id' => $firstItem->id,
                        'warehouse_id' => $firstItem->warehouse_id,
                        'period_days' => 30,
                        'period_mode' => 'rolling_from_last',
                        'double_basket_threshold' => 5,
                        'low_stock_alert_threshold' => 20,
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('distribution_blocked_attempts');
        Schema::dropIfExists('distribution_deliveries');
        Schema::dropIfExists('distribution_programs');
    }
};
