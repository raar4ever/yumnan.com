"use client";

import React from "react";

interface EmptyStateProps {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-card border border-dashed border-line-strong bg-surface">
      {Icon && (
        <div className="w-12 h-12 rounded-card bg-brand/10 text-brand flex items-center justify-center mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <p className="text-sm font-bold text-ink">{title}</p>
      {description && <p className="text-xs text-ink-muted mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
