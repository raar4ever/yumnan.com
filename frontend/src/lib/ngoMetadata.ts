import type { Metadata } from "next";

export interface PublicNgoMetaTenant {
  id: number;
  ngo_name: string;
  ngo_name_en?: string | null;
  license_number?: string | null;
  domain_subdomain?: string | null;
  portal_bio?: string | null;
  portal_logo_url?: string | null;
  logo_url?: string | null;
  meta_version?: string | null;
}

const SITE_URL = "https://yumnan.com";

function getApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.API_URL ||
    "https://api.yumnan.com/api/v1"
  ).replace(/\/+$/, "");
}

export async function fetchPublicNgoTenant(
  slug: string
): Promise<PublicNgoMetaTenant | null> {
  if (!slug || slug === "yumnan-demo" || slug.startsWith("demo")) {
    return {
      id: 0,
      ngo_name: "جمعية نموذجية للعرض",
      license_number: "نموذجي",
      domain_subdomain: slug || "yumnan-demo",
      portal_bio: "بوابة عرض تجريبية لاستعراض خدمات الجمعية.",
      portal_logo_url: null,
      logo_url: null,
      meta_version: "demo-v1",
    };
  }

  try {
    const res = await fetch(
      `${getApiBase()}/public/ngo/${encodeURIComponent(slug)}`,
      {
        cache: "no-store",
        headers: { Accept: "application/json" },
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const tenant = json?.data?.tenant;
    if (!tenant || !tenant.ngo_name) return null;
    return tenant as PublicNgoMetaTenant;
  } catch {
    return null;
  }
}

export async function buildNgoRouteMetadata(
  slug: string,
  mode: "beneficiary" | "portal"
): Promise<Metadata> {
  const tenant = await fetchPublicNgoTenant(slug);
  const ngoName = tenant?.ngo_name?.trim() || "الجمعية";
  const bio = tenant?.portal_bio?.trim() || "";
  const version = tenant?.meta_version || String(Date.now()).slice(0, 8);

  const title =
    mode === "beneficiary"
      ? `تسجيل المستفيدين | ${ngoName}`
      : ngoName;

  const description =
    bio ||
    (mode === "beneficiary"
      ? `سجّل بياناتك لدى ${ngoName} وتابع حالة طلبك`
      : `البوابة العامة لـ ${ngoName}`);

  const canonicalPath =
    mode === "beneficiary"
      ? `/ngo/${encodeURIComponent(slug)}/beneficiary`
      : `/ngo/${encodeURIComponent(slug)}`;
  const canonicalUrl = `${SITE_URL}${canonicalPath}`;

  // Use the organization's uploaded logo if present; otherwise a generated PNG with the org's name & first letter (never Yumnan's logo)
  const uploadedLogo = (tenant?.portal_logo_url || tenant?.logo_url || "").trim();
  const hasUploadedLogo = Boolean(uploadedLogo);
  const ogImageUrl = hasUploadedLogo
    ? uploadedLogo
    : `${SITE_URL}/api/og/ngo/${encodeURIComponent(slug)}?mode=${mode}&v=${encodeURIComponent(version)}`;

  const imageEntry = hasUploadedLogo
    ? {
        url: ogImageUrl,
        alt: title,
      }
    : {
        url: ogImageUrl,
        width: 1200,
        height: 630,
        alt: title,
        type: "image/png",
      };

  return {
    title: {
      absolute: title,
    },
    description,
    applicationName: ngoName,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "ar_SA",
      url: canonicalUrl,
      siteName: ngoName,
      title,
      description,
      images: [imageEntry],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}
