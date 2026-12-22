"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiRequest } from "../lib/api";

export interface PlatformBranding {
  platform_name: string;
  platform_tagline: string;
  logo_url: string;
  icon_url: string;
  favicon_url: string;
  support_email?: string | null;
  support_phone?: string | null;
  gtm_id?: string | null;
  google_analytics_id?: string | null;
}

const DEFAULT_BRANDING: PlatformBranding = {
  platform_name: "منصة يمنان",
  platform_tagline: "نظام التشغيل السحابي للقطاع غير الربحي",
  logo_url: "/yumnan-logo.png",
  icon_url: "/yumnan-icon.png",
  favicon_url: "/favicon.ico",
  support_email: "info@yumnan.com",
  support_phone: "",
  gtm_id: "GTM-NWQ2BK6X",
  google_analytics_id: "",
};

interface BrandingContextValue {
  branding: PlatformBranding;
  loading: boolean;
  refreshBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_BRANDING,
  loading: false,
  refreshBranding: async () => {},
});

function syncFaviconLinks(faviconUrl: string, iconUrl: string) {
  if (typeof document === "undefined") return;
  const setLink = (rel: string, href: string) => {
    if (!href) return;
    let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
  };
  setLink("icon", faviconUrl || "/favicon.ico");
  setLink("shortcut icon", faviconUrl || "/favicon.ico");
  setLink("apple-touch-icon", iconUrl || "/apple-touch-icon.png");
}

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [branding, setBranding] = useState<PlatformBranding>(DEFAULT_BRANDING);
  const [loading, setLoading] = useState(false);

  const refreshBranding = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/public/platform-branding");
      if (res?.success && res?.data) {
        const next: PlatformBranding = {
          platform_name: res.data.platform_name || DEFAULT_BRANDING.platform_name,
          platform_tagline: res.data.platform_tagline || DEFAULT_BRANDING.platform_tagline,
          logo_url: res.data.logo_url || DEFAULT_BRANDING.logo_url,
          icon_url: res.data.icon_url || DEFAULT_BRANDING.icon_url,
          favicon_url: res.data.favicon_url || DEFAULT_BRANDING.favicon_url,
          support_email: res.data.support_email ?? DEFAULT_BRANDING.support_email,
          support_phone: res.data.support_phone ?? "",
          gtm_id: res.data.gtm_id ?? DEFAULT_BRANDING.gtm_id,
          google_analytics_id: res.data.google_analytics_id ?? "",
        };
        setBranding(next);
        syncFaviconLinks(next.favicon_url, next.icon_url);
      }
    } catch {
      // Fall back gracefully to bundled static assets
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider value={{ branding, loading, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
