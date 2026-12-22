<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            $table->string('gtm_id', 50)->nullable()->default('GTM-NWQ2BK6X')->after('google_analytics_id');
        });

        DB::table('platform_settings')->whereNull('gtm_id')->update([
            'gtm_id' => 'GTM-NWQ2BK6X',
        ]);

        Schema::create('platform_page_views', function (Blueprint $table) {
            $table->id();
            $table->string('path', 255)->index();
            $table->string('page_title', 255)->nullable();
            $table->string('referrer', 500)->nullable();
            $table->string('referrer_host', 150)->nullable()->index();
            $table->string('utm_source', 100)->nullable();
            $table->string('utm_medium', 100)->nullable();
            $table->string('utm_campaign', 100)->nullable();
            $table->string('device_type', 20)->default('desktop')->index();
            $table->string('browser', 50)->nullable();
            $table->string('os', 50)->nullable();
            $table->string('visitor_hash', 64)->index();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_page_views');
        Schema::table('platform_settings', function (Blueprint $table) {
            $table->dropColumn('gtm_id');
        });
    }
};
