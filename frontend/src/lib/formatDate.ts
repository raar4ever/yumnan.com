/**
 * Single source of truth for ALL dates & timestamps in the Yumnan frontend.
 * Strictly anchored to Asia/Riyadh (+03:00), regardless of the user's or browser's local timezone.
 */

export const RIYADH_TIMEZONE = "Asia/Riyadh";

/**
 * Safely parse any Date, ISO-8601 string, bare YYYY-MM-DD date, or MySQL YYYY-MM-DD HH:MM:SS string
 * into a Date instance anchored to Asia/Riyadh (+03:00).
 */
export function parseRiyadhDate(raw?: string | Date | null): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw;
  }
  const str = String(raw).trim();
  if (!str) return null;

  // Bare date "YYYY-MM-DD" -> anchor at noon Riyadh so no timezone shift ever changes the calendar day
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const d = new Date(`${str}T12:00:00+03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Raw MySQL datetime without explicit timezone offset -> stored in Asia/Riyadh (+03:00)
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(str)) {
    const d = new Date(`${str.replace(" ", "T")}+03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Format any Date or date/datetime string as YYYY-MM-DD in Asia/Riyadh. */
export function toRiyadhIsoDate(input: Date | string | null = new Date()): string {
  const d = parseRiyadhDate(input) ?? new Date();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    calendar: "gregory",
  }).format(d);
}

/** Today's YYYY-MM-DD date in Asia/Riyadh. */
export function todayRiyadhIso(): string {
  return toRiyadhIsoDate(new Date());
}

/** YYYY-MM-DD date offset by `days` from today in Asia/Riyadh. */
export function offsetRiyadhIso(days: number): string {
  return toRiyadhIsoDate(new Date(Date.now() + days * 86400000));
}

/** Current YYYY-MM month in Asia/Riyadh. */
export function nowRiyadhMonth(): string {
  return todayRiyadhIso().slice(0, 7);
}

/** Current 4-digit Gregorian year in Asia/Riyadh. */
export function currentRiyadhYear(): number {
  return Number(todayRiyadhIso().slice(0, 4));
}

/** Current YYYY-MM-DDTHH:mm for <input type="datetime-local"> in Asia/Riyadh. */
export function nowRiyadhDateTimeLocal(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    calendar: "gregory",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
  const hr = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hr}:${get("minute")}`;
}

/** Format as Arabic Umm al-Qura Hijri date in Asia/Riyadh. */
export function formatRiyadhHijri(
  input: Date | string | null = new Date(),
  monthStyle: "short" | "long" = "short"
): string {
  const d = parseRiyadhDate(input) ?? new Date();
  return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: monthStyle,
    day: "numeric",
  }).format(d);
}

/** Format as Arabic Gregorian date in Asia/Riyadh. */
export function formatRiyadhGregorian(
  input: Date | string | null = new Date(),
  monthStyle: "short" | "long" = "short"
): string {
  const d = parseRiyadhDate(input) ?? new Date();
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: monthStyle,
    day: "numeric",
    calendar: "gregory",
  }).format(d);
}

/** Locale-aware date display anchored to Asia/Riyadh. */
export function formatRiyadhDate(raw?: string | Date | null, locale: string = "ar-SA"): string {
  if (!raw) return "—";
  const d = parseRiyadhDate(raw);
  if (!d) return String(raw).slice(0, 10);
  return new Intl.DateTimeFormat(locale, {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    calendar: "gregory",
  }).format(d);
}

/** Locale-aware date & time display anchored to Asia/Riyadh. */
export function formatRiyadhDateTime(raw?: string | Date | null, locale: string = "ar-SA"): string {
  if (!raw) return "—";
  const d = parseRiyadhDate(raw);
  if (!d) return String(raw).slice(0, 16).replace("T", " ");
  return new Intl.DateTimeFormat(locale, {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    calendar: "gregory",
  }).format(d);
}

/** Numeric YYYY/MM/DD Arabic date in Asia/Riyadh. */
export function formatArabicDate(raw?: string | Date | null): string {
  if (!raw) return "—";
  const d = parseRiyadhDate(raw);
  if (!d) return String(raw).slice(0, 10);
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    calendar: "gregory",
  }).format(d);
}

/** Numeric YYYY/MM/DD HH:mm Arabic date & time in Asia/Riyadh. */
export function formatArabicDateTime(raw?: string | Date | null): string {
  if (!raw) return "—";
  const d = parseRiyadhDate(raw);
  if (!d) return String(raw).slice(0, 16).replace("T", " ");
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    calendar: "gregory",
  }).format(d);
}

/** SQL-style YYYY-MM-DD HH:mm:ss in Asia/Riyadh (for Audit Trail & CSV exports). */
export function formatRiyadhSqlDateTime(raw?: string | Date | null): string {
  if (!raw) return "—";
  const d = parseRiyadhDate(raw);
  if (!d) return String(raw);
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: RIYADH_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(d);
}

const AR_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

const EN_MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export function formatArabicMonth(raw?: string | number | null): string {
  if (raw === null || raw === undefined) return "";
  const str = String(raw).trim();
  const ym = str.match(/^(\d{4})-(\d{2})/);
  if (ym) {
    const idx = parseInt(ym[2], 10) - 1;
    if (idx >= 0 && idx < 12) return `${AR_MONTHS[idx]} ${ym[1]}`;
  }
  const enMatch = str.match(/^([A-Za-z]+)(?:\s+(\d{4}))?$/);
  if (enMatch) {
    const idx = EN_MONTH_INDEX[enMatch[1].toLowerCase()];
    if (idx !== undefined) {
      return enMatch[2] ? `${AR_MONTHS[idx]} ${enMatch[2]}` : AR_MONTHS[idx];
    }
  }
  return str;
}
