"use client";

import React, { useEffect, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { cn } from "../../lib/cn";

export function HelpTip({
  text,
  label,
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <span
      ref={ref}
      className={cn("relative inline-flex items-center align-middle", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={label || "توضيح"}
        aria-expanded={open}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-ink-muted hover:text-brand focus:outline-none focus:ring-2 focus:ring-brand/30 cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full mb-2 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 w-64 max-w-[80vw] rounded-control bg-night text-white text-[11px] font-normal leading-relaxed px-3 py-2 shadow-pop pointer-events-none text-start whitespace-normal"
        >
          {text}
        </span>
      )}
    </span>
  );
}
