"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { QrCodeImage, downloadQrPng, generateQrDataUrl } from "../ui/QrCodeImage";
import { downloadBeneficiaryQrCardPng } from "../../lib/beneficiaryQrCard";
import { OrgLogo, buildOrgLogoPrintHtml } from "../ui/OrgLogo";
import { HelpTip } from "../ui/HelpTip";
import { PhoneInput } from "../ui/PhoneInput";
import { CitySelect } from "../ui/CitySelect";
import { Check, ChevronDown, Copy, Download, ExternalLink, Mail, Printer, QrCode, Save } from "lucide-react";

interface TenantPortalFields {
  id: number;
  ngo_name: string;
  license_number?: string | null;
  domain_subdomain?: string | null;
  national_address?: string | null;
  location_map_url?: string | null;
  tax_number?: string | null;
  portal_bio?: string | null;
  portal_logo_url?: string | null;
  working_hours?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  contact_whatsapp?: string | null;
  whatsapp_sender_number?: string | null;
  whatsapp_provider?: string | null;
  whatsapp_phone_number_id?: string | null;
  whatsapp_access_token_set?: boolean | null;
  whatsapp_api_url?: string | null;
  whatsapp_enabled?: boolean | null;
  beneficiary_registration_open?: boolean | null;
}

interface EmailLogItem {
  id: number;
  recipient_email_masked: string;
  subject: string;
  purpose: string;
  status: "sent" | "failed";
  error_message: string | null;
  smtp_host: string | null;
  encryption: string | null;
  created_at: string;
}

const EMAIL_PURPOSE_LABELS: Record<string, string> = {
  beneficiary_otp: "رمز تحقق المستفيد",
  entitlement_issued: "إشعار مستحق استلام",
  pickup_confirmed: "تأكيد تسليم مستحق",
  invite: "دعوة موظف",
  smtp_test: "رسالة اختبار",
  donor_thank_you: "شكر متبرع",
  notification: "إشعار",
};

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

export function BeneficiaryPortalSettingsCard({
  tenant,
  onSaved,
}: {
  tenant: TenantPortalFields;
  onSaved?: () => void;
}) {
  const slug = normalizePortalSlug(tenant.domain_subdomain, tenant.id);
  const portalUrl = `https://yumnan.com/ngo/${encodeURIComponent(slug)}/beneficiary`;

  const [copied, setCopied] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [qrMenuOpen, setQrMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({
    national_address: tenant.national_address || "",
    location_map_url: tenant.location_map_url || "",
    portal_bio: tenant.portal_bio || "",
    working_hours: tenant.working_hours || "",
    contact_phone: tenant.contact_phone || "",
    contact_email: tenant.contact_email || "",
    contact_whatsapp: tenant.contact_whatsapp || tenant.whatsapp_sender_number || "966510018156",
    whatsapp_sender_number: tenant.whatsapp_sender_number || tenant.contact_whatsapp || "966510018156",
    whatsapp_provider: tenant.whatsapp_provider || "meta_cloud",
    whatsapp_phone_number_id: tenant.whatsapp_phone_number_id || "",
    whatsapp_access_token: "",
    whatsapp_api_url: tenant.whatsapp_api_url || "",
    whatsapp_enabled: Boolean(tenant.whatsapp_enabled),
    beneficiary_registration_open: tenant.beneficiary_registration_open !== false,
  });
  const [selectedCity, setSelectedCity] = useState("");
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [loadingEmailLogs, setLoadingEmailLogs] = useState(false);
  const [testEmail, setTestEmail] = useState(tenant.contact_email || "");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadEmailLogs = useCallback(async () => {
    setLoadingEmailLogs(true);
    try {
      const res = await apiRequest<{ data?: EmailLogItem[] }>("/tenant/settings/email-logs");
      if (Array.isArray(res?.data)) setEmailLogs(res.data);
    } catch {
      // ignore
    } finally {
      setLoadingEmailLogs(false);
    }
  }, []);

  useEffect(() => {
    void loadEmailLogs();
  }, [loadEmailLogs]);

  const handleSendEmailTest = async () => {
    if (!testEmail.trim()) return;
    setEmailBusy(true);
    setEmailFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>("/tenant/settings/email-test", {
        method: "POST",
        body: JSON.stringify({ recipient_email: testEmail.trim() }),
      });
      setEmailFeedback({ ok: true, text: res?.message || "تم إرسال رسالة الاختبار بنجاح." });
      await loadEmailLogs();
    } catch (err: unknown) {
      setEmailFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "فشل إرسال رسالة الاختبار عبر البريد الإلكتروني.",
      });
      await loadEmailLogs();
    } finally {
      setEmailBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadCard = async () => {
    setDownloadingCard(true);
    try {
      const effectiveAddress =
        selectedCity && form.national_address && !form.national_address.includes(selectedCity)
          ? `${selectedCity} — ${form.national_address}`
          : form.national_address || selectedCity || tenant.national_address || "";
      await downloadBeneficiaryQrCardPng({
        portalUrl,
        ngoName: tenant.ngo_name,
        licenseNumber: tenant.license_number,
        logoUrl: tenant.portal_logo_url,
        address: effectiveAddress,
        workingHours: form.working_hours || tenant.working_hours,
        contactPhone: form.contact_phone || tenant.contact_phone,
        contactEmail: form.contact_email || tenant.contact_email,
        contactWhatsapp: form.contact_whatsapp || tenant.contact_whatsapp,
        filename: `yumnan-beneficiary-card-${slug}.png`,
      });
    } finally {
      setDownloadingCard(false);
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
<title>ملصق بوابة المستفيدين — ${tenant.ngo_name}</title>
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
  .meta { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #475569; line-height: 1.8; }
</style>
</head>
<body>
  <div class="poster">
    <div style="margin-bottom:14px;">${buildOrgLogoPrintHtml(tenant.portal_logo_url, tenant.ngo_name, 76)}</div>
    <h1 class="org">${tenant.ngo_name}</h1>
    <p class="lic">رقم الترخيص: ${tenant.license_number || "—"}</p>
    <p class="title">تسجيل المستفيدين</p>
    <p class="sub">امسح الرمز وسجّل بياناتك</p>
    <img class="qr" src="${qrDataUrl}" alt="QR" />
    <p class="url">${portalUrl}</p>
    <div class="meta">
      ${tenant.national_address ? `<div>العنوان: ${tenant.national_address}</div>` : ""}
      ${form.working_hours ? `<div>أوقات العمل: ${form.working_hours}</div>` : ""}
      ${form.contact_phone ? `<div>للتواصل: <bdi dir="ltr">${form.contact_phone}</bdi></div>` : ""}
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const finalAddress =
        selectedCity && form.national_address && !form.national_address.includes(selectedCity)
          ? `${selectedCity} — ${form.national_address}`
          : form.national_address || selectedCity || "";
      await apiRequest("/tenant/settings/profile", {
        method: "POST",
        body: JSON.stringify({
          ngo_name: tenant.ngo_name,
          tax_number: tenant.tax_number || "",
          domain_subdomain: tenant.domain_subdomain || "",
          ...form,
          national_address: finalAddress,
        }),
      });
      setFeedback({ ok: true, text: "تم حفظ إعدادات بوابة المستفيدين بنجاح." });
      onSaved?.();
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "تعذّر حفظ الإعدادات.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SurfaceCard className="space-y-5">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-line">
        <div className="flex items-center gap-3 min-w-0">
          <OrgLogo logoUrl={tenant.portal_logo_url} name={tenant.ngo_name} size="md" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">بوابة المستفيدين ورمز QR الخاص بالجهة</h3>
          </div>
        </div>
        <a
          href={`/ngo/${encodeURIComponent(slug)}/beneficiary`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control border border-line bg-surface-muted hover:bg-line/50 text-xs font-medium text-ink shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>فتح البوابة</span>
        </a>
      </div>

      {/* Link + QR + Poster Actions */}
      <div className="flex flex-col md:flex-row items-center md:items-start gap-5 p-4 rounded-card bg-surface-muted border border-line">
        <div className="flex flex-col items-center gap-2 shrink-0">
          <QrCodeImage value={portalUrl} size={148} alt="QR بوابة المستفيدين" />
        </div>

        <div className="flex-1 w-full space-y-3">
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">الرابط المختصر الثابت</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                dir="ltr"
                value={portalUrl}
                className="flex-1 px-3 py-2 rounded-control border border-line bg-surface font-mono text-xs text-ink"
              />
              <Button type="button" variant="primary" size="sm" onClick={handleCopy}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "تم النسخ" : "نسخ الرابط"}</span>
              </Button>
            </div>
          </div>

          <div className="relative inline-block">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setQrMenuOpen((prev) => !prev)}
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل وطباعة</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>
            {qrMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setQrMenuOpen(false)} />
                <div className="absolute start-0 mt-1.5 w-48 rounded-card bg-surface border border-line shadow-[var(--shadow-pop)] py-1 z-40 text-xs">
                  <button
                    type="button"
                    disabled={downloadingCard}
                    onClick={() => {
                      setQrMenuOpen(false);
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
                      setQrMenuOpen(false);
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
                      setQrMenuOpen(false);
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

      {/* Portal Identity & Open/Close Registration Toggle */}
      <form onSubmit={handleSave} className="space-y-4 text-xs">
        <p className="text-xs text-ink-muted">جميع الحقول هنا اختيارية التحديث.</p>
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-control border border-line bg-surface-muted cursor-pointer">
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-ink">فتح تسجيل المستفيدين الجدد من الرابط</p>
            <HelpTip text="عند الإيقاف يظهر للزائر أن التسجيل مغلق مؤقتاً مع استمرار دخول المسجلين." />
          </div>
          <input
            type="checkbox"
            checked={form.beneficiary_registration_open}
            onChange={(e) => setForm({ ...form, beneficiary_registration_open: e.target.checked })}
            className="w-4 h-4 accent-brand"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-medium text-ink-soft mb-1">المدينة</label>
            <CitySelect
              value={selectedCity}
              onChange={(city) => {
                setSelectedCity(city);
                if (city && !form.national_address) {
                  setForm((prev) => ({ ...prev, national_address: city }));
                }
              }}
              className="w-full px-3 py-2 rounded-control border border-line bg-surface"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-ink-soft mb-1">العنوان الوطني التفصيلي</label>
            <input
              value={form.national_address}
              onChange={(e) => setForm({ ...form, national_address: e.target.value })}
              placeholder="المدينة، الحي، الشارع"
              className="w-full px-3 py-2 rounded-control border border-line bg-surface"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium text-ink-soft mb-1">رابط الموقع على الخريطة</label>
          <input
            type="url"
            dir="ltr"
            value={form.location_map_url}
            onChange={(e) => setForm({ ...form, location_map_url: e.target.value })}
            placeholder="https://maps.google.com/?q=..."
            className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
          />
        </div>

        <div>
          <label className="block font-medium text-ink-soft mb-1">النبذة التعريفية</label>
          <textarea
            rows={2}
            value={form.portal_bio}
            onChange={(e) => setForm({ ...form, portal_bio: e.target.value })}
            className="w-full px-3 py-2 rounded-control border border-line bg-surface"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-medium text-ink-soft mb-1">أوقات العمل</label>
            <input
              value={form.working_hours}
              onChange={(e) => setForm({ ...form, working_hours: e.target.value })}
              className="w-full px-3 py-2 rounded-control border border-line bg-surface"
            />
          </div>
          <div>
            <label className="block font-medium text-ink-soft mb-1">هاتف التواصل</label>
            <PhoneInput
              value={form.contact_phone}
              onChange={(val) => setForm({ ...form, contact_phone: val })}
              className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
            />
          </div>
          <div>
            <label className="block font-medium text-ink-soft mb-1">رقم واتساب للتواصل</label>
            <input
              dir="ltr"
              value={form.contact_whatsapp}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D+/g, "").slice(0, 15);
                setForm({ ...form, contact_whatsapp: digits });
              }}
              placeholder="9665XXXXXXXX"
              className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
            />
          </div>
          <div>
            <label className="block font-medium text-ink-soft mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              dir="ltr"
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
            />
          </div>
        </div>

        {/* Email-Only OTP Notice */}
        <div className="p-3.5 rounded-card bg-surface-muted border border-line flex items-center gap-2 text-xs">
          <Mail className="w-4 h-4 text-brand shrink-0" />
          <p className="font-semibold text-ink">قناة التحقق والإشعارات: البريد الإلكتروني فقط</p>
          <HelpTip text="تُرسل رموز التحقق (صلاحية 10 دقائق، وحد إعادة إرسال كل 60 ثانية) وإشعارات المستفيدين عبر خادم البريد المعتمد دون إظهار الرمز على الشاشة." />
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-control border text-xs font-medium ${
              feedback.ok
                ? "bg-success-soft border-success/25 text-success"
                : "bg-danger-soft border-danger/25 text-danger"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={saving}>
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "جاري الحفظ..." : "حفظ إعدادات بوابة المستفيدين"}</span>
          </Button>
        </div>
      </form>
    </SurfaceCard>
  );
}
