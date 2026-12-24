"use client";

import React from "react";
import { cn } from "./cn";

/**
 * Single source of truth for numeric & SAR currency formatting across Yumnan.
 * Always keeps numbers LTR with tabular-nums, no line-wrapping, and consistent "ر.س" placement.
 */
export function formatNumber(value: number | string | null | undefined, decimals = 0): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSarText(
  value: number | string | null | undefined,
  options?: { decimals?: number; isAr?: boolean }
): string {
  const decimals = options?.decimals ?? 0;
  const isAr = options?.isAr ?? true;
  return `${formatNumber(value, decimals)} ${isAr ? "ر.س" : "SAR"}`;
}

export function SarAmount({
  value,
  decimals = 0,
  isAr = true,
  className,
}: {
  value: number | string | null | undefined;
  decimals?: number;
  isAr?: boolean;
  className?: string;
}) {
  return (
    <span
      dir={isAr ? "rtl" : "ltr"}
      className={cn("inline-flex items-baseline justify-end gap-1 whitespace-nowrap", className)}
    >
      <span
        dir="ltr"
        style={{
          unicodeBidi: "isolate",
          fontVariantNumeric: "tabular-nums",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        }}
        className="tracking-normal"
      >
        {formatNumber(value, decimals)}
      </span>
      <span className="text-[11px] font-sans font-medium text-ink-muted">{isAr ? "ر.س" : "SAR"}</span>
    </span>
  );
}
