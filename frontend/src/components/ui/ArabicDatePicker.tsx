"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "../../lib/cn";

const MONTHS_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

const DAYS_AR = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

function parseIso(val?: string | number | readonly string[]): { y: number; m: number; d: number } | null {
  if (typeof val !== "string") return null;
  const match = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  if (y < 1900 || y > 2150 || m < 0 || m > 11 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function toIso(y: number, m: number, d: number): string {
  const mm = String(m + 1).padStart(2, "0");
  const dd = String(d).padStart(2, "0");
  return `${y}-${mm}-${dd}`;
}

function formatDisplay(iso?: string | number | readonly string[]): string {
  const p = parseIso(iso);
  if (!p) return "";
  return `${String(p.d).padStart(2, "0")}/${String(p.m + 1).padStart(2, "0")}/${p.y}`;
}

function todayRiyadhParts(): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = Number(parts.find((p) => p.type === "year")?.value || new Date().getFullYear());
  const m = Number(parts.find((p) => p.type === "month")?.value || 1) - 1;
  const d = Number(parts.find((p) => p.type === "day")?.value || 1);
  return { y, m, d };
}

export interface ArabicDatePickerProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {}

export function ArabicDatePicker({
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  name,
  id,
  className,
  min,
  max,
  placeholder,
}: ArabicDatePickerProps) {
  const controlled = value !== undefined;
  const [internalVal, setInternalVal] = useState<string>(typeof defaultValue === "string" ? defaultValue : "");
  const currentVal = controlled ? String(value ?? "") : internalVal;

  const parsed = useMemo(() => parseIso(currentVal), [currentVal]);
  const today = useMemo(() => todayRiyadhParts(), []);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed?.y ?? today.y);
  const [viewMonth, setViewMonth] = useState(parsed?.m ?? today.m);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (parsed) {
      setViewYear(parsed.y);
      setViewMonth(parsed.m);
    }
  }, [parsed?.y, parsed?.m]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const emitChange = (nextIso: string) => {
    if (!controlled) setInternalVal(nextIso);
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextIso, name: name || "" },
        currentTarget: { value: nextIso, name: name || "" },
      } as React.ChangeEvent<HTMLInputElement>;
      onChange(syntheticEvent);
    }
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDow = new Date(viewYear, viewMonth, 1).getDay();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isDisabledDay = (day: number): boolean => {
    const iso = toIso(viewYear, viewMonth, day);
    if (typeof min === "string" && min && iso < min) return true;
    if (typeof max === "string" && max && iso > max) return true;
    return false;
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Hidden input keeps native form submission & Arabic validation working */}
      <input
        type="text"
        name={name}
        value={currentVal}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={cn(
          "w-full h-10 px-3 rounded-control border border-line bg-surface text-sm text-ink flex items-center justify-between gap-2 transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-surface-muted disabled:text-ink-muted cursor-pointer",
          className
        )}
      >
        <span className={cn("tabular-nums ltr-isolate", !currentVal && "text-ink-muted")}>
          {currentVal ? formatDisplay(currentVal) : placeholder || "يوم/شهر/سنة"}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {currentVal && !disabled && !required && (
            <span
              role="button"
              tabIndex={0}
              aria-label="مسح التاريخ"
              onClick={(e) => {
                e.stopPropagation();
                emitChange("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  emitChange("");
                }
              }}
              className="p-0.5 rounded hover:bg-surface-muted text-ink-muted"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <CalendarIcon className="w-4 h-4 text-ink-muted" />
        </span>
      </button>

      {open && (
        <div
          dir="rtl"
          className="absolute z-50 mt-1.5 w-72 rounded-card border border-line bg-surface shadow-[var(--shadow-pop)] p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="الشهر السابق"
              className="w-8 h-8 inline-flex items-center justify-center rounded-control hover:bg-surface-muted text-ink cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="الشهر"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="h-8 px-2 rounded-control border border-line bg-surface-muted text-xs font-semibold text-ink cursor-pointer"
              >
                {MONTHS_AR.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                aria-label="السنة"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="h-8 px-2 rounded-control border border-line bg-surface-muted text-xs font-semibold text-ink tabular-nums cursor-pointer"
              >
                {Array.from({ length: 120 }, (_, i) => today.y + 10 - i).map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={nextMonth}
              aria-label="الشهر التالي"
              className="w-8 h-8 inline-flex items-center justify-center rounded-control hover:bg-surface-muted text-ink cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-ink-muted">
            {DAYS_AR.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {cells.map((day, idx) => {
              if (day === null) return <div key={`empty-${idx}`} />;
              const iso = toIso(viewYear, viewMonth, day);
              const selected = currentVal === iso;
              const isToday = viewYear === today.y && viewMonth === today.m && day === today.d;
              const dayDisabled = isDisabledDay(day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={dayDisabled}
                  onClick={() => {
                    emitChange(iso);
                    setOpen(false);
                  }}
                  className={cn(
                    "h-8 w-8 mx-auto rounded-control font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                    selected
                      ? "bg-brand text-brand-fg font-bold"
                      : isToday
                        ? "border border-brand text-brand font-bold hover:bg-brand/10"
                        : "text-ink hover:bg-surface-muted"
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
            <button
              type="button"
              onClick={() => {
                emitChange(toIso(today.y, today.m, today.d));
                setOpen(false);
              }}
              className="px-2.5 py-1 rounded-control font-semibold text-brand hover:bg-brand/10 cursor-pointer"
            >
              اليوم
            </button>
            {!required && (
              <button
                type="button"
                onClick={() => {
                  emitChange("");
                  setOpen(false);
                }}
                className="px-2.5 py-1 rounded-control text-ink-muted hover:bg-surface-muted cursor-pointer"
              >
                مسح
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
