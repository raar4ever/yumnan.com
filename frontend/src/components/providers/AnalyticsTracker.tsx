"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { API_BASE_URL } from "../../lib/api";
import { useBranding } from "../../context/BrandingContext";

declare global {
  interface Window {
    dataLayer?: Record<string, any>[];
    __yumnanLoadedGtmIds?: Set<string>;
  }
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const { branding } = useBranding();
  const lastTrackedRef = useRef<string>("");

  // Dynamically load custom GTM container if changed in Platform Settings
  useEffect(() => {
    const gtmId = (branding.gtm_id || "").trim();
    if (!gtmId || gtmId === "GTM-NWQ2BK6X" || typeof document === "undefined") return;

    window.__yumnanLoadedGtmIds = window.__yumnanLoadedGtmIds || new Set(["GTM-NWQ2BK6X"]);
    if (window.__yumnanLoadedGtmIds.has(gtmId)) return;

    window.__yumnanLoadedGtmIds.add(gtmId);
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
    document.head.appendChild(script);
  }, [branding.gtm_id]);

  // Track every page view to backend analytics + GTM dataLayer
  useEffect(() => {
    if (!pathname || typeof window === "undefined") return;

    const search = window.location.search || "";
    const fullKey = `${pathname}${search}`;
    if (lastTrackedRef.current === fullKey) return;
    lastTrackedRef.current = fullKey;

    const params = new URLSearchParams(search);
    const payload = {
      path: pathname,
      page_title: document.title || pathname,
      referrer: document.referrer || null,
      utm_source: params.get("utm_source"),
      utm_medium: params.get("utm_medium"),
      utm_campaign: params.get("utm_campaign"),
    };

    // Push SPA navigation event to GTM dataLayer
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: "page_view",
      page_path: pathname,
      page_title: payload.page_title,
    });

    // Fire-and-forget visit tracking to backend DB
    fetch(`${API_BASE_URL}/public/analytics/track`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
