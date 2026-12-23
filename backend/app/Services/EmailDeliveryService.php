<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

class EmailDeliveryService
{
    public const RESEND_COOLDOWN_SECONDS = 60;

    public static function maskEmail(?string $email): string
    {
        $e = strtolower(trim((string) $email));
        if ($e === '' || !str_contains($e, '@')) {
            return $e;
        }
        [$local, $domain] = explode('@', $e, 2);
        $len = strlen($local);
        if ($len <= 2) {
            return substr($local, 0, 1) . '***@' . $domain;
        }
        return substr($local, 0, 2) . str_repeat('*', max(3, $len - 2)) . '@' . $domain;
    }

    /**
     * Send an email via configured SMTP and record delivery status (sent / failed) in email_delivery_logs.
     *
     * @return array{status: string, log_id: int|null, recipient_email_masked: string, error_message: string|null}
     */
    public static function send(
        ?int $tenantId,
        string $recipientEmail,
        string $subject,
        string $body,
        string $purpose = 'notification'
    ): array {
        $to = strtolower(trim($recipientEmail));
        $masked = self::maskEmail($to);

        if (!app()->environment('testing')) {
            PlatformSetting::applyMailConfig();
        }

        $smtpHost = (string) Config::get('mail.mailers.smtp.host', '');
        $encryption = (string) (Config::get('mail.mailers.smtp.scheme') ?: (Config::get('mail.mailers.smtp.auto_tls') ? 'tls' : 'none'));

        $status = 'sent';
        $errorMessage = null;

        try {
            Mail::raw($body, function ($message) use ($to, $subject) {
                $message->to($to)->subject($subject);
            });
        } catch (\Throwable $e) {
            $status = 'failed';
            $errorMessage = mb_substr($e->getMessage(), 0, 500);
        }

        $logId = null;
        if (Schema::hasTable('email_delivery_logs')) {
            try {
                $logId = DB::table('email_delivery_logs')->insertGetId([
                    'tenant_id' => $tenantId,
                    'recipient_email' => $to,
                    'subject' => mb_substr($subject, 0, 250),
                    'purpose' => mb_substr($purpose, 0, 50),
                    'status' => $status,
                    'error_message' => $errorMessage,
                    'smtp_host' => $smtpHost ?: null,
                    'encryption' => $encryption ?: null,
                    'created_at' => now(),
                ]);
            } catch (\Throwable) {
                // Do not crash if log insert fails
            }
        }

        return [
            'status' => $status,
            'log_id' => $logId ? (int) $logId : null,
            'recipient_email_masked' => $masked,
            'error_message' => $errorMessage,
        ];
    }
}
