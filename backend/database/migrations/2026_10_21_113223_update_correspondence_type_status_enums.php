<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::statement("ALTER TABLE correspondence_records MODIFY COLUMN type VARCHAR(50) NOT NULL DEFAULT 'incoming'");
        DB::statement("ALTER TABLE correspondence_records MODIFY COLUMN status VARCHAR(50) NOT NULL DEFAULT 'registered'");
        DB::statement("ALTER TABLE correspondence_records MODIFY COLUMN security_level VARCHAR(50) NOT NULL DEFAULT 'normal'");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Keep as VARCHAR for safety
    }
};

