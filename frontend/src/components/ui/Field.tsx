"use client";

import React from "react";
import { cn } from "../../lib/cn";
import { ArabicDatePicker } from "./ArabicDatePicker";

export const controlClass =
  "w-full h-10 px-3 rounded-control border border-line bg-surface text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-surface-muted disabled:text-ink-muted";

interface FieldProps {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Label + control + hint. Always label fields; placeholders vanish on typing. */
export function Field({ label, hint, required, className, children }: FieldProps) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="block text-xs font-semibold text-ink-soft">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

export function Input({ className, type, lang, dir, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  if (type === "date") {
    return <ArabicDatePicker className={className} {...props} />;
  }
  const isDateTime = type === "datetime-local";
  return (
    <input
      type={type}
      lang={lang ?? (isDateTime ? "en-GB" : undefined)}
      dir={dir ?? (isDateTime ? "ltr" : undefined)}
      className={cn(controlClass, isDateTime && "tabular-nums", className)}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(controlClass, "appearance-none bg-no-repeat pe-9 cursor-pointer", className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        backgroundPosition: "var(--select-arrow-pos, left 0.75rem center)",
      }}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlClass, "h-auto py-2.5 resize-none leading-relaxed", className)} {...props} />;
}
