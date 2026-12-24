<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tenants') && !Schema::hasColumn('tenants', 'ngo_name_en')) {
            Schema::table('tenants', function (Blueprint $table) {
                $table->string('ngo_name_en')->nullable()->after('ngo_name');
            });
        }

        if (Schema::hasTable('campaigns')) {
            Schema::table('campaigns', function (Blueprint $table) {
                if (!Schema::hasColumn('campaigns', 'title_en')) {
                    $table->string('title_en')->nullable()->after('title');
                }
                if (!Schema::hasColumn('campaigns', 'description_en')) {
                    $table->text('description_en')->nullable()->after('description');
                }
                if (!Schema::hasColumn('campaigns', 'target_beneficiaries')) {
                    $table->unsignedInteger('target_beneficiaries')->nullable()->after('goal_amount');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('tenants') && Schema::hasColumn('tenants', 'ngo_name_en')) {
            Schema::table('tenants', function (Blueprint $table) {
                $table->dropColumn('ngo_name_en');
            });
        }

        if (Schema::hasTable('campaigns')) {
            Schema::table('campaigns', function (Blueprint $table) {
                $cols = array_filter(
                    ['title_en', 'description_en', 'target_beneficiaries'],
                    fn ($col) => Schema::hasColumn('campaigns', $col)
                );
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
