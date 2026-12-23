"use client";

import React from "react";

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/**
 * Convert Arabic-Indic/Persian digits to Western English digits, strip non-digits,
 * and cap at 10 digits (05XXXXXXXX).
 */
export function sanitizeSaudiPhone(raw: string): string {
  let out = "";
  for (const ch of raw) {
    const arIdx = ARABIC_DIGITS.indexOf(ch);
    if (arIdx !== -1) {
      out += String(arIdx);
      continue;
    }
    const faIdx = PERSIAN_DIGITS.indexOf(ch);
    if (faIdx !== -1) {
      out += String(faIdx);
      continue;
    }
    if (ch >= "0" && ch <= "9") {
      out += ch;
    }
  }
  // If user pasted 9665XXXXXXXX or 009665XXXXXXXX, auto-convert to 05XXXXXXXX
  if (out.startsWith("009665") && out.length >= 14) {
    out = "0" + out.slice(5, 14);
  } else if (out.startsWith("9665") && out.length >= 12) {
    out = "0" + out.slice(3, 12);
  }
  return out.slice(0, 10);
}

interface PhoneInputProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

export function PhoneInput({
  value,
  onChange,
  required = false,
  disabled = false,
  className = "",
  placeholder = "05XXXXXXXX",
}: PhoneInputProps) {
  return (
    <input
      type="tel"
      dir="ltr"
      inputMode="numeric"
      maxLength={10}
      pattern="05[0-9]{8}"
      title="أدخل 10 أرقام إنجليزية تبدأ بـ 05 (مثال: 05XXXXXXXX)"
      required={required}
      disabled={disabled}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(sanitizeSaudiPhone(e.target.value))}
      className={
        className ||
        "w-full h-10 px-3 rounded-control border border-line bg-surface font-mono text-sm text-ink text-end focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
      }
    />
  );
}
