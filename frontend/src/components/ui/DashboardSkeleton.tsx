"use client";

import React from "react";

export function DashboardSkeleton({ cards = 4, rows = 5 }: { cards?: number; rows?: number }) {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-200/70">
        <div className="space-y-2">
          <div className="h-6 w-56 rounded-lg bg-zinc-200/80" />
          <div className="h-3.5 w-80 max-w-[70vw] rounded-md bg-zinc-100" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-24 rounded-xl bg-zinc-200/70" />
        </div>
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-zinc-200/80 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 w-28 rounded bg-zinc-200/70" />
              <div className="w-9 h-9 rounded-xl bg-zinc-100" />
            </div>
            <div className="h-7 w-32 rounded-lg bg-zinc-200/90" />
            <div className="h-3 w-24 rounded bg-zinc-100" />
          </div>
        ))}
      </div>

      {/* Content / Table Skeleton */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 space-y-4">
        <div className="h-4 w-44 rounded bg-zinc-200/80" />
        <div className="space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 py-2 border-b border-zinc-100 last:border-0">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-1/3 rounded bg-zinc-200/80" />
                  <div className="h-2.5 w-1/4 rounded bg-zinc-100" />
                </div>
              </div>
              <div className="h-6 w-20 rounded-full bg-zinc-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
