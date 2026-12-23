<?php

namespace App\Services;

use App\Models\Tenant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;

class WhatsAppService
{
    public const DEFAULT_SENDER_NUMBER = '966510018156';
    public const RESEND_COOLDOWN_SECONDS = 60;

    /**
     * Normalize any Saudi/international phone into digits-only E.164 (e.g. 0551112233 -> 966551112233).
     */
    public static function normalizeE164(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', \App\Support\SaudiValidators::toEnglishDigits($phone)) ?? '';
        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        }
        if (str_starts_with($digits, '05') && strlen($digits) === 10) {
            return '966' . substr($digits, 1);
        }
        if (str_starts_with($digits, '5') && strlen($digits) === 9) {
            return '966' . $digits;
        }
        return $digits;
    }

    /**
     * Send a WhatsApp message (OTP or beneficiary notification) and log real delivery status in whatsapp_delivery_logs.
     * Never fakes "sent" when provider credentials are missing or API fails.
     *
     * @return array{log_id: ?int, status: string, sender_number: string, provider_message_id: ?string, error_message: ?string}
     */
    public static function send(
        Tenant $tenant,
        string $recipientPhone,
        string $messageBody,
        string $purpose = 'notification',
        ?int $beneficiaryId = null,
        ?string $safeSummary = null,
        ?int $existingLogId = null
    ): array {
        $senderNumber = self::normalizeE164(
            (string) ($tenant->whatsapp_sender_number ?: $tenant->contact_whatsapp ?: env('WHATSAPP_SENDER_NUMBER', self::DEFAULT_SENDER_NUMBER))
        );
        $toE164 = self::normalizeE164($recipientPhone);
        $summary = $safeSummary ?: mb_substr($messageBody, 0, 240);

        $provider = (string) ($tenant->whatsapp_provider ?: env('WHATSAPP_PROVIDER', 'meta_cloud'));
        $phoneNumberId = trim((string) ($tenant->whatsapp_phone_number_id ?: env('WHATSAPP_PHONE_NUMBER_ID', '')));
        $accessToken = trim((string) ($tenant->whatsapp_access_token ?: env('WHATSAPP_ACCESS_TOKEN', '')));
        $customUrl = trim((string) ($tenant->whatsapp_api_url ?: env('WHATSAPP_API_URL', '')));
        $isEnabled = (bool) ($tenant->whatsapp_enabled || ($phoneNumberId !== '' && $accessToken !== '') || $customUrl !== '');

        $status = 'failed';
        $providerMessageId = null;
        $errorMessage = null;
        $sentAt = null;

        if (strlen($toE164) < 10) {
            $errorMessage = 'رقم جوال المستلم غير صالح لإرسال رسالة واتساب.';
        } elseif (!$isEnabled) {
            $errorMessage = 'إرسال واتساب غير مفعّل في إعدادات الجمعية بعد. يرجى تفعيله وإدخال بيانات الربط (Phone Number ID وAccess Token أو رابط البوابة).';
        } elseif ($provider === 'custom_webhook' && $customUrl !== '') {
            try {
                $req = Http::timeout(10)->acceptJson();
                if ($accessToken !== '') {
                    $req = $req->withToken($accessToken);
                }
                $resp = $req->post($customUrl, [
                    'from' => $senderNumber,
                    'to' => $toE164,
                    'message' => $messageBody,
                    'purpose' => $purpose,
                ]);
                if ($resp->successful()) {
                    $status = 'sent';
                    $sentAt = now();
                    $providerMessageId = (string) ($resp->json('message_id') ?? $resp->json('id') ?? '');
                    if ($providerMessageId === '') {
                        $providerMessageId = null;
                    }
                } else {
                    $errorMessage = 'فشل الإرسال عبر بوابة واتساب (HTTP ' . $resp->status() . '): ' . mb_substr((string) $resp->body(), 0, 200);
                }
            } catch (\Throwable $e) {
                $errorMessage = 'تعذّر الاتصال ببوابة واتساب: ' . $e->getMessage();
            }
        } elseif ($phoneNumberId !== '' && $accessToken !== '') {
            try {
                $url = "https://graph.facebook.com/v21.0/{$phoneNumberId}/messages";
                $resp = Http::timeout(10)
                    ->withToken($accessToken)
                    ->acceptJson()
                    ->post($url, [
                        'messaging_product' => 'whatsapp',
                        'recipient_type' => 'individual',
                        'to' => $toE164,
                        'type' => 'text',
                        'text' => [
                            'preview_url' => false,
                            'body' => $messageBody,
                        ],
                    ]);

                if ($resp->successful()) {
                    $status = 'sent';
                    $sentAt = now();
                    $providerMessageId = $resp->json('messages.0.id');
                } else {
                    $apiErr = $resp->json('error.message') ?: mb_substr((string) $resp->body(), 0, 200);
                    $errorMessage = "فشل الإرسال عبر WhatsApp Cloud API (HTTP {$resp->status()}): {$apiErr}";
                }
            } catch (\Throwable $e) {
                $errorMessage = 'تعذّر الاتصال بخادم WhatsApp Cloud API: ' . $e->getMessage();
            }
        } else {
            $errorMessage = 'بيانات ربط WhatsApp Cloud API غير مكتملة (يرجى إدخال Phone Number ID وAccess Token في إعدادات الجمعية).';
        }

        $logId = $existingLogId;
        if (Schema::hasTable('whatsapp_delivery_logs')) {
            if ($existingLogId) {
                DB::table('whatsapp_delivery_logs')
                    ->where('id', $existingLogId)
                    ->where('tenant_id', $tenant->id)
                    ->update([
                        'sender_number' => $senderNumber,
                        'status' => $status,
                        'provider_message_id' => $providerMessageId,
                        'error_message' => $errorMessage,
                        'attempt_count' => DB::raw('attempt_count + 1'),
                        'sent_at' => $sentAt,
                        'updated_at' => now(),
                    ]);
            } else {
                $logId = DB::table('whatsapp_delivery_logs')->insertGetId([
                    'tenant_id' => $tenant->id,
                    'beneficiary_id' => $beneficiaryId,
                    'sender_number' => $senderNumber,
                    'recipient_phone' => $toE164,
                    'purpose' => $purpose,
                    'message_summary' => $summary,
                    'status' => $status,
                    'provider_message_id' => $providerMessageId,
                    'error_message' => $errorMessage,
                    'attempt_count' => 1,
                    'sent_at' => $sentAt,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        return [
            'log_id' => $logId ? (int) $logId : null,
            'status' => $status,
            'sender_number' => $senderNumber,
            'provider_message_id' => $providerMessageId,
            'error_message' => $errorMessage,
        ];
    }

    /**
     * Send a 6-digit OTP via WhatsApp without storing the raw OTP code in delivery logs.
     */
    public static function sendOtp(Tenant $tenant, string $recipientPhone, string $code, string $purpose): array
    {
        $purposeLabel = match ($purpose) {
            'register' => 'تسجيل مستفيد جديد',
            'track' => 'متابعة حالة الملف',
            default => 'تسجيل الدخول',
        };
        $body = "رمز التحقق الخاص بك في {$tenant->ngo_name} ({$purposeLabel}): {$code}\nصالح لمدة 10 دقائق. لا تشارك الرمز مع أي شخص.";
        $safeSummary = "إرسال رمز تحقق ({$purposeLabel}) عبر واتساب";

        return self::send($tenant, $recipientPhone, $body, 'otp', null, $safeSummary);
    }
}
