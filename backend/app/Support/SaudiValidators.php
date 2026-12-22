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
}
