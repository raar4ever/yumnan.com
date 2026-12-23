<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * Single source of truth for Riyadh (Asia/Riyadh, +03:00) dates & timestamps across the backend.
 */
final class RiyadhTime
{
    public const TIMEZONE = 'Asia/Riyadh';

    public static function now(): Carbon
    {
        return Carbon::now(self::TIMEZONE);
    }

    public static function todayIso(): string
    {
        return self::now()->toDateString();
    }

    /**
     * Normalize any Carbon, DateTime, or raw MySQL timestamp string into ISO-8601 with +03:00 offset.
     */
    public static function toIso(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if ($value instanceof \DateTimeInterface) {
            return Carbon::instance($value)->setTimezone(self::TIMEZONE)->toIso8601String();
        }
        $str = trim((string) $value);
        if ($str === '') {
            return null;
        }
        // Raw MySQL datetime without explicit timezone offset is stored in Asia/Riyadh (+03:00)
        if (preg_match('/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/', $str)) {
            return Carbon::parse($str, self::TIMEZONE)->toIso8601String();
        }
        return Carbon::parse($str)->setTimezone(self::TIMEZONE)->toIso8601String();
    }
}
