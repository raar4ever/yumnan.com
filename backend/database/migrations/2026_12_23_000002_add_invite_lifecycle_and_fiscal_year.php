<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (!Schema::hasColumn('users', 'invite_accepted_at')) {
                    $table->timestamp('invite_accepted_at')->nullable();
                }
            });
        }

        if (Schema::hasTable('tenants')) {
            Schema::table('tenants', function (Blueprint $table) {
                if (!Schema::hasColumn('tenants', 'fiscal_year_start')) {
                    $table->date('fiscal_year_start')->nullable();
                }
                if (!Schema::hasColumn('tenants', 'fiscal_year_end')) {
                    $table->date('fiscal_year_end')->nullable();
                }
            });
        }
    }

    public function down(): void
    {
        // non-destructive
    }
};
