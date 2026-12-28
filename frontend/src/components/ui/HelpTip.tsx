"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; placeBelow: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const open = pinned || hovered;

  const computePos = () => {
    const el = btnRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const popW = 264;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - popW / 2), window.innerWidth - popW - 12);
    const placeBelow = rect.top < 110;
    const top = placeBelow ? rect.bottom + 8 : rect.top - 8;
    setPos({ top, left, placeBelow });
  };

  useEffect(() => {
    if (!open) return;
    computePos();
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        btnRef.current &&
        !btnRef.current.contains(target) &&
        (!popRef.current || !popRef.current.contains(target))
      ) {
        setPinned(false);
        setHovered(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinned(false);
        setHovered(false);
      }
    };
    const handleScroll = () => computePos();
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [open]);

  return (
    <span
      className={cn("relative inline-flex items-center align-middle", className)}
      onMouseEnter={() => {
        computePos();
        setHovered(true);
      }}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          computePos();
          setPinned((v) => !v);
        }}
        aria-label={label || "توضيح"}
        aria-expanded={open}
        className="inline-flex items-center justify-center w-6 h-6 rounded-full text-ink-muted hover:text-brand hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-brand/30 cursor-pointer"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popRef}
            role="tooltip"
            dir="rtl"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: 264,
              transform: pos.placeBelow ? "none" : "translateY(-100%)",
            }}
            className="z-[9999] rounded-control bg-night text-white text-xs font-normal leading-relaxed px-3.5 py-2.5 shadow-xl text-start whitespace-normal"
          >
            {text}
          </div>,
          document.body
        )}
    </span>
  );
}
