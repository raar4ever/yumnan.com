<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('beneficiary_entitlements', function (Blueprint $table) {
            if (!Schema::hasColumn('beneficiary_entitlements', 'identification_method')) {
                $table->string('identification_method', 30)->nullable()->after('delivered_by_name');
            }
        });
    }

    public function down(): void
    {
        Schema::table('beneficiary_entitlements', function (Blueprint $table) {
            if (Schema::hasColumn('beneficiary_entitlements', 'identification_method')) {
                $table->dropColumn('identification_method');
            }
        });
    }
};
