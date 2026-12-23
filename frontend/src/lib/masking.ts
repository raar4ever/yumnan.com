/**
 * Partially masks sensitive personal identifiers in tables and lists
 * so staff can verify identity without exposing full raw PII on screen.
 */
export function maskNationalId(value?: string | null): string {
  const clean = String(value || "").trim();
  if (!clean) return "—";
  if (clean.length <= 4) return "****";
  const hiddenLen = Math.max(4, clean.length - 4);
  return `${clean.slice(0, 2)}${"*".repeat(hiddenLen)}${clean.slice(-2)}`;
}

export function maskPhone(value?: string | null): string {
  const clean = String(value || "").trim();
  if (!clean) return "—";
  if (clean.length <= 6) return "******";
  const hiddenLen = Math.max(3, clean.length - 6);
  return `${clean.slice(0, 3)}${"*".repeat(hiddenLen)}${clean.slice(-3)}`;
}
