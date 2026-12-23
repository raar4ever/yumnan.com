<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('aid_requests')) {
            return;
        }

        $driver = DB::getDriverName();
        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::statement("ALTER TABLE `aid_requests` MODIFY COLUMN `status` VARCHAR(40) NOT NULL DEFAULT 'submitted'");
        }
    }

    public function down(): void
    {
        // Keep VARCHAR(40) safely on rollback to avoid truncating 'disbursed' records
    }
};
