<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class PlatformSettingsController extends Controller
{
    /**
     * Public endpoint for frontend pages to load dynamic platform branding & SEO from DB.
     */
    public function publicBranding(): JsonResponse
    {
        $setting = PlatformSetting::current();

        return response()->json([
            'success' => true,
            'data' => [
                'platform_name' => $setting->platform_name,
                'platform_tagline' => $setting->platform_tagline,
                'logo_url' => $setting->logo_url,
                'icon_url' => $setting->icon_url,
                'favicon_url' => $setting->favicon_url,
                'support_email' => $setting->support_email,
                'support_phone' => $setting->support_phone,
                'seo_title' => $setting->seo_title,
                'seo_description' => $setting->seo_description,
                'og_image_url' => $setting->og_image_url,
                'gtm_id' => $setting->gtm_id ?: 'GTM-NWQ2BK6X',
                'google_analytics_id' => $setting->google_analytics_id,
                'allow_public_registration' => $setting->allow_public_registration,
                'maintenance_mode' => $setting->maintenance_mode,
                'maintenance_message' => $setting->maintenance_message,
                'updated_at' => $setting->updated_at,
            ],
        ]);
    }

    /**
     * Super Admin view of all SaaS platform settings (Branding, SMTP, SEO, Billing, Security).
     */
    public function show(): JsonResponse
    {
        $setting = PlatformSetting::current();
        $emailLogs = \Illuminate\Support\Facades\Schema::hasTable('email_delivery_logs')
            ? \Illuminate\Support\Facades\DB::table('email_delivery_logs')
                ->orderByDesc('id')
                ->limit(25)
                ->get()
                ->map(function ($row) {
                    $row->created_at = \App\Support\RiyadhTime::toIso($row->created_at);
                    return $row;
                })
            : collect();

        $domain = 'yumnan.com';
        if (!empty($setting->mail_from_address) && str_contains($setting->mail_from_address, '@')) {
            $domain = substr(strrchr($setting->mail_from_address, '@'), 1) ?: 'yumnan.com';
        }
        $spfRecord = null;
        $dkimRecord = null;
        $dmarcRecord = null;
        try {
            $txtRecords = @dns_get_record($domain, DNS_TXT) ?: [];
            foreach ($txtRecords as $rec) {
                if (isset($rec['txt']) && str_starts_with(strtolower($rec['txt']), 'v=spf1')) {
                    $spfRecord = $rec['txt'];
                    break;
                }
            }
            $dkimRecords = @dns_get_record('default._domainkey.' . $domain, DNS_TXT) ?: [];
            foreach ($dkimRecords as $rec) {
                if (isset($rec['txt']) && str_contains($rec['txt'], 'v=DKIM1')) {
                    $dkimRecord = $rec['txt'];
                    break;
                }
            }
            $dmarcRecords = @dns_get_record('_dmarc.' . $domain, DNS_TXT) ?: [];
            foreach ($dmarcRecords as $rec) {
                if (isset($rec['txt']) && str_starts_with(strtolower($rec['txt']), 'v=dmarc1')) {
                    $dmarcRecord = $rec['txt'];
                    break;
                }
            }
        } catch (\Throwable) {
            // ignore DNS errors
        }

        return response()->json([
            'success' => true,
            'data' => $setting,
            'email_delivery_logs' => $emailLogs,
            'mail_auth_status' => [
                'domain' => $domain,
                'spf_valid' => !empty($spfRecord),
                'spf_record' => $spfRecord,
                'dkim_valid' => !empty($dkimRecord),
                'dmarc_valid' => !empty($dmarcRecord),
                'dmarc_record' => $dmarcRecord,
                'encryption' => $setting->mail_encryption ?: 'none',
                'host' => $setting->mail_host ?: config('mail.mailers.smtp.host'),
                'port' => $setting->mail_port ?: config('mail.mailers.smtp.port'),
            ],
        ]);
    }

    /**
     * Update platform settings & upload custom logo / icon / favicon / og_image.
     */
    public function update(Request $request): JsonResponse
    {
        $setting = PlatformSetting::current();

        $validated = $request->validate([
            // Branding
            'platform_name' => 'nullable|string|max:150',
            'platform_tagline' => 'nullable|string|max:255',
            'support_email' => 'nullable|email|max:150',
            'support_phone' => 'nullable|string|max:50',
            'logo' => 'nullable|file|mimes:png,jpg,jpeg,webp,svg|max:4096',
            'icon' => 'nullable|file|mimes:png,jpg,jpeg,webp,svg,ico|max:2048',
            'favicon' => 'nullable|file|mimes:ico,png,svg|max:1024',
            'og_image' => 'nullable|file|mimes:png,jpg,jpeg,webp|max:4096',
            'reset_branding' => 'nullable|boolean',

            // SMTP & Mail
            'mail_mailer' => 'nullable|in:smtp,log',
            'mail_host' => 'nullable|string|max:150',
            'mail_port' => 'nullable|integer|min:1|max:65535',
            'mail_encryption' => 'nullable|in:tls,ssl,none',
            'mail_username' => 'nullable|string|max:150',
            'mail_password' => 'nullable|string|max:255',
            'mail_from_address' => 'nullable|email|max:150',
            'mail_from_name' => 'nullable|string|max:150',

            // SEO & Social
            'seo_title' => 'nullable|string|max:200',
            'seo_description' => 'nullable|string|max:500',
            'seo_keywords' => 'nullable|string|max:1000',
            'google_analytics_id' => 'nullable|string|max:50',
            'gtm_id' => 'nullable|string|max:50',

            // SaaS Operations & Subscriptions
            'allow_public_registration' => 'nullable|boolean',
            'default_trial_days' => 'nullable|integer|min:0|max:365',
            'payment_gateway' => 'nullable|in:moyasar,sandbox',
            'default_currency' => 'nullable|string|max:10',
            'vat_percentage' => 'nullable|numeric|min:0|max:100',

            // Security & Maintenance
            'maintenance_mode' => 'nullable|boolean',
            'maintenance_message' => 'nullable|string|max:500',
            'session_timeout_minutes' => 'nullable|integer|min:15|max:1440',
            'require_email_verification' => 'nullable|boolean',
        ]);

        $uploadDir = public_path('uploads/branding');
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0775, true);
        }

        if ($request->boolean('reset_branding')) {
            $setting->logo_url = '/yumnan-logo.png';
            $setting->icon_url = '/yumnan-icon.png';
            $setting->favicon_url = '/favicon.ico';
            $setting->og_image_url = '/og-image.png';
        }

        $storeFile = function (string $field, string $prefix) use ($request, $uploadDir): ?string {
            if (!$request->hasFile($field)) {
                return null;
            }
            $file = $request->file($field);
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $filename = $prefix . '-' . Str::random(10) . '.' . $ext;
            $file->move($uploadDir, $filename);
            return rtrim($request->getSchemeAndHttpHost(), '/') . '/uploads/branding/' . $filename;
        };

        if ($newLogo = $storeFile('logo', 'logo')) {
            $setting->logo_url = $newLogo;
        }
        if ($newIcon = $storeFile('icon', 'icon')) {
            $setting->icon_url = $newIcon;
        }
        if ($newFavicon = $storeFile('favicon', 'favicon')) {
            $setting->favicon_url = $newFavicon;
        }
        if ($newOg = $storeFile('og_image', 'og-image')) {
            $setting->og_image_url = $newOg;
        }

        $scalarFields = [
            'platform_name',
            'platform_tagline',
            'support_email',
            'support_phone',
            'mail_mailer',
            'mail_host',
            'mail_port',
            'mail_encryption',
            'mail_username',
            'mail_from_address',
            'mail_from_name',
            'seo_title',
            'seo_description',
            'seo_keywords',
            'google_analytics_id',
            'gtm_id',
            'default_trial_days',
            'payment_gateway',
            'default_currency',
            'vat_percentage',
            'maintenance_message',
            'session_timeout_minutes',
        ];

        foreach ($scalarFields as $field) {
            if (array_key_exists($field, $validated)) {
                $setting->{$field} = $validated[$field];
            }
        }

        foreach (['allow_public_registration', 'maintenance_mode', 'require_email_verification'] as $boolField) {
            if ($request->has($boolField)) {
                $setting->{$boolField} = $request->boolean($boolField);
            }
        }

        // Only update encrypted SMTP password if a non-empty value was explicitly provided
        if (!empty($validated['mail_password'])) {
            $setting->mail_password = $validated['mail_password'];
        }

        $setting->updated_by = $request->user()?->id;
        $setting->save();

        PlatformSetting::applyMailConfig();
        AdminAuditLog::record('platform_settings_updated', 'تحديث إعدادات المنصة المركزية (الهوية / SMTP / SEO / الأمان)', 'settings', $setting->id);

        return response()->json([
            'success' => true,
            'message' => 'تم حفظ وتعميم إعدادات المنصة بنجاح',
            'data' => $setting->fresh(),
        ]);
    }

    /**
     * Send a live test email using the saved DB SMTP settings.
     */
    public function sendTestEmail(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'to_email' => 'required|email',
        ]);

        PlatformSetting::applyMailConfig();
        $setting = PlatformSetting::current();

        try {
            $logoUrl = str_starts_with($setting->logo_url, 'http')
                ? $setting->logo_url
                : rtrim((string) env('FRONTEND_URL', 'https://yumnan.com'), '/') . $setting->logo_url;

            Mail::send('emails.password-reset-code', [
                'userName' => $request->user()?->name ?: 'مدير المنصة',
                'code' => '123456',
                'logoUrl' => $logoUrl,
            ], function ($message) use ($validated, $setting) {
                $message->to($validated['to_email'])
                    ->subject('رسالة اختبار إعدادات البريد — ' . ($setting->platform_name ?: 'منصة يمنان'));
            });

            if (\Illuminate\Support\Facades\Schema::hasTable('email_delivery_logs')) {
                \Illuminate\Support\Facades\DB::table('email_delivery_logs')->insert([
                    'tenant_id' => null,
                    'recipient_email' => $validated['to_email'],
                    'subject' => 'رسالة اختبار إعدادات البريد — ' . ($setting->platform_name ?: 'منصة يمنان'),
                    'purpose' => 'smtp_test',
                    'status' => 'sent',
                    'error_message' => null,
                    'smtp_host' => $setting->mail_host ?: config('mail.mailers.smtp.host'),
                    'encryption' => $setting->mail_encryption ?: config('mail.mailers.smtp.encryption'),
                    'created_at' => now(),
                ]);
            }

            AdminAuditLog::record(
                'smtp_test_succeeded',
                'نجح إرسال البريد التجريبي إلى ' . $validated['to_email'] . ' عبر ' . ($setting->mail_host ?: 'SMTP') . ' (' . ($setting->mail_encryption ?: 'none') . ')',
                'settings',
                $setting->id
            );

            return response()->json([
                'success' => true,
                'message' => 'تم إرسال البريد التجريبي بنجاح إلى ' . $validated['to_email'],
            ]);
        } catch (\Throwable $e) {
            if (\Illuminate\Support\Facades\Schema::hasTable('email_delivery_logs')) {
                \Illuminate\Support\Facades\DB::table('email_delivery_logs')->insert([
                    'tenant_id' => null,
                    'recipient_email' => $validated['to_email'],
                    'subject' => 'رسالة اختبار إعدادات البريد — ' . ($setting->platform_name ?: 'منصة يمنان'),
                    'purpose' => 'smtp_test',
                    'status' => 'failed',
                    'error_message' => mb_substr($e->getMessage(), 0, 500),
                    'smtp_host' => $setting->mail_host ?: config('mail.mailers.smtp.host'),
                    'encryption' => $setting->mail_encryption ?: config('mail.mailers.smtp.encryption'),
                    'created_at' => now(),
                ]);
            }

            AdminAuditLog::record(
                'smtp_test_failed',
                'فشل إرسال البريد التجريبي إلى ' . $validated['to_email'] . ': ' . mb_substr($e->getMessage(), 0, 200),
                'settings',
                $setting->id
            );

            return response()->json([
                'success' => false,
                'message' => 'فشل الاتصال بخادم البريد: ' . $e->getMessage(),
            ], 422);
        }
    }
}
