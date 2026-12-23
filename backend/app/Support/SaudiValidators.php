<?php

namespace App\Support;

class SaudiValidators
{
    /**
     * Validate a Saudi IBAN using strict ISO 13616 format (SA + 22 digits) AND MOD-97-10 checksum.
     */
    public static function isValidSaudiIban(?string $iban): bool
    {
        if (!$iban) {
            return false;
        }
        $clean = strtoupper(preg_replace('/\s+/', '', $iban));
        if (!preg_match('/^SA\d{22}$/', $clean)) {
            return false;
        }

        // Move first 4 characters to the end and convert letters to digits (A=10..Z=35)
        $rearranged = substr($clean, 4) . substr($clean, 0, 4);
        $numeric = '';
        $len = strlen($rearranged);
        for ($i = 0; $i < $len; $i++) {
            $ch = $rearranged[$i];
            if (ctype_alpha($ch)) {
                $numeric .= (string) (ord($ch) - 55);
            } else {
                $numeric .= $ch;
            }
        }

        // Compute numeric mod 97 iteratively (safe without bcmath/gmp)
        $remainder = 0;
        $numLen = strlen($numeric);
        for ($i = 0; $i < $numLen; $i++) {
            $remainder = ($remainder * 10 + (int) $numeric[$i]) % 97;
        }

        return $remainder === 1;
    }

    /**
     * Convert Arabic-Indic (٠-٩) and Persian (۰-۹) digits into Western English digits (0-9).
     */
    public static function toEnglishDigits(?string $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }
        $arabic = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
        $persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
        $english = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
        return str_replace($persian, $english, str_replace($arabic, $english, $value));
    }

    /**
     * Normalize any Saudi phone input into 10 English digits (05XXXXXXXX) when possible.
     */
    public static function normalizeSaudiPhone(?string $value): string
    {
        $digits = preg_replace('/\D+/', '', self::toEnglishDigits($value)) ?? '';
        if (str_starts_with($digits, '00966') && strlen($digits) === 14) {
            return '0' . substr($digits, 5);
        }
        if (str_starts_with($digits, '9660') && strlen($digits) === 13) {
            return substr($digits, 3);
        }
        if (str_starts_with($digits, '966') && strlen($digits) === 12) {
            return '0' . substr($digits, 3);
        }
        if (str_starts_with($digits, '5') && strlen($digits) === 9) {
            return '0' . $digits;
        }
        return $digits;
    }

    /**
     * Strict 10-digit English Saudi mobile check (05XXXXXXXX).
     */
    public static function isValidSaudiMobile10(?string $value): bool
    {
        return (bool) preg_match('/^05\d{8}$/', self::normalizeSaudiPhone($value));
    }
}
