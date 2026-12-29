"use client";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { QrCodeImage, downloadQrPng, generateQrDataUrl } from "../ui/QrCodeImage";
import { downloadBeneficiaryQrCardPng } from "../../lib/beneficiaryQrCard";
import { OrgLogo, buildOrgLogoPrintHtml, useActiveOrg } from "../ui/OrgLogo";
import { HelpTip } from "../ui/HelpTip";
import { Check, ChevronDown, Copy, Download, ExternalLink, Printer, QrCode } from "lucide-react";

function normalizePortalSlug(raw?: string | null, fallbackId?: number): string {
  const cleaned = (raw || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\.yumnan\.com.*$/i, "")
    .replace(/^\/+|\/+$/g, "")
    .split("/")[0]
    ?.trim();
  return cleaned || (fallbackId ? String(fallbackId) : "");
}

export function BeneficiaryQuickQrBar() {
  const activeOrg = useActiveOrg();
  const [copied, setCopied] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  if (!activeOrg) return null;

  const slug = normalizePortalSlug(activeOrg.domain_subdomain, activeOrg.id);
  if (!slug) return null;

  const portalUrl = `https://yumnan.com/ngo/${encodeURIComponent(slug)}/beneficiary`;

  const handleDownloadCard = async () => {
    setDownloadingCard(true);
    try {
      // Fetch latest organization settings so logo, address, working hours, and contact info are always up to date
      let liveTenant: any = null;
      try {
        const res = await apiRequest<{ data?: { tenant?: any } }>("/tenant/settings");
        liveTenant = res?.data?.tenant || null;
      } catch {
        liveTenant = null;
      }

      await downloadBeneficiaryQrCardPng({
        portalUrl,
        ngoName: liveTenant?.ngo_name || activeOrg.ngo_name,
        licenseNumber: liveTenant?.license_number ?? activeOrg.license_number,
        logoUrl: liveTenant?.portal_logo_url ?? activeOrg.portal_logo_url,
        address: liveTenant?.national_address || null,
        workingHours: liveTenant?.working_hours || null,
        contactPhone: liveTenant?.contact_phone || null,
        contactEmail: liveTenant?.contact_email || null,
        contactWhatsapp: liveTenant?.contact_whatsapp || null,
        filename: `yumnan-beneficiary-card-${slug}.png`,
      });
    } finally {
      setDownloadingCard(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePrintPoster = async () => {
    const qrDataUrl = await generateQrDataUrl(portalUrl, 640);
    const win = window.open("", "_blank", "width=820,height=1000");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>ملصق بوابة المستفيدين — ${activeOrg.ngo_name}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;700&display=swap" />
<style>
  body { font-family: 'Alexandria', system-ui, sans-serif; margin: 0; padding: 40px; color: #0f172a; background: #fff; text-align: center; }
  .poster { max-width: 640px; margin: 0 auto; border: 2px solid #1a365d; border-radius: 20px; padding: 40px 32px; }
  .org { font-size: 26px; font-weight: 700; color: #1a365d; margin: 0 0 6px; }
  .lic { font-size: 14px; color: #475569; margin: 0 0 24px; }
  .title { font-size: 20px; font-weight: 600; color: #059669; margin: 0 0 10px; }
  .sub { font-size: 14px; color: #334155; margin: 0 0 24px; line-height: 1.7; }
  .qr { width: 280px; height: 280px; border: 1px solid #cbd5e1; border-radius: 16px; padding: 12px; }
  .url { margin-top: 18px; font-family: monospace; font-size: 15px; font-weight: 600; color: #1a365d; direction: ltr; }
</style>
</head>
<body>
  <div class="poster">
    <div style="margin-bottom:14px;">${buildOrgLogoPrintHtml(activeOrg.portal_logo_url, activeOrg.ngo_name, 76)}</div>
    <h1 class="org">${activeOrg.ngo_name}</h1>
    <p class="lic">رقم الترخيص: ${activeOrg.license_number || "—"}</p>
    <p class="title">تسجيل المستفيدين</p>
    <p class="sub">امسح الرمز وسجّل بياناتك</p>
    <img class="qr" src="${qrDataUrl}" alt="QR" />
    <p class="url">${portalUrl}</p>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <SurfaceCard className="p-3.5 sm:p-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0">
            <QrCodeImage value={portalUrl} size={64} alt="QR بوابة المستفيدين" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 min-w-0">
              <OrgLogo
                logoUrl={activeOrg.portal_logo_url}
                name={activeOrg.ngo_name}
                size="xs"
              />
              <span className="text-xs sm:text-sm font-bold text-ink truncate">
                رابط تسجيل المستفيدين
              </span>
              <HelpTip text="رابط خاص بالجمعية لتسجيل المستفيدين ومتابعة ملفاتهم وأكواد الاستلام." />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                dir="ltr"
                className="text-xs font-mono text-brand truncate"
                title={portalUrl}
              >
                {portalUrl}
              </span>
              <a
                href={`/ngo/${encodeURIComponent(slug)}/beneficiary`}
                target="_blank"
                rel="noreferrer"
                className="text-ink-muted hover:text-brand transition-colors shrink-0"
                title="فتح البوابة"
                aria-label="فتح البوابة"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button type="button" variant="primary" size="sm" onClick={handleCopy}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "تم النسخ" : "نسخ الرابط"}</span>
          </Button>
          <div className="relative">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل وطباعة</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute end-0 mt-1.5 w-48 rounded-card bg-surface border border-line shadow-[var(--shadow-pop)] py-1 z-40 text-xs">
                  <button
                    type="button"
                    disabled={downloadingCard}
                    onClick={() => {
                      setMenuOpen(false);
                      void handleDownloadCard();
                    }}
                    className="w-full px-3 py-2 text-start text-ink hover:bg-surface-muted flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    <span>{downloadingCard ? "جارٍ التجهيز..." : "تحميل بطاقة QR"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void downloadQrPng(portalUrl, `yumnan-beneficiary-qr-${slug}.png`);
                    }}
                    className="w-full px-3 py-2 text-start text-ink hover:bg-surface-muted flex items-center gap-2 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    <span>تحميل QR فقط</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void handlePrintPoster();
                    }}
                    className="w-full px-3 py-2 text-start text-ink hover:bg-surface-muted flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    <span>طباعة الملصق</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}
