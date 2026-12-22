<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class PaymentGatewayService
{
    /**
     * Process or initiate a donation payment through the configured gateway.
     * Supports 'moyasar' (live/test API) and 'sandbox' (local deterministic simulation).
     */
    public function processDonationPayment(array $payload): array
    {
        $driver = config('services.payment.driver', env('PAYMENT_GATEWAY_DRIVER', 'sandbox'));
        $secretKey = config('services.payment.moyasar_secret', env('MOYASAR_SECRET_KEY'));

        // If Moyasar is configured with a real key and a payment token/id is provided, verify via API
        if ($driver === 'moyasar' && !empty($secretKey) && !empty($payload['payment_id'])) {
            $response = Http::withBasicAuth($secretKey, '')
                ->timeout(10)
                ->get("https://api.moyasar.com/v1/payments/{$payload['payment_id']}");

            if ($response->successful()) {
                $payment = $response->json();
                $paidAmountSar = ($payment['amount'] ?? 0) / 100;
                $isPaid = ($payment['status'] ?? '') === 'paid' && abs($paidAmountSar - (float) $payload['amount']) < 0.01;

                return [
                    'verified' => $isPaid,
                    'status' => $isPaid ? 'paid' : ($payment['status'] ?? 'failed'),
                    'provider' => 'moyasar',
                    'transaction_reference' => $payment['id'] ?? $payload['payment_id'],
                    'message' => $isPaid ? 'Payment verified via Moyasar.' : 'Payment not completed or amount mismatch.',
                ];
            }

            return [
                'verified' => false,
                'status' => 'verification_failed',
                'provider' => 'moyasar',
                'transaction_reference' => $payload['payment_id'],
                'message' => 'Unable to verify payment with gateway.',
            ];
        }

        // Sandbox mode for local development / staging / pilot verification
        $txRef = 'PAY-' . strtoupper(Str::random(10));

        return [
            'verified' => true,
            'status' => 'paid',
            'provider' => 'sandbox',
            'transaction_reference' => $txRef,
            'message' => 'Sandbox payment authorized.',
        ];
    }

    /**
     * Verify HMAC signature for incoming payment provider webhooks.
     */
    public function verifyWebhookSignature(?string $signature, string $rawBody): bool
    {
        $secret = env('PAYMENT_WEBHOOK_SECRET');
        if (empty($secret)) {
            return app()->environment(['local', 'testing']);
        }
        if (empty($signature)) {
            return false;
        }
        $expected = hash_hmac('sha256', $rawBody, $secret);
        return hash_equals($expected, $signature);
    }
}
