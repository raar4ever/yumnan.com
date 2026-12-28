"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string, option?: SelectOption) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  required?: boolean;
  isAr?: boolean;
  className?: string;
  /** Optional inline quick-create callback — returns newly created SelectOption */
  onQuickCreate?: (name: string) => Promise<SelectOption | null>;
  quickCreateLabel?: string;
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "اختر من القائمة...",
  searchPlaceholder = "ابحث...",
  emptyText = "لا توجد نتائج",
  disabled = false,
  required = false,
  className = "",
  onQuickCreate,
  quickCreateLabel = "إضافة جديدة",
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [showCreateBox, setShowCreateBox] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => searchRef.current?.focus(), 20);
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowCreateBox(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setShowCreateBox(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleQuickCreate = async () => {
    if (!onQuickCreate || !newName.trim() || creating) return;
    setCreating(true);
    try {
      const created = await onQuickCreate(newName.trim());
      if (created) {
        onChange(created.value, created);
        setNewName("");
        setShowCreateBox(false);
        setOpen(false);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Hidden input for native HTML5 form validation when required */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
        />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`w-full min-h-[42px] px-3 py-2 rounded-control border border-line bg-surface text-xs text-start flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          open ? "border-brand ring-2 ring-brand/15" : "hover:border-line-strong"
        }`}
      >
        <span className={`truncate ${selected ? "text-ink font-medium" : "text-ink-muted"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {selected && !disabled && !required && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="p-0.5 rounded hover:bg-surface-muted text-ink-muted hover:text-ink"
              title="مسح"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-line bg-surface shadow-lg overflow-hidden">
          <div className="p-2 border-b border-line bg-surface-muted/50">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-9 ps-8 pe-2.5 rounded-lg border border-line bg-surface text-xs text-ink focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-line/40">
            {filtered.length === 0 ? (
              <div className="py-5 px-3 text-center text-xs text-ink-muted">{emptyText}</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value, opt);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full px-3 py-2.5 text-start text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-brand-soft/60 text-brand font-bold"
                        : "text-ink hover:bg-surface-muted"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-[11px] text-ink-muted truncate">{opt.sublabel}</div>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-brand" />}
                  </button>
                );
              })
            )}
          </div>

          {onQuickCreate && (
            <div className="p-2 border-t border-line bg-surface-muted/40">
              {showCreateBox ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleQuickCreate();
                      }
                    }}
                    placeholder={quickCreateLabel}
                    className="flex-1 h-8 px-2.5 rounded-lg border border-line bg-surface text-xs text-ink focus:outline-none focus:border-brand"
                    autoFocus
                  />
                  <button
                    type="button"
                    disabled={creating || !newName.trim()}
                    onClick={() => void handleQuickCreate()}
                    className="h-8 px-3 rounded-lg bg-brand text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {creating ? "..." : "حفظ"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNewName(query.trim());
                    setShowCreateBox(true);
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg text-xs font-bold text-brand hover:bg-brand-soft/50 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{quickCreateLabel}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
