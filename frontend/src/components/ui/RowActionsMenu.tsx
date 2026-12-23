"use client";

import React, { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { cn } from "../../lib/cn";

export interface RowActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  tone?: "default" | "brand" | "danger" | "success";
  disabled?: boolean;
}

interface RowActionsMenuProps {
  primary?: RowActionItem;
  secondary?: RowActionItem[];
  mobileFullTouch?: boolean;
}

/**
 * Renders 1 visible primary action + a "⋯" overflow menu for all secondary row actions.
 * Uses fixed viewport positioning for the menu so it never clips inside scrollable tables.
 */
export function RowActionsMenu({ primary, secondary = [], mobileFullTouch = false }: RowActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const visibleSecondary = secondary.filter(Boolean);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        btnRef.current &&
        !btnRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleScroll = () => setOpen(false);
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open]);

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const menuW = 192;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top = spaceBelow < 220 ? Math.max(8, rect.top - 180) : rect.bottom + 6;
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - menuW - 8);
      setMenuPos({ top, left });
    }
    setOpen((prev) => !prev);
  };

  const primaryToneClass =
    primary?.tone === "brand"
      ? "bg-brand text-brand-fg hover:bg-brand-hover border-brand"
      : primary?.tone === "danger"
      ? "bg-danger-soft text-danger hover:bg-danger/15 border-danger/25"
      : primary?.tone === "success"
      ? "bg-success-soft text-success hover:bg-success/15 border-success/25"
      : "bg-surface text-ink hover:bg-surface-muted border-line";

  return (
    <div
      className="inline-flex items-center justify-end gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {primary && (
        <button
          type="button"
          disabled={primary.disabled}
          onClick={(e) => {
            e.stopPropagation();
            primary.onClick();
          }}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-control border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50",
            mobileFullTouch ? "min-h-[44px] px-3.5" : "h-8 px-2.5",
            primaryToneClass
          )}
        >
          {primary.icon}
          <span>{primary.label}</span>
        </button>
      )}

      {visibleSecondary.length > 0 && (
        <>
          <button
            ref={btnRef}
            type="button"
            aria-label="المزيد من الإجراءات"
            aria-expanded={open}
            onClick={toggleMenu}
            className={cn(
              "inline-flex items-center justify-center rounded-control border border-line bg-surface hover:bg-surface-muted text-ink-soft transition-colors cursor-pointer",
              mobileFullTouch ? "min-h-[44px] min-w-[44px]" : "h-8 w-8"
            )}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {open && menuPos && (
            <div
              ref={menuRef}
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-50 w-48 rounded-card border border-line bg-surface shadow-lg py-1 text-xs"
            >
              {visibleSecondary.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    item.onClick();
                  }}
                  className={cn(
                    "w-full px-3 py-2.5 min-h-[40px] flex items-center gap-2 text-start font-medium transition-colors cursor-pointer disabled:opacity-40",
                    item.tone === "danger"
                      ? "text-danger hover:bg-danger-soft"
                      : item.tone === "success"
                      ? "text-success hover:bg-success-soft"
                      : item.tone === "brand"
                      ? "text-brand hover:bg-brand/5"
                      : "text-ink hover:bg-surface-muted"
                  )}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
