<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('beneficiaries')) {
            Schema::table('beneficiaries', function (Blueprint $table) {
                if (!Schema::hasColumn('beneficiaries', 'email')) {
                    $table->string('email', 180)->nullable()->index()->after('phone');
                }
            });
        }

        if (Schema::hasTable('beneficiary_otps')) {
            Schema::table('beneficiary_otps', function (Blueprint $table) {
                if (!Schema::hasColumn('beneficiary_otps', 'email')) {
                    $table->string('email', 180)->nullable()->index()->after('phone');
                }
            });

            // Allow phone to be nullable on beneficiary_otps since OTP delivery is email-only
            try {
                DB::statement("ALTER TABLE `beneficiary_otps` MODIFY COLUMN `phone` VARCHAR(30) NULL");
            } catch (\Throwable) {
                // SQLite fallback: phone column can accept empty string ''
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('beneficiaries') && Schema::hasColumn('beneficiaries', 'email')) {
            Schema::table('beneficiaries', function (Blueprint $table) {
                $table->dropColumn('email');
            });
        }
        if (Schema::hasTable('beneficiary_otps') && Schema::hasColumn('beneficiary_otps', 'email')) {
            Schema::table('beneficiary_otps', function (Blueprint $table) {
                $table->dropColumn('email');
            });
        }
    }
};
