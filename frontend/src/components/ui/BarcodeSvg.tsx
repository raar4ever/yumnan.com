"use client";

import React from "react";

interface BarcodeSvgProps {
  value: string;
  height?: number;
  className?: string;
}

/**
 * Deterministic Code-39 / 1D barcode SVG renderer (zero external deps, crisp print output).
 */
const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", "A": "wnnnnwnnw", "B": "nnwnnwnnw",
  "C": "wnwnnwnnn", "D": "nnnnwwnnw", "E": "wnnnwwnnn", "F": "nnwnwwnnn",
  "G": "nnnnnwwnw", "H": "wnnnnwwnn", "I": "nnwnnwwnn", "J": "nnnnwwwnn",
  "K": "wnnnnnnww", "L": "nnwnnnnww", "M": "wnwnnnnwn", "N": "nnnnwnnww",
  "O": "wnnnwnnwn", "P": "nnwnwnnwn", "Q": "nnnnnnwww", "R": "wnnnnnwwn",
  "S": "nnwnnnwwn", "T": "nnnnwnwwn", "U": "wwnnnnnnw", "V": "nwwnnnnnw",
  "W": "wwwnnnnnn", "X": "nwnnwnnnw", "Y": "wwnnwnnnn", "Z": "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn",
};

export function BarcodeSvg({ value, height = 44, className = "" }: BarcodeSvgProps) {
  const clean = `*${String(value || "").toUpperCase().replace(/[^0-9A-Z\-. ]/g, "")}*`;
  const bars: Array<{ x: number; w: number }> = [];
  let x = 4;
  const narrow = 1.6;
  const wide = 3.8;

  for (let i = 0; i < clean.length; i++) {
    const pattern = CODE39[clean[i]] || CODE39["-"];
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j] === "w" ? wide : narrow;
      if (j % 2 === 0) {
        bars.push({ x, w });
      }
      x += w;
    }
    x += narrow; // inter-character gap
  }
  const totalWidth = x + 4;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${height}`}
      className={`w-full max-w-[240px] h-11 bg-white rounded border border-line px-1.5 py-1 ${className}`}
      role="img"
      aria-label={`Barcode ${value}`}
      preserveAspectRatio="none"
    >
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={0} width={b.w} height={height} fill="#0f172a" />
      ))}
    </svg>
  );
}
