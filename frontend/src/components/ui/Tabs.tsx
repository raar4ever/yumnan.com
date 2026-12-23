"use client";

import React from "react";
import { cn } from "../../lib/cn";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Hidden when 0/undefined */
  count?: number;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string>({ items, value, onChange, className }: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex flex-nowrap sm:flex-wrap overflow-x-auto gap-1 p-1 bg-surface rounded-card border border-line shadow-card max-w-full",
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              "inline-flex items-center gap-2 h-9 px-3 sm:px-4 rounded-control text-xs sm:text-sm font-semibold transition-colors shrink-0 whitespace-nowrap",
              active ? "bg-brand text-brand-fg" : "text-ink-soft hover:bg-surface-muted"
            )}
          >
            {Icon && <Icon className="w-4 h-4" />}
            <span>{item.label}</span>
            {!!item.count && (
              <span className={cn("min-w-5 h-5 px-1.5 rounded-full text-2xs font-bold inline-flex items-center justify-center", active ? "bg-white/20" : "bg-surface-muted text-ink-muted")}>
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
