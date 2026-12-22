"use client";

import React from "react";
import { useBranding } from "../../context/BrandingContext";

interface BrandLogoProps {
  variant?: "wordmark" | "icon";
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  inverted?: boolean;
  className?: string;
}

const WORDMARK_HEIGHT: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  xs: "h-7",
  sm: "h-8",
  md: "h-10",
  lg: "h-12",
  xl: "h-14",
};

const ICON_SIZE: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  xs: "w-7 h-7",
  sm: "w-8 h-8",
  md: "w-10 h-10",
  lg: "w-12 h-12",
  xl: "w-14 h-14",
};

export function BrandLogo({
  variant = "wordmark",
  size = "md",
  inverted = false,
  className = "",
}: BrandLogoProps) {
  const { branding } = useBranding();

  if (variant === "icon") {
    return (
      <img
        src={branding.icon_url || "/yumnan-icon.png"}
        alt={branding.platform_name}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).src = "/yumnan-icon.png";
        }}
        className={`${ICON_SIZE[size]} object-contain rounded-xl shrink-0 ${className}`}
      />
    );
  }

  return (
    <img
      src={branding.logo_url || "/yumnan-logo.png"}
      alt={branding.platform_name}
      onError={(e) => {
        (e.currentTarget as HTMLImageElement).src = "/yumnan-logo.png";
      }}
      className={`${WORDMARK_HEIGHT[size]} w-auto object-contain shrink-0 ${
        inverted ? "brightness-0 invert" : ""
      } ${className}`}
    />
  );
}
