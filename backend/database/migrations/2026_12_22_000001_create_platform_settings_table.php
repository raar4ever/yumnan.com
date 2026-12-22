<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('platform_name', 150)->default('منصة يمنان');
            $table->string('platform_tagline', 255)->default('نظام التشغيل السحابي للقطاع غير الربحي');
            $table->string('logo_url', 500)->default('/yumnan-logo.png');
            $table->string('icon_url', 500)->default('/yumnan-icon.png');
            $table->string('favicon_url', 500)->default('/favicon.ico');
            $table->string('support_email', 150)->nullable();
            $table->string('support_phone', 50)->nullable();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        DB::table('platform_settings')->insert([
            'platform_name' => 'منصة يمنان',
            'platform_tagline' => 'نظام التشغيل السحابي للقطاع غير الربحي',
            'logo_url' => '/yumnan-logo.png',
            'icon_url' => '/yumnan-icon.png',
            'favicon_url' => '/favicon.ico',
            'support_email' => 'support@yumnan.com',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_settings');
    }
};
