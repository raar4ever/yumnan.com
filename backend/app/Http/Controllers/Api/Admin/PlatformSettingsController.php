<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PlatformSettingsController extends Controller
{
    /**
     * Public endpoint for frontend pages to load dynamic platform branding from DB.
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
                'updated_at' => $setting->updated_at,
            ],
        ]);
    }

    /**
     * Super Admin view of platform settings.
     */
    public function show(): JsonResponse
    {
        $setting = PlatformSetting::current();

        return response()->json([
            'success' => true,
            'data' => $setting,
        ]);
    }

    /**
     * Update platform settings & upload custom logo / icon / favicon.
     */
    public function update(Request $request): JsonResponse
    {
        $setting = PlatformSetting::current();

        $validated = $request->validate([
            'platform_name' => 'nullable|string|max:150',
            'platform_tagline' => 'nullable|string|max:255',
            'support_email' => 'nullable|email|max:150',
            'support_phone' => 'nullable|string|max:50',
            'logo' => 'nullable|file|mimes:png,jpg,jpeg,webp,svg|max:4096',
            'icon' => 'nullable|file|mimes:png,jpg,jpeg,webp,svg,ico|max:2048',
            'favicon' => 'nullable|file|mimes:ico,png,svg|max:1024',
            'reset_branding' => 'nullable|boolean',
        ]);

        $uploadDir = public_path('uploads/branding');
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0775, true);
        }

        if ($request->boolean('reset_branding')) {
            $setting->logo_url = '/yumnan-logo.png';
            $setting->icon_url = '/yumnan-icon.png';
            $setting->favicon_url = '/favicon.ico';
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

        if (isset($validated['platform_name'])) {
            $setting->platform_name = $validated['platform_name'];
        }
        if (isset($validated['platform_tagline'])) {
            $setting->platform_tagline = $validated['platform_tagline'];
        }
        if (array_key_exists('support_email', $validated)) {
            $setting->support_email = $validated['support_email'];
        }
        if (array_key_exists('support_phone', $validated)) {
            $setting->support_phone = $validated['support_phone'];
        }

        $setting->updated_by = $request->user()?->id;
        $setting->save();

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث إعدادات وهوية المنصة بنجاح',
            'data' => $setting,
        ]);
    }
}
