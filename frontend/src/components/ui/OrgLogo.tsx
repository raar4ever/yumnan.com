"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { cn } from "../../lib/cn";

export type OrgLogoSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<OrgLogoSize, string> = {
  xs: "w-7 h-7 rounded-lg text-xs",
  sm: "w-8 h-8 rounded-lg text-sm",
  md: "w-10 h-10 rounded-xl text-base",
  lg: "w-14 h-14 rounded-xl text-xl",
  xl: "w-20 h-20 rounded-2xl text-3xl",
};

export function getOrgInitial(name?: string | null): string {
  const cleaned = (name || "").trim();
  if (!cleaned) return "ي";
  return cleaned.charAt(0);
}

export function OrgLogo({
  logoUrl,
  name,
  size = "md",
  className,
}: {
  logoUrl?: string | null;
  name?: string | null;
  size?: OrgLogoSize;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const normalizedUrl = logoUrl?.trim() || null;
  const showImage = Boolean(normalizedUrl && failedUrl !== normalizedUrl);
  const initial = getOrgInitial(name);
  const sizeClass = SIZE_CLASSES[size];

  if (showImage && normalizedUrl) {
    return (
      <div
        className={cn(
          "bg-white border border-line flex items-center justify-center overflow-hidden shrink-0 p-0.5",
          sizeClass,
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={normalizedUrl}
          src={normalizedUrl}
          alt={name || "شعار الجهة"}
          onError={() => setFailedUrl(normalizedUrl)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={name || "شعار الجهة"}
      className={cn(
        "bg-brand-soft text-brand border border-brand/20 flex items-center justify-center font-bold shrink-0 select-none",
        sizeClass,
        className
      )}
    >
      {initial}
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates self-contained HTML for printable popups (Poster, Contracts, etc.)
 * with automatic fallback to the organization's first letter if no logo exists.
 */
export function buildOrgLogoPrintHtml(
  logoUrl?: string | null,
  name?: string | null,
  sizePx = 68
): string {
  const safeInitial = escapeHtml(getOrgInitial(name));
  const safeName = escapeHtml(name || "شعار الجهة");
  const radius = Math.max(10, Math.round(sizePx * 0.2));
  const fontSize = Math.max(18, Math.round(sizePx * 0.44));

  if (logoUrl && logoUrl.trim()) {
    const safeUrl = escapeHtml(logoUrl.trim());
    return `<div style="width:${sizePx}px;height:${sizePx}px;border-radius:${radius}px;border:1px solid #e2e8f0;background:#ffffff;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;padding:4px;box-sizing:border-box;">
      <img src="${safeUrl}" alt="${safeName}" style="width:100%;height:100%;object-fit:contain;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
      <span style="display:none;width:100%;height:100%;align-items:center;justify-content:center;background:#eff6ff;color:#1a365d;font-weight:700;font-size:${fontSize}px;">${safeInitial}</span>
    </div>`;
  }

  return `<div style="width:${sizePx}px;height:${sizePx}px;border-radius:${radius}px;border:1px solid #cbd5e1;background:#eff6ff;color:#1a365d;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:${fontSize}px;">${safeInitial}</div>`;
}

export interface ActiveOrgInfo {
  id?: number;
  ngo_name: string;
  license_number?: string | null;
  domain_subdomain?: string | null;
  portal_logo_url?: string | null;
}

function readInspectedFromStorage(): ActiveOrgInfo | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("yumnan_inspected_tenant");
    return raw ? (JSON.parse(raw) as ActiveOrgInfo) : null;
  } catch {
    return null;
  }
}

/**
 * Resolves the currently active organization (either the logged-in NGO tenant
 * or the Super Admin's inspected tenant) synchronously without flicker and updates live on logo changes.
 */
export function useActiveOrg(): ActiveOrgInfo | null {
  const { user, tenant } = useAuth();
  const [inspected, setInspected] = useState<ActiveOrgInfo | null>(() => readInspectedFromStorage());
  const [liveLogoUrl, setLiveLogoUrl] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (user?.user_type === "super_admin") {
      setInspected(readInspectedFromStorage());
    } else {
      setInspected(null);
    }

    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ portal_logo_url?: string | null }>).detail;
      if (detail && "portal_logo_url" in detail) {
        const nextUrl = detail.portal_logo_url ?? null;
        setLiveLogoUrl(nextUrl);
        setInspected((prev) => (prev ? { ...prev, portal_logo_url: nextUrl } : prev));
      } else if (user?.user_type === "super_admin") {
        setInspected(readInspectedFromStorage());
      }
    };
    window.addEventListener("yumnan:tenant-updated", onUpdated);
    return () => window.removeEventListener("yumnan:tenant-updated", onUpdated);
  }, [user]);

  const base = user?.user_type === "super_admin" && inspected ? inspected : tenant;
  if (!base) return null;
  if (liveLogoUrl !== undefined) {
    return { ...base, portal_logo_url: liveLogoUrl };
  }
  return base;
}
