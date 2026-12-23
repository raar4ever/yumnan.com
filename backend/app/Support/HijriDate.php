<?php

namespace App\Support;

use Carbon\CarbonInterface;

class HijriDate
{
    private const MONTHS = [
        1 => 'محرم',
        2 => 'صفر',
        3 => 'ربيع الأول',
        4 => 'ربيع الآخر',
        5 => 'جمادى الأولى',
        6 => 'جمادى الآخرة',
        7 => 'رجب',
        8 => 'شعبان',
        9 => 'رمضان',
        10 => 'شوال',
        11 => 'ذو القعدة',
        12 => 'ذو الحجة',
    ];

    /**
     * Format a Gregorian date to Arabic Hijri date (works with or without PHP ext-intl).
     */
    public static function format(CarbonInterface $date): string
    {
        if (class_exists(\IntlDateFormatter::class)) {
            $fmt = new \IntlDateFormatter(
                'ar_SA@calendar=islamic-umalqura',
                \IntlDateFormatter::LONG,
                \IntlDateFormatter::NONE,
                'Asia/Riyadh',
                \IntlDateFormatter::TRADITIONAL
            );
            $formatted = $fmt->format($date);
            if (is_string($formatted) && $formatted !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $formatted)) {
                return $formatted;
            }
        }

        // Pure PHP Gregorian -> Islamic Hijri conversion (Kuwaiti algorithm, zero external extensions)
        $riyadh = $date->copy()->timezone('Asia/Riyadh');
        $y = (int) $riyadh->year;
        $m = (int) $riyadh->month;
        $d = (int) $riyadh->day;

        $jd = intdiv((1461 * ($y + 4800 + intdiv($m - 14, 12))), 4)
            + intdiv((367 * ($m - 2 - 12 * intdiv($m - 14, 12))), 12)
            - intdiv((3 * intdiv(($y + 4900 + intdiv($m - 14, 12)), 100)), 4)
            + $d - 32075;

        $l = $jd - 1948440 + 10632;
        $n = intdiv($l - 1, 10631);
        $l = $l - 10631 * $n + 354;
        $j = (intdiv(10985 - $l, 5316)) * (intdiv(50 * $l, 17719))
            + (intdiv($l, 5670)) * (intdiv(43 * $l, 15238));
        $l = $l - (intdiv(30 - $j, 15)) * (intdiv(17719 * $j, 50))
            - (intdiv($j, 16)) * (intdiv(15238 * $j, 43)) + 29;
        $hMonth = intdiv(24 * $l, 709);
        $hDay = $l - intdiv(709 * $hMonth, 24);
        $hYear = 30 * $n + $j - 30;

        $monthName = self::MONTHS[$hMonth] ?? (string) $hMonth;

        return "{$hDay} {$monthName} {$hYear} هـ";
    }
}
