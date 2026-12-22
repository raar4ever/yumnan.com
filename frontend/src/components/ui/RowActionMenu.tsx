"use client";

import React, { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";

export interface RowAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  tone?: "default" | "danger" | "success";
  hidden?: boolean;
}

export function RowActionMenu({ actions }: { actions: RowAction[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const visibleActions = actions.filter((a) => !a.hidden);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  if (visibleActions.length === 0) return null;

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 transition-colors cursor-pointer"
        aria-label="More actions"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute end-0 mt-1.5 w-48 bg-white rounded-xl border border-zinc-200 shadow-lg py-1 z-40">
          {visibleActions.map((act, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setOpen(false);
                act.onClick();
              }}
              className={`w-full px-3 py-2 text-xs font-medium flex items-center gap-2 text-start transition-colors cursor-pointer ${
                act.tone === "danger"
                  ? "text-rose-700 hover:bg-rose-50"
                  : act.tone === "success"
                  ? "text-emerald-700 hover:bg-emerald-50"
                  : "text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {act.icon && <span className="shrink-0">{act.icon}</span>}
              <span className="truncate">{act.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
