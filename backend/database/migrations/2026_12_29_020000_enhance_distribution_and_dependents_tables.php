<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Convert beneficiary_dependents.relationship from restrictive ENUM to VARCHAR(40)
        //    and add optional per-member ID document columns (Items 4, 5, 6)
        if (Schema::hasTable('beneficiary_dependents')) {
            if (DB::getDriverName() === 'mysql') {
                DB::statement("ALTER TABLE beneficiary_dependents MODIFY COLUMN relationship VARCHAR(40) NOT NULL DEFAULT 'other'");
            }
            Schema::table('beneficiary_dependents', function (Blueprint $table) {
                if (!Schema::hasColumn('beneficiary_dependents', 'id_document_url')) {
                    $table->string('id_document_url', 500)->nullable()->after('national_id');
                }
                if (!Schema::hasColumn('beneficiary_dependents', 'id_document_name')) {
                    $table->string('id_document_name', 255)->nullable()->after('id_document_url');
                }
            });
        }

        // 2. Add is_default to distribution_programs so tenants can explicitly choose the active delivery program (Item 2)
        if (Schema::hasTable('distribution_programs')) {
            Schema::table('distribution_programs', function (Blueprint $table) {
                if (!Schema::hasColumn('distribution_programs', 'is_default')) {
                    $table->boolean('is_default')->default(false)->after('is_active');
                }
            });

            // Mark the first active program per tenant as default if none is marked yet
            $tenantIds = DB::table('distribution_programs')->distinct()->pluck('tenant_id');
            foreach ($tenantIds as $tid) {
                $hasDefault = DB::table('distribution_programs')
                    ->where('tenant_id', $tid)
                    ->where('is_default', true)
                    ->exists();
                if (!$hasDefault) {
                    $firstId = DB::table('distribution_programs')
                        ->where('tenant_id', $tid)
                        ->where('is_active', true)
                        ->orderBy('id')
                        ->value('id');
                    if ($firstId) {
                        DB::table('distribution_programs')->where('id', $firstId)->update(['is_default' => true]);
                    }
                }
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('beneficiary_dependents')) {
            Schema::table('beneficiary_dependents', function (Blueprint $table) {
                if (Schema::hasColumn('beneficiary_dependents', 'id_document_name')) {
                    $table->dropColumn('id_document_name');
                }
                if (Schema::hasColumn('beneficiary_dependents', 'id_document_url')) {
                    $table->dropColumn('id_document_url');
                }
            });
        }
        if (Schema::hasTable('distribution_programs')) {
            Schema::table('distribution_programs', function (Blueprint $table) {
                if (Schema::hasColumn('distribution_programs', 'is_default')) {
                    $table->dropColumn('is_default');
                }
            });
        }
    }
};
