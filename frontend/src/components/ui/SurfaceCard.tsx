"use client";

import React from "react";
import { cn } from "../../lib/cn";

interface SurfaceCardProps {
  children: React.ReactNode;
  className?: string;
}

export function SurfaceCard({ children, className }: SurfaceCardProps) {
  return (
    <div className={cn("bg-surface rounded-card border border-line shadow-card p-5", className)}>
      {children}
    </div>
  );
}
