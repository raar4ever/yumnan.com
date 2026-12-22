"use client";

import React from "react";

interface SurfaceCardProps {
  children: React.ReactNode;
  className?: string;
}

export function SurfaceCard({ children, className = "" }: SurfaceCardProps) {
  return (
    <div className={`bg-white rounded-2xl border border-zinc-200/80 shadow-2xs ${className}`}>
      {children}
    </div>
  );
}
