"use client";

import React from "react";

interface KpiCardProps {
  label: string;
  value: string | number;
  unit?: string;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: "navy" | "emerald" | "amber" | "rose" | "sky" | "zinc";
}

const toneMap: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  navy: "bg-[#1A365D]/10 text-[#1A365D]",
  emerald: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  rose: "bg-rose-50 text-rose-700",
  sky: "bg-sky-50 text-sky-700",
  zinc: "bg-zinc-100 text-zinc-700",
};

export function KpiCard({
  label,
  value,
  unit,
  subtext,
  icon,
  tone = "navy",
}: KpiCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-2xs hover:border-zinc-300 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-zinc-500 truncate">{label}</p>
          <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl font-bold text-zinc-900 tabular-nums">
              {value}
            </span>
            {unit && <span className="text-xs font-medium text-zinc-500">{unit}</span>}
          </div>
          {subtext && (
            <p className="text-[11px] font-medium text-zinc-500 mt-1.5">{subtext}</p>
          )}
        </div>
        {icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneMap[tone]}`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
