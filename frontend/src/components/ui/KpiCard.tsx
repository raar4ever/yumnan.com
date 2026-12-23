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
      <div className="mt-2.5 flex items-baseline gap-1.5 flex-wrap">
        {loading ? (
          <div className="h-7 w-24 rounded-control bg-surface-muted animate-pulse" aria-busy="true" />
        ) : (
          <>
            <bdi dir="ltr" className={`text-2xl font-semibold tabular-nums leading-tight ${accentTextMap[tone]}`}>
              {value}
            </bdi>
            {unit && <span className="text-xs font-medium text-ink-muted">{unit}</span>}
          </>
        )}
      </div>
      {subtext && (
        <p className="text-xs text-ink-muted mt-1.5 leading-snug">{subtext}</p>
      )}
    </div>
  );
}
