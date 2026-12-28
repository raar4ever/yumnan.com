export interface DependentRow {
  full_name: string;
  relationship: string;
  national_id: string;
}

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";

export function normalizeDigits(raw: string): string {
  return raw.replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d))).replace(/\D/g, "");
}

export function isSaudiNationality(nationality?: string | null): boolean {
  const n = (nationality || "").trim();
  if (!n) return true;
  return n.includes("السعود") || n.includes("سعود") || n.toUpperCase() === "SA";
}

export function getNationalIdMeta(nationality?: string | null): {
  isSaudi: boolean;
  label: string;
  hint: string;
  expectedPrefix: "1" | "2";
} {
  const isSaudi = isSaudiNationality(nationality);
  return isSaudi
    ? {
        isSaudi: true,
        label: "رقم الهوية الوطنية",
        hint: "10 أرقام تبدأ بالرقم 1",
        expectedPrefix: "1",
      }
    : {
        isSaudi: false,
        label: "رقم الإقامة",
        hint: "10 أرقام تبدأ بالرقم 2",
        expectedPrefix: "2",
      };
}

export function isValidSaudiIdChecksum(id: string): boolean {
  if (!/^[12]\d{9}$/.test(id)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const d = Number(id[i]);
    if (i % 2 === 0) {
      const dbl = d * 2;
      sum += dbl > 9 ? dbl - 9 : dbl;
    } else {
      sum += d;
    }
  }
  return sum % 10 === 0;
}

export function validateNationalIdByNationality(
  rawId: string,
  nationality?: string | null
): { valid: boolean; normalized: string; error: string | null } {
  const normalized = normalizeDigits(rawId);
  const meta = getNationalIdMeta(nationality);

  if (!normalized) {
    return { valid: false, normalized, error: `يرجى إدخال ${meta.label}.` };
  }
  if (normalized.length !== 10) {
    return {
      valid: false,
      normalized,
      error: `${meta.label} يجب أن يتكون من 10 أرقام بالضبط (الحالي: ${normalized.length}).`,
    };
  }
  if (!normalized.startsWith(meta.expectedPrefix)) {
    return {
      valid: false,
      normalized,
      error: meta.isSaudi
        ? "رقم الهوية الوطنية للمواطن السعودي يجب أن يبدأ بالرقم 1."
        : "رقم الإقامة لغير السعودي يجب أن يبدأ بالرقم 2.",
    };
  }
  if (!isValidSaudiIdChecksum(normalized)) {
    return {
      valid: false,
      normalized,
      error: `${meta.label} غير صحيح (فشل التحقق الرقمي القياسي). يرجى مراجعة الرقم.`,
    };
  }
  return { valid: true, normalized, error: null };
}

/**
 * Expected dependent rows = (spouse if married) + sons + daughters.
 */
export function getExpectedDependentsCount(
  maritalStatus: string,
  sonsCount: number,
  daughtersCount: number
): number {
  const spouse = maritalStatus === "married" ? 1 : 0;
  return spouse + Math.max(0, Number(sonsCount) || 0) + Math.max(0, Number(daughtersCount) || 0);
}

/**
 * Auto-generate & synchronize dependent rows to match marital status, sons, and daughters
 * while preserving names & IDs already entered by the user.
 */
export function syncDependentRows(
  current: DependentRow[],
  maritalStatus: string,
  sonsCount: number,
  daughtersCount: number
): DependentRow[] {
  const wantSpouse = maritalStatus === "married" ? 1 : 0;
  const wantSons = Math.max(0, Math.min(25, Number(sonsCount) || 0));
  const wantDaughters = Math.max(0, Math.min(25, Number(daughtersCount) || 0));

  const existingSpouses = current.filter((d) => d.relationship === "spouse");
  const existingSons = current.filter((d) => d.relationship === "son");
  const existingDaughters = current.filter((d) => d.relationship === "daughter");
  const existingOthers = current.filter(
    (d) => d.relationship !== "spouse" && d.relationship !== "son" && d.relationship !== "daughter"
  );

  const next: DependentRow[] = [];

  for (let i = 0; i < wantSpouse; i++) {
    next.push(existingSpouses[i] || { full_name: "", relationship: "spouse", national_id: "" });
  }
  for (let i = 0; i < wantSons; i++) {
    next.push(existingSons[i] || { full_name: "", relationship: "son", national_id: "" });
  }
  for (let i = 0; i < wantDaughters; i++) {
    next.push(existingDaughters[i] || { full_name: "", relationship: "daughter", national_id: "" });
  }
  for (const extra of existingOthers) {
    next.push(extra);
  }

  return next;
}

export function validateDependentsMatchAll(
  rows: DependentRow[],
  maritalStatus: string,
  sonsCount: number,
  daughtersCount: number
): string[] {
  const errors: string[] = [];
  const expected = getExpectedDependentsCount(maritalStatus, sonsCount, daughtersCount);
  if (rows.length < expected) {
    errors.push(
      `عدد صفوف أفراد الأسرة (${rows.length}) أقل من العدد المدخل (${expected}). يرجى إكمال جميع صفوف الأسرة.`
    );
  }
  rows.forEach((r, idx) => {
    if (!r.full_name.trim()) {
      errors.push(`يرجى إدخال اسم فرد الأسرة رقم ${idx + 1} (الاسم إلزامي لكل فرد).`);
    }
  });
  return errors;
}

export function validateDependentsMatch(
  rows: DependentRow[],
  maritalStatus: string,
  sonsCount: number,
  daughtersCount: number
): string | null {
  const all = validateDependentsMatchAll(rows, maritalStatus, sonsCount, daughtersCount);
  return all.length > 0 ? all[0] : null;
}
