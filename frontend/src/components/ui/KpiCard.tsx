"use client";

import React from "react";

interface KpiCardProps {
  label: string;
  value: string | number;
  unit?: string;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: "navy" | "emerald" | "amber" | "rose" | "sky" | "zinc";
  loading?: boolean;
}

const accentTextMap: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  navy: "text-ink",
  emerald: "text-success",
  amber: "text-warning",
  rose: "text-danger",
  sky: "text-ink",
  zinc: "text-ink",
};

export function KpiCard({
  label,
  value,
  unit,
  subtext,
  icon,
  tone = "navy",
  loading = false,
}: KpiCardProps) {
  // Normalize values that accidentally embed "ر.س" or "SAR" inside the value string
  let displayVal: string | number = value;
  let resolvedUnit = unit;
  if (typeof value === "string" && !unit) {
    const m = value.trim().match(/^([\d,.\-+%]+)\s*(ر\.س|SAR)$/);
    if (m) {
      displayVal = m[1];
      resolvedUnit = m[2];
    }
  }

  // Never render red/amber warning tone on zero values (Items 2 & 18)
  const isZeroVal =
    displayVal === 0 ||
    displayVal === "0" ||
    displayVal === "0.00" ||
    displayVal === "0%";
  const effectiveTone =
    isZeroVal && (tone === "rose" || tone === "amber") ? "navy" : tone;

  return (
    <div className="bg-surface rounded-card border border-line p-5 shadow-card hover:border-line-strong transition-colors">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-ink-muted leading-snug">{label}</p>
        {icon && (
          <span className="text-ink-muted shrink-0" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5 flex-wrap" dir="rtl">
        {loading ? (
          <div className="h-7 w-24 rounded-control bg-surface-muted animate-pulse" aria-busy="true" />
        ) : (
          <span dir="rtl" className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
            <span
              dir="ltr"
              style={{
                unicodeBidi: "isolate",
                fontVariantNumeric: "tabular-nums",
              }}
              className={`text-[clamp(1.25rem,1.08rem+0.55vw,1.625rem)] font-semibold tracking-normal leading-tight ${accentTextMap[effectiveTone]}`}
            >
              {displayVal}
            </span>
            {resolvedUnit && <span className="text-xs font-medium text-ink-muted">{resolvedUnit}</span>}
          </span>
        )}
      </div>
      {subtext && (
        <p className="text-xs text-ink-muted mt-1.5 leading-snug">{subtext}</p>
      )}
    </div>
  );
}
