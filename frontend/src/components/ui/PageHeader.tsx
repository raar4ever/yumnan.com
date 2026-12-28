"use client";

import React from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Primary action first. Keep secondary actions (refresh, export) after it. */
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, icon, actions }: PageHeaderProps) {
  const cleanSubtitle = subtitle ? subtitle.replace(/[.。]+$/, "") : undefined;

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-line">
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <div className="w-9 h-9 rounded-control bg-surface-muted border border-line text-ink-soft flex items-center justify-center shrink-0 mt-0.5">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-[clamp(1.125rem,0.95rem+0.55vw,1.5rem)] font-semibold text-ink leading-[1.35] break-words">
            {title}
          </h1>
          {cleanSubtitle && (
            <p className="text-xs sm:text-sm text-ink-muted mt-1 leading-relaxed">{cleanSubtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
