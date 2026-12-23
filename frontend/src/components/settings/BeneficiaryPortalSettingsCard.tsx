"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { QrCodeImage, downloadQrPng, generateQrDataUrl } from "../ui/QrCodeImage";
import { PhoneInput } from "../ui/PhoneInput";
import { CitySelect } from "../ui/CitySelect";
import { Check, Copy, Download, ExternalLink, MessageCircle, Printer, QrCode, RefreshCw, Save, Send } from "lucide-react";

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

interface WhatsAppLogItem {
  id: number;
  sender_number: string | null;
  recipient_phone_masked: string;
  purpose: string;
  message_summary: string;
  status: "queued" | "sent" | "delivered" | "failed";
  error_message: string | null;
  attempt_count: number;
  sent_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

const WA_PURPOSE_LABELS: Record<string, string> = {
  otp: "رمز تحقق (OTP)",
  status_update: "تحديث حالة ملف",
  entitlement_issued: "إصدار مستحق استلام",
  pickup_confirmed: "تأكيد تسليم",
  test: "رسالة اختبار",
  notification: "إشعار",
};

export function BeneficiaryPortalSettingsCard({
  tenant,
  onSaved,
}: {
  tenant: TenantPortalFields;
  onSaved?: () => void;
}) {
  const slug = tenant.domain_subdomain || String(tenant.id);
  const portalUrl = `https://yumnan.com/ngo/${slug}/beneficiary`;

  const [copied, setCopied] = useState(false);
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
  const [waLogs, setWaLogs] = useState<WhatsAppLogItem[]>([]);
  const [loadingWaLogs, setLoadingWaLogs] = useState(false);
  const [waTestPhone, setWaTestPhone] = useState("");
  const [waBusy, setWaBusy] = useState(false);
  const [waFeedback, setWaFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadWaLogs = useCallback(async () => {
    setLoadingWaLogs(true);
    try {
      const res = await apiRequest<{ data?: WhatsAppLogItem[] }>("/tenant/settings/whatsapp-logs");
      if (Array.isArray(res?.data)) setWaLogs(res.data);
    } catch {
      // ignore
    } finally {
      setLoadingWaLogs(false);
    }
  }, []);

  useEffect(() => {
    void loadWaLogs();
  }, [loadWaLogs]);

  const handleSendWaTest = async () => {
    if (!waTestPhone.trim()) return;
    setWaBusy(true);
    setWaFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>("/tenant/settings/whatsapp-test", {
        method: "POST",
        body: JSON.stringify({ recipient_phone: waTestPhone.trim() }),
      });
      setWaFeedback({ ok: true, text: res?.message || "تم إرسال رسالة الاختبار." });
      await loadWaLogs();
    } catch (err: unknown) {
      setWaFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "فشل إرسال رسالة الاختبار.",
      });
      await loadWaLogs();
    } finally {
      setWaBusy(false);
    }
  };

  const handleResendWaLog = async (logId: number) => {
    setWaBusy(true);
    setWaFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>(`/tenant/settings/whatsapp-logs/${logId}/resend`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setWaFeedback({ ok: true, text: res?.message || "تمت إعادة الإرسال." });
      await loadWaLogs();
    } catch (err: unknown) {
      setWaFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "تعذّرت إعادة الإرسال.",
      });
      await loadWaLogs();
    } finally {
      setWaBusy(false);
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

  const handlePrintPoster = async () => {
    const qrDataUrl = await generateQrDataUrl(portalUrl, 640);
    const win = window.open("", "_blank", "width=820,height=1000");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>ملصق بوابة المستفيدين — ${tenant.ngo_name}</title>
<style>
  body { font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif; margin: 0; padding: 40px; color: #0f172a; background: #fff; text-align: center; }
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
    <h1 class="org">${tenant.ngo_name}</h1>
    <p class="lic">رقم الترخيص: ${tenant.license_number || "—"}</p>
    <p class="title">بوابة المستفيدين الرقمية</p>
    <p class="sub">امسح الرمز لتسجيل ملف جديد، الدخول للوحتك، متابعة حالة طلبك، أو استعراض أكواد استلام السلال والدفعات</p>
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
        <div className="flex items-center gap-2.5">
          <QrCode className="w-5 h-5 text-brand shrink-0" />
          <div>
            <h3 className="text-sm font-semibold text-ink">بوابة المستفيدين ورمز QR الخاص بالجهة</h3>
            <p className="text-xs text-ink-muted mt-0.5">
              رابط ثابت خاص بهذه الجهة لتسجيل المستفيدين ومتابعة ملفاتهم وأكواد الاستلام
            </p>
          </div>
        </div>
        <a
          href={`/ngo/${slug}/beneficiary`}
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
              <Button type="button" variant="secondary" size="sm" onClick={handleCopy}>
                {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "تم النسخ" : "نسخ الرابط"}</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => downloadQrPng(portalUrl, `yumnan-beneficiary-qr-${slug}.png`)}
            >
              <Download className="w-3.5 h-3.5" />
              <span>تنزيل رمز QR (PNG)</span>
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handlePrintPoster}>
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة ملصق للنشر والمقر</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Portal Identity & Open/Close Registration Toggle */}
      <form onSubmit={handleSave} className="space-y-4 text-xs">
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-control border border-line bg-surface-muted cursor-pointer">
          <div>
            <p className="font-semibold text-ink">فتح تسجيل المستفيدين الجدد من الرابط</p>
            <p className="text-ink-muted mt-0.5">عند الإيقاف يظهر للزائر أن التسجيل مغلق مؤقتاً مع استمرار دخول المسجلين</p>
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
            <label className="block font-medium text-ink-soft mb-1">العنوان الوطني التفصيلي (المدينة، الحي، الشارع)</label>
            <input
              value={form.national_address}
              onChange={(e) => setForm({ ...form, national_address: e.target.value })}
              placeholder="مثال: الرياض — حي العليا، طريق الملك فهد"
              className="w-full px-3 py-2 rounded-control border border-line bg-surface"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium text-ink-soft mb-1">رابط الموقع على الخريطة (خرائط قوقل)</label>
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
          <label className="block font-medium text-ink-soft mb-1">النبذة التعريفية للجهة في بوابة المستفيدين</label>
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
            <label className="block font-medium text-ink-soft mb-1">هاتف التواصل (10 أرقام)</label>
            <PhoneInput
              value={form.contact_phone}
              onChange={(val) => setForm({ ...form, contact_phone: val })}
              className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
            />
          </div>
          <div>
            <label className="block font-medium text-ink-soft mb-1">واتساب التواصل والإرسال</label>
            <input
              dir="ltr"
              value={form.whatsapp_sender_number}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D+/g, "").slice(0, 15);
                setForm({ ...form, whatsapp_sender_number: digits, contact_whatsapp: digits });
              }}
              placeholder="966510018156"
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

        {/* WhatsApp Gateway Configuration */}
        <div className="p-4 rounded-card bg-surface-muted border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-ink">
              <MessageCircle className="w-4 h-4 text-success" />
              <span>إعدادات إرسال رموز التحقق والإشعارات عبر واتساب</span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={form.whatsapp_enabled}
                onChange={(e) => setForm({ ...form, whatsapp_enabled: e.target.checked })}
                className="w-4 h-4 accent-brand"
              />
              <span>تفعيل الإرسال عبر واتساب</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-ink-soft mb-1">مزود الخدمة</label>
              <select
                value={form.whatsapp_provider}
                onChange={(e) => setForm({ ...form, whatsapp_provider: e.target.value })}
                className="w-full px-3 py-2 rounded-control border border-line bg-surface"
              >
                <option value="meta_cloud">WhatsApp Cloud API (Meta الرسمي)</option>
                <option value="custom_webhook">بوابة HTTP مخصصة</option>
              </select>
            </div>
            {form.whatsapp_provider === "meta_cloud" ? (
              <div>
                <label className="block font-medium text-ink-soft mb-1">Phone Number ID</label>
                <input
                  dir="ltr"
                  value={form.whatsapp_phone_number_id}
                  onChange={(e) => setForm({ ...form, whatsapp_phone_number_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
                />
              </div>
            ) : (
              <div>
                <label className="block font-medium text-ink-soft mb-1">رابط بوابة الإرسال (API URL)</label>
                <input
                  type="url"
                  dir="ltr"
                  value={form.whatsapp_api_url}
                  onChange={(e) => setForm({ ...form, whatsapp_api_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
                />
              </div>
            )}
            <div>
              <label className="block font-medium text-ink-soft mb-1">
                Access Token {tenant.whatsapp_access_token_set ? "(محفوظ — اتركه فارغاً للإبقاء)" : ""}
              </label>
              <input
                type="password"
                dir="ltr"
                value={form.whatsapp_access_token}
                onChange={(e) => setForm({ ...form, whatsapp_access_token: e.target.value })}
                className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
              />
            </div>
          </div>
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
            <span>{saving ? "جاري الحفظ..." : "حفظ إعدادات بوابة المستفيدين وواتساب"}</span>
          </Button>
        </div>
      </form>

      {/* WhatsApp Test & Delivery Status Log */}
      <div className="pt-4 border-t border-line space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-ink">سجل إرسال وتسليم رسائل واتساب ({waLogs.length})</h4>
          <div className="flex items-center gap-2">
            <input
              dir="ltr"
              value={waTestPhone}
              onChange={(e) => setWaTestPhone(e.target.value.replace(/\D+/g, "").slice(0, 15))}
              placeholder="9665XXXXXXXX"
              className="w-36 px-2.5 py-1.5 rounded-control border border-line bg-surface font-mono text-xs text-end"
            />
            <Button type="button" variant="secondary" size="sm" disabled={waBusy || !waTestPhone} onClick={handleSendWaTest}>
              <Send className="w-3.5 h-3.5" />
              <span>اختبار إرسال</span>
            </Button>
            <Button type="button" variant="secondary" size="icon" onClick={loadWaLogs} aria-label="تحديث السجل">
              <RefreshCw className={`w-3.5 h-3.5 ${loadingWaLogs ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {waFeedback && (
          <div
            className={`p-2.5 rounded-control border font-medium ${
              waFeedback.ok
                ? "bg-success-soft border-success/25 text-success"
                : "bg-danger-soft border-danger/25 text-danger"
            }`}
          >
            {waFeedback.text}
          </div>
        )}

        {waLogs.length === 0 ? (
          <p className="text-ink-muted py-3">لا توجد محاولات إرسال واتساب مسجلة بعد.</p>
        ) : (
          <div className="overflow-x-auto border border-line rounded-control">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-ink-muted">
                  <th className="py-2 px-3 text-start">المستلم</th>
                  <th className="py-2 px-3 text-start">المرسل</th>
                  <th className="py-2 px-3 text-start">الغرض</th>
                  <th className="py-2 px-3 text-start">الحالة</th>
                  <th className="py-2 px-3 text-start">السبب / التفاصيل</th>
                  <th className="py-2 px-3 text-end">إعادة إرسال</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {waLogs.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 px-3 font-mono" dir="ltr">{row.recipient_phone_masked}</td>
                    <td className="py-2 px-3 font-mono text-ink-muted" dir="ltr">{row.sender_number || "—"}</td>
                    <td className="py-2 px-3 text-ink-soft">{WA_PURPOSE_LABELS[row.purpose] || row.purpose}</td>
                    <td className="py-2 px-3">
                      <Badge
                        tone={
                          row.status === "delivered"
                            ? "success"
                            : row.status === "sent"
                            ? "brand"
                            : "danger"
                        }
                      >
                        {row.status === "delivered"
                          ? "تم التسليم"
                          : row.status === "sent"
                          ? "تم الإرسال"
                          : "فشل الإرسال"}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 text-ink-muted max-w-xs truncate" title={row.error_message || row.message_summary}>
                      {row.error_message || row.message_summary}
                    </td>
                    <td className="py-2 px-3 text-end">
                      {row.status === "failed" && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={waBusy}
                          onClick={() => handleResendWaLog(row.id)}
                        >
                          إعادة إرسال ({row.attempt_count})
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SurfaceCard>
  );
}
