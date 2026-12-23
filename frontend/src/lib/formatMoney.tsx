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
    <span className={cn("inline-flex items-baseline gap-1 font-mono tabular-nums whitespace-nowrap", className)}>
      <bdi dir="ltr">{formatNumber(value, decimals)}</bdi>
      <span className="text-[11px] font-sans font-medium opacity-80">{isAr ? "ر.س" : "SAR"}</span>
    </span>
  );
}
