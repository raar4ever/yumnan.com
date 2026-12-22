<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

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
        'updated_by',
    ];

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
                'support_email' => 'support@yumnan.com',
            ]);
        }

        return $setting;
    }
}
