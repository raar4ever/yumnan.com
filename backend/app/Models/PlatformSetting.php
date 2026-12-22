<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

class PlatformSetting extends Model
{
    protected $fillable = [
        'platform_name',
        'platform_tagline',
        'logo_url',
        'icon_url',
        'favicon_url',
        'support_email',
        'support_phone',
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
        'gtm_id',
        'allow_public_registration',
        'default_trial_days',
        'payment_gateway',
        'default_currency',
        'vat_percentage',
        'maintenance_mode',
        'maintenance_message',
        'session_timeout_minutes',
        'require_email_verification',
        'updated_by',
    ];

    protected $hidden = [
        'mail_password',
    ];

    protected $appends = [
        'has_mail_password',
    ];

    protected $casts = [
        'mail_password' => 'encrypted',
        'mail_port' => 'integer',
        'allow_public_registration' => 'boolean',
        'default_trial_days' => 'integer',
        'vat_percentage' => 'float',
        'maintenance_mode' => 'boolean',
        'session_timeout_minutes' => 'integer',
        'require_email_verification' => 'boolean',
    ];

    public function getHasMailPasswordAttribute(): bool
    {
        return !empty($this->attributes['mail_password']);
    }

    public static function current(): self
    {
        $setting = self::query()->first();

        if (!$setting) {
            $setting = self::create([
                'platform_name' => 'منصة يمنان',
                'platform_tagline' => 'نظام التشغيل السحابي للقطاع غير الربحي',
                'logo_url' => '/yumnan-logo.png',
                'icon_url' => '/yumnan-icon.png',
                'favicon_url' => '/favicon.ico',
                'support_email' => 'info@yumnan.com',
                'mail_mailer' => 'smtp',
                'mail_host' => 'yumnan.com',
                'mail_port' => 587,
                'mail_encryption' => 'tls',
                'mail_username' => 'info@yumnan.com',
                'mail_from_address' => 'info@yumnan.com',
                'mail_from_name' => 'منصة يمنان',
            ]);
        }

        return $setting;
    }

    /**
     * Dynamically apply DB-stored SMTP configuration to Laravel Mail at runtime.
     */
    public static function applyMailConfig(): void
    {
        try {
            if (!Schema::hasTable('platform_settings')) {
                return;
            }
            $setting = self::query()->first();
            if (!$setting || empty($setting->mail_host)) {
                return;
            }

            $scheme = match ($setting->mail_encryption) {
                'ssl', 'smtps' => 'smtps',
                default => null,
            };

            $isLocalRelay = in_array($setting->mail_host, ['127.0.0.1', 'localhost'], true);
            $hasDbPassword = !empty($setting->attributes['mail_password']);

            Config::set('mail.default', $setting->mail_mailer ?: 'smtp');
            Config::set('mail.mailers.smtp.host', $setting->mail_host);
            Config::set('mail.mailers.smtp.port', (int) ($setting->mail_port ?: 587));
            Config::set('mail.mailers.smtp.scheme', $scheme);
            Config::set('mail.mailers.smtp.auto_tls', $setting->mail_encryption !== 'none' && !$isLocalRelay);

            if ($isLocalRelay && !$hasDbPassword) {
                Config::set('mail.mailers.smtp.username', null);
                Config::set('mail.mailers.smtp.password', null);
            } else {
                Config::set('mail.mailers.smtp.username', $setting->mail_username);
                if ($hasDbPassword) {
                    Config::set('mail.mailers.smtp.password', $setting->mail_password);
                }
            }

            Config::set('mail.from.address', $setting->mail_from_address ?: 'info@yumnan.com');
            Config::set('mail.from.name', $setting->mail_from_name ?: ($setting->platform_name ?: 'منصة يمنان'));

            Mail::purge('smtp');
        } catch (\Throwable) {
            // Silently ignore during early boot or migrations
        }
    }
}
