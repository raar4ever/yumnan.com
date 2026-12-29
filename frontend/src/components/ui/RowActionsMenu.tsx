"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
 * Portaled to document.body with dynamic upward/downward viewport anchoring so it NEVER clips at screen bottom/edges.
 */
export function RowActionsMenu({ primary, secondary = [], mobileFullTouch = false }: RowActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties | null>(null);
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
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [open]);

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const menuW = 228;
      const estimatedH = visibleSecondary.length * 40 + 16;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUpward = spaceBelow < estimatedH + 12 && spaceAbove > spaceBelow;

      // Anchor inward from the button so the menu never clips at left/right viewport edges in RTL or LTR
      const isRtl = typeof document !== "undefined" && document.documentElement.dir === "rtl";
      const preferredLeft = isRtl ? rect.left : rect.right - menuW;
      const left = Math.min(Math.max(8, preferredLeft), window.innerWidth - menuW - 8);
      if (openUpward) {
        setMenuStyle({
          position: "fixed",
          bottom: Math.max(8, window.innerHeight - rect.top + 6),
          left,
          width: menuW,
        });
      } else {
        setMenuStyle({
          position: "fixed",
          top: Math.min(rect.bottom + 6, window.innerHeight - Math.min(estimatedH, 240) - 8),
          left,
          width: menuW,
        });
      }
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

  const menuPortal =
    open && menuStyle && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            className="z-[9999] max-h-[calc(100vh-16px)] overflow-y-auto rounded-card border border-line bg-surface shadow-xl py-1 text-xs"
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
                  "w-full px-3 py-2 min-h-[38px] flex items-center gap-2 text-start font-medium transition-colors cursor-pointer disabled:opacity-40",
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
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      className="inline-flex items-center justify-end gap-1"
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
            "inline-flex items-center justify-center gap-1 rounded-control border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50",
            mobileFullTouch ? "min-h-[44px] px-3.5" : "min-h-[36px] h-9 px-3",
            primaryToneClass
          )}
        >
          {primary.icon}
          <span>{primary.label}</span>
        </button>
      )}

      {visibleSecondary.length === 1 ? (
        <button
          type="button"
          disabled={visibleSecondary[0].disabled}
          onClick={(e) => {
            e.stopPropagation();
            visibleSecondary[0].onClick();
          }}
          className={cn(
            "inline-flex items-center justify-center gap-1 rounded-control border border-line bg-surface hover:bg-surface-muted text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50",
            mobileFullTouch ? "min-h-[44px] px-3" : "min-h-[36px] h-9 px-3",
            visibleSecondary[0].tone === "danger" ? "text-danger" : "text-ink-soft"
          )}
        >
          {visibleSecondary[0].icon}
          <span>{visibleSecondary[0].label}</span>
        </button>
      ) : visibleSecondary.length > 1 ? (
        <button
          ref={btnRef}
          type="button"
          aria-label="المزيد من الإجراءات"
          aria-expanded={open}
          onClick={toggleMenu}
          className={cn(
            "inline-flex items-center justify-center rounded-control border border-line bg-surface hover:bg-surface-muted text-ink-soft transition-colors cursor-pointer",
            mobileFullTouch ? "min-h-[44px] min-w-[44px]" : "min-h-[36px] min-w-[36px] h-9 w-9"
          )}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      ) : null}

      {menuPortal}
    </div>
  );
}
