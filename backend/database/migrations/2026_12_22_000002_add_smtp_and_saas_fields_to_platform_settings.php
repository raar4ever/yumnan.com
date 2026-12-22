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
            // SMTP & Mail Configuration
            $table->string('mail_mailer', 30)->default('smtp')->after('support_phone');
            $table->string('mail_host', 150)->default('yumnan.com')->after('mail_mailer');
            $table->unsignedSmallInteger('mail_port')->default(587)->after('mail_host');
            $table->string('mail_encryption', 20)->default('tls')->after('mail_port');
            $table->string('mail_username', 150)->default('info@yumnan.com')->after('mail_encryption');
            $table->text('mail_password')->nullable()->after('mail_username');
            $table->string('mail_from_address', 150)->default('info@yumnan.com')->after('mail_password');
            $table->string('mail_from_name', 150)->default('منصة يمنان')->after('mail_from_address');

            // SEO & Social Sharing
            $table->string('seo_title', 200)->default('منصة يمنان | نظام التشغيل السحابي المتكامل للجمعيات الأهلية والأوقاف')->after('mail_from_name');
            $table->text('seo_description')->nullable()->after('seo_title');
            $table->text('seo_keywords')->nullable()->after('seo_description');
            $table->string('og_image_url', 500)->default('/og-image.png')->after('seo_keywords');
            $table->string('google_analytics_id', 50)->nullable()->after('og_image_url');

            // SaaS Operations & Subscriptions
            $table->boolean('allow_public_registration')->default(true)->after('google_analytics_id');
            $table->unsignedSmallInteger('default_trial_days')->default(14)->after('allow_public_registration');
            $table->string('payment_gateway', 30)->default('moyasar')->after('default_trial_days');
            $table->string('default_currency', 10)->default('SAR')->after('payment_gateway');
            $table->decimal('vat_percentage', 5, 2)->default(15.00)->after('default_currency');

            // Security & Maintenance
            $table->boolean('maintenance_mode')->default(false)->after('vat_percentage');
            $table->string('maintenance_message', 500)->nullable()->after('maintenance_mode');
            $table->unsignedSmallInteger('session_timeout_minutes')->default(120)->after('maintenance_message');
            $table->boolean('require_email_verification')->default(true)->after('session_timeout_minutes');
        });

        DB::table('platform_settings')->update([
            'support_email' => 'info@yumnan.com',
            'mail_mailer' => 'smtp',
            'mail_host' => 'yumnan.com',
            'mail_port' => 587,
            'mail_encryption' => 'tls',
            'mail_username' => 'info@yumnan.com',
            'mail_from_address' => 'info@yumnan.com',
            'mail_from_name' => 'منصة يمنان',
            'seo_description' => 'أدر جمعيتك الأهلية أو وقفك باحترافية: محاسبة غير ربحية، حوكمة المركز الوطني NCNP، المستفيدون، التبرعات، الأوقاف، الرواتب ومدد، وبوابة تبرع مستقلة في منصة سحابية سعودية واحدة.',
            'seo_keywords' => 'منصة يمنان, نظام إدارة الجمعيات الخيرية, حوكمة المركز الوطني NCNP, إدارة الأوقاف, نظام تبرعات إلكتروني',
        ]);
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            $table->dropColumn([
                'mail_mailer',
                'mail_host',
                'mail_port',
                'mail_encryption',
                'mail_username',
                'mail_password',
                'mail_from_address',
                'mail_from_name',
                'seo_title',
                'seo_description',
                'seo_keywords',
                'og_image_url',
                'google_analytics_id',
                'allow_public_registration',
                'default_trial_days',
                'payment_gateway',
                'default_currency',
                'vat_percentage',
                'maintenance_mode',
                'maintenance_message',
                'session_timeout_minutes',
                'require_email_verification',
            ]);
        });
    }
};
