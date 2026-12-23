export function toRiyadhIsoDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    calendar: "gregory",
  }).format(date);
}

export function todayRiyadhIso(): string {
  return toRiyadhIsoDate(new Date());
}

export function offsetRiyadhIso(days: number): string {
  return toRiyadhIsoDate(new Date(Date.now() + days * 86400000));
}

export function nowRiyadhMonth(): string {
  return todayRiyadhIso().slice(0, 7);
}

export function nowRiyadhDateTimeLocal(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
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

export function formatRiyadhHijri(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatRiyadhGregorian(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "short",
    day: "numeric",
    calendar: "gregory",
  }).format(date);
}

export function formatArabicDate(raw?: string | null): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    calendar: "gregory",
  }).format(d);
}

export function formatArabicDateTime(raw?: string | null): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 16).replace("T", " ");
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    calendar: "gregory",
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
