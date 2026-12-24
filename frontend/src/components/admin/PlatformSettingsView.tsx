"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useLanguage } from "../../context/LanguageContext";
import { useBranding } from "../../context/BrandingContext";
import { API_BASE_URL, apiRequest } from "../../lib/api";
import { formatArabicDateTime } from "../../lib/formatDate";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button, buttonVariants } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { Tabs, type TabItem } from "../ui/Tabs";
import { cn } from "../../lib/cn";
import { useToast } from "../ui/ToastProvider";
import {
  Upload,
  RotateCcw,
  Save,
  Image as ImageIcon,
  Globe,
  RefreshCw,
  CheckCircle2,
  Mail,
  Search,
  CreditCard,
  Shield,
  Send,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";

type SettingsTab = "branding" | "mail" | "seo" | "saas" | "security";

interface ApiErrorLike {
  message?: string;
}

interface PlatformSettingsData {
  platform_name?: string;
  platform_tagline?: string;
  support_email?: string;
  support_phone?: string;
  logo_url: string;
  icon_url: string;
  favicon_url: string;
  og_image_url?: string;
  mail_mailer?: string;
  mail_host?: string;
  mail_port?: number | string;
  mail_encryption?: "tls" | "ssl" | "none";
  mail_username?: string;
  has_mail_password?: boolean;
  mail_from_address?: string;
  mail_from_name?: string;
  seo_title?: string;
  seo_description?: string;
  seo_keywords?: string;
  gtm_id?: string;
  google_analytics_id?: string;
  allow_public_registration?: boolean;
  default_trial_days?: number | string;
  payment_gateway?: string;
  default_currency?: string;
  vat_percentage?: number | string;
  maintenance_mode?: boolean;
  maintenance_message?: string;
  session_timeout_minutes?: number | string;
  require_email_verification?: boolean;
}

interface PlatformSettingsResponse {
  success?: boolean;
  message?: string;
  data?: PlatformSettingsData;
}

interface ToggleRowProps {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

function ToggleRow({ title, hint, checked, onChange }: ToggleRowProps) {
  return (
    <label className="flex items-center justify-between gap-4 p-4 rounded-control border border-line bg-surface-muted cursor-pointer">
      <div>
        <div className="text-sm font-semibold text-ink">{title}</div>
        <div className="text-2xs text-ink-muted mt-0.5">{hint}</div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-brand"
      />
    </label>
  );
}

function SectionHead({ title, hint, aside }: { title: string; hint?: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-5">
      <div>
        <h3 className="text-base font-bold text-ink">{title}</h3>
        {hint && <p className="text-xs text-ink-muted mt-0.5">{hint}</p>}
      </div>
      {aside}
    </div>
  );
}

export function PlatformSettingsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { branding, refreshBranding } = useBranding();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<SettingsTab>("branding");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Branding
  const [platformName, setPlatformName] = useState(branding.platform_name);
  const [platformTagline, setPlatformTagline] = useState(branding.platform_tagline);
  const [supportEmail, setSupportEmail] = useState(branding.support_email || "info@yumnan.com");
  const [supportPhone, setSupportPhone] = useState(branding.support_phone || "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [ogImageFile, setOgImageFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>(branding.logo_url);
  const [iconPreview, setIconPreview] = useState<string>(branding.icon_url);
  const [faviconPreview, setFaviconPreview] = useState<string>(branding.favicon_url);
  const [ogPreview, setOgPreview] = useState<string>("/og-image.png");

  // SMTP & Mail
  const [mailMailer, setMailMailer] = useState<"smtp" | "log">("smtp");
  const [mailHost, setMailHost] = useState("yumnan.com");
  const [mailPort, setMailPort] = useState("587");
  const [mailEncryption, setMailEncryption] = useState<"tls" | "ssl" | "none">("tls");
  const [mailUsername, setMailUsername] = useState("info@yumnan.com");
  const [mailPassword, setMailPassword] = useState("");
  const [hasMailPassword, setHasMailPassword] = useState(false);
  const [showMailPass, setShowMailPass] = useState(false);
  const [mailFromAddress, setMailFromAddress] = useState("info@yumnan.com");
  const [mailFromName, setMailFromName] = useState("منصة يُمنان");
  const [testEmailTo, setTestEmailTo] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  // SEO & Social
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [seoKeywords, setSeoKeywords] = useState("");
  const [gtmId, setGtmId] = useState("GTM-NWQ2BK6X");
  const [googleAnalyticsId, setGoogleAnalyticsId] = useState("");

  // SaaS & Billing
  const [allowPublicRegistration, setAllowPublicRegistration] = useState(true);
  const [defaultTrialDays, setDefaultTrialDays] = useState("14");
  const [paymentGateway, setPaymentGateway] = useState<"moyasar" | "sandbox">("moyasar");
  const [defaultCurrency, setDefaultCurrency] = useState("SAR");
  const [vatPercentage, setVatPercentage] = useState("15");

  // Security & Maintenance
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState("");
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState("120");
  const [requireEmailVerification, setRequireEmailVerification] = useState(true);
  const [emailLogs, setEmailLogs] = useState<Array<{
    id: number;
    recipient_email: string;
    subject: string;
    purpose: string;
    status: string;
    smtp_host: string | null;
    encryption: string | null;
    error_message: string | null;
    created_at: string;
  }>>([]);
  const [mailAuthStatus, setMailAuthStatus] = useState<{
    domain: string;
    spf_valid: boolean;
    spf_record: string | null;
    dkim_valid: boolean;
    dmarc_valid?: boolean;
    dmarc_record?: string | null;
    encryption: string;
    host: string;
    port: number | string;
  } | null>(null);

  const isArRef = useRef(isAr);
  useEffect(() => {
    isArRef.current = isAr;
  }, [isAr]);

  const applySettings = useCallback((d: PlatformSettingsData) => {
    setPlatformName(d.platform_name || "");
    setPlatformTagline(d.platform_tagline || "");
    setSupportEmail(d.support_email || "info@yumnan.com");
    setSupportPhone(d.support_phone || "");
    setLogoPreview(d.logo_url || "/yumnan-logo.png");
    setIconPreview(d.icon_url || "/yumnan-icon.png");
    setFaviconPreview(d.favicon_url || "/favicon.ico");
    setOgPreview(d.og_image_url || "/og-image.png");

    setMailMailer(d.mail_mailer === "log" ? "log" : "smtp");
    setMailHost(d.mail_host || "yumnan.com");
    setMailPort(String(d.mail_port ?? 587));
    setMailEncryption(d.mail_encryption || "tls");
    setMailUsername(d.mail_username || "info@yumnan.com");
    setHasMailPassword(Boolean(d.has_mail_password));
    setMailFromAddress(d.mail_from_address || "info@yumnan.com");
    setMailFromName(d.mail_from_name || "منصة يُمنان");

    setSeoTitle(d.seo_title || "");
    setSeoDescription(d.seo_description || "");
    setSeoKeywords(d.seo_keywords || "");
    setGtmId(d.gtm_id || "GTM-NWQ2BK6X");
    setGoogleAnalyticsId(d.google_analytics_id || "");

    setAllowPublicRegistration(Boolean(d.allow_public_registration ?? true));
    setDefaultTrialDays(String(d.default_trial_days ?? 14));
    setPaymentGateway(d.payment_gateway === "sandbox" ? "sandbox" : "moyasar");
    setDefaultCurrency(d.default_currency || "SAR");
    setVatPercentage(String(d.vat_percentage ?? 15));

    setMaintenanceMode(Boolean(d.maintenance_mode ?? false));
    setMaintenanceMessage(d.maintenance_message || "");
    setSessionTimeoutMinutes(String(d.session_timeout_minutes ?? 120));
    setRequireEmailVerification(Boolean(d.require_email_verification ?? true));
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/admin/platform-settings");
      if (res?.success && res?.data) {
        applySettings(res.data as PlatformSettingsData);
        if (Array.isArray(res.email_delivery_logs)) {
          setEmailLogs(res.email_delivery_logs);
        }
        if (res.mail_auth_status) {
          setMailAuthStatus(res.mail_auth_status);
        }
      }
    } catch {
      showToast(
        isArRef.current ? "تعذر تحميل الإعدادات" : "Failed to load platform settings",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [applySettings, showToast]);

  useEffect(() => {
    let active = true;
    apiRequest("/admin/platform-settings")
      .then((res) => {
        if (active && res?.success && res?.data) {
          applySettings(res.data as PlatformSettingsData);
          if (Array.isArray(res.email_delivery_logs)) {
            setEmailLogs(res.email_delivery_logs);
          }
          if (res.mail_auth_status) {
            setMailAuthStatus(res.mail_auth_status);
          }
        }
      })
      .catch(() => {
        if (active) {
          showToast(
            isArRef.current ? "تعذر تحميل الإعدادات" : "Failed to load platform settings",
            "error"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applySettings, showToast]);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (f: File | null) => void,
    previewSetter: (url: string) => void
  ) => {
    const file = e.target.files?.[0] || null;
    setter(file);
    if (file) {
      previewSetter(URL.createObjectURL(file));
    }
  };

  const submitForm = async (resetBranding = false) => {
    try {
      setSaving(true);
      const token =
        typeof window !== "undefined" ? localStorage.getItem("yumnan_token") : null;
      const formData = new FormData();

      // Branding
      formData.append("platform_name", platformName);
      formData.append("platform_tagline", platformTagline);
      formData.append("support_email", supportEmail);
      formData.append("support_phone", supportPhone);

      // SMTP
      formData.append("mail_mailer", mailMailer);
      formData.append("mail_host", mailHost);
      formData.append("mail_port", mailPort || "587");
      formData.append("mail_encryption", mailEncryption);
      formData.append("mail_username", mailUsername);
      if (mailPassword.trim()) {
        formData.append("mail_password", mailPassword.trim());
      }
      formData.append("mail_from_address", mailFromAddress);
      formData.append("mail_from_name", mailFromName);

      // SEO
      formData.append("seo_title", seoTitle);
      formData.append("seo_description", seoDescription);
      formData.append("seo_keywords", seoKeywords);
      formData.append("gtm_id", gtmId);
      formData.append("google_analytics_id", googleAnalyticsId);

      // SaaS
      formData.append("allow_public_registration", allowPublicRegistration ? "1" : "0");
      formData.append("default_trial_days", defaultTrialDays || "14");
      formData.append("payment_gateway", paymentGateway);
      formData.append("default_currency", defaultCurrency || "SAR");
      formData.append("vat_percentage", vatPercentage || "15");

      // Security
      formData.append("maintenance_mode", maintenanceMode ? "1" : "0");
      formData.append("maintenance_message", maintenanceMessage);
      formData.append("session_timeout_minutes", sessionTimeoutMinutes || "120");
      formData.append("require_email_verification", requireEmailVerification ? "1" : "0");

      if (resetBranding) {
        formData.append("reset_branding", "1");
      } else {
        if (logoFile) formData.append("logo", logoFile);
        if (iconFile) formData.append("icon", iconFile);
        if (faviconFile) formData.append("favicon", faviconFile);
        if (ogImageFile) formData.append("og_image", ogImageFile);
      }

      const res = await fetch(`${API_BASE_URL}/admin/platform-settings`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });

      const data: PlatformSettingsResponse = await res.json();
      if (!res.ok || !data?.success || !data.data) {
        throw new Error(data?.message || "Update failed");
      }

      setLogoFile(null);
      setIconFile(null);
      setFaviconFile(null);
      setOgImageFile(null);
      setMailPassword("");
      setHasMailPassword(Boolean(data.data.has_mail_password));
      setLogoPreview(data.data.logo_url || "/yumnan-logo.png");
      setIconPreview(data.data.icon_url || "/yumnan-icon.png");
      setFaviconPreview(data.data.favicon_url || "/favicon.ico");
      setOgPreview(data.data.og_image_url || "/og-image.png");

      await refreshBranding();
      showToast(
        isAr ? "تم حفظ الإعدادات" : "Platform settings saved to database",
        "success"
      );
    } catch (err) {
      showToast(
        (err as ApiErrorLike)?.message || (isAr ? "تعذر حفظ الإعدادات" : "Failed to save settings"),
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) {
      showToast(
        isAr ? "أدخل بريد المستلم" : "Enter recipient email address",
        "error"
      );
      return;
    }
    try {
      setSendingTest(true);
      const res = await apiRequest("/admin/platform-settings/test-email", {
        method: "POST",
        body: JSON.stringify({ to_email: testEmailTo.trim() }),
      });
      if (!res?.success) {
        throw new Error(res?.message || "Failed to send test email");
      }
      showToast(res.message, "success");
    } catch (err) {
      showToast(
        (err as ApiErrorLike)?.message || (isAr ? "تعذر إرسال الرسالة" : "Test email failed"),
        "error"
      );
    } finally {
      setSendingTest(false);
    }
  };


  const tabs: TabItem<SettingsTab>[] = [
    { id: "branding", label: isAr ? "الهوية" : "Branding", icon: ImageIcon },
    { id: "mail", label: isAr ? "البريد" : "Mail & SMTP", icon: Mail },
    { id: "seo", label: isAr ? "التسويق وSEO" : "SEO & Social", icon: Search },
    { id: "saas", label: isAr ? "الاشتراكات" : "SaaS & Billing", icon: CreditCard },
    { id: "security", label: isAr ? "الأمان والصيانة" : "Security & Maintenance", icon: Shield },
  ];

  const saveButton = (
    <div className="flex justify-end pt-5 mt-5 border-t border-line">
      <Button disabled={saving || loading} onClick={() => submitForm(false)}>
        {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        <span>{isAr ? "حفظ" : "Save"}</span>
      </Button>
    </div>
  );

  const pickerClass = buttonVariants({ variant: "secondary", size: "sm" });

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "إعدادات المنصة" : "Platform Settings"}
        subtitle={isAr ? "الهوية والبريد والاشتراكات والأمان" : "Branding, mail, billing and security"}
        actions={
          <Button
            variant="secondary"
            size="icon"
            onClick={handleRefresh}
            aria-label={isAr ? "تحديث البيانات" : "Refresh data"}
            title={isAr ? "تحديث البيانات" : "Refresh data"}
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          </Button>
        }
      />

      <Tabs items={tabs} value={activeTab} onChange={setActiveTab} />

      {activeTab === "branding" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <SurfaceCard>
              <SectionHead
                title={isAr ? "الشعار" : "Logo"}
                hint={isAr ? "يظهر في الرئيسية والدخول والشريط الجانبي." : "Shown on landing, login, and sidebar."}
                aside={
                  <Button variant="secondary" size="sm" disabled={saving} onClick={() => submitForm(true)}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isAr ? "استعادة الافتراضي" : "Reset Default"}</span>
                  </Button>
                }
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                <div className="p-5 rounded-control bg-surface border border-line flex flex-col items-center justify-center gap-2 min-h-30">
                  <Image
                    src={logoPreview || "/yumnan-logo.png"}
                    alt={platformName || (isAr ? "شعار المنصة" : "Platform logo")}
                    width={160}
                    height={56}
                    unoptimized
                    className="h-14 w-auto object-contain"
                  />
                  <span className="text-2xs text-ink-muted font-medium">{isAr ? "خلفية فاتحة" : "Light surface"}</span>
                </div>
                <div className="p-5 rounded-control bg-night border border-night-soft flex flex-col items-center justify-center gap-2 min-h-30">
                  <Image
                    src={logoPreview || "/yumnan-logo.png"}
                    alt={platformName || (isAr ? "شعار المنصة" : "Platform logo")}
                    width={160}
                    height={56}
                    unoptimized
                    className="h-14 w-auto object-contain brightness-0 invert"
                  />
                  <span className="text-2xs text-white/60 font-medium">{isAr ? "خلفية داكنة" : "Dark surface"}</span>
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 p-4 rounded-control border border-dashed border-line-strong bg-surface-muted hover:bg-brand/5 transition-colors cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-control bg-brand/10 text-brand flex items-center justify-center shrink-0">
                    <Upload className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ink">
                      {logoFile ? logoFile.name : isAr ? "رفع شعار جديد" : "Upload new logo"}
                    </div>
                    <div className="text-2xs text-ink-muted">
                      {isAr ? "PNG أو SVG شفاف · حتى 4 ميجابايت" : "Transparent PNG/SVG · Max 4 MB"}
                    </div>
                  </div>
                </div>
                <span className={pickerClass}>{isAr ? "استعراض" : "Browse"}</span>
                <input
                  type="file"
                  accept="image/png,image/svg+xml,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, setLogoFile, setLogoPreview)}
                />
              </label>
            </SurfaceCard>

            <SurfaceCard>
              <SectionHead
                title={isAr ? "الأيقونة وأيقونة المتصفح" : "Icon & Favicon"}
                hint={isAr ? "اختصار الجوال وتبويب المتصفح." : "Mobile shortcut and browser tab."}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-control border border-line bg-surface-muted space-y-3">
                  <div className="flex items-center gap-3">
                    <Image
                      src={iconPreview || "/yumnan-icon.png"}
                      alt={isAr ? "أيقونة الاختصار" : "App Icon"}
                      width={48}
                      height={48}
                      unoptimized
                      className="w-12 h-12 rounded-control border border-line bg-surface object-contain p-1"
                    />
                    <div>
                      <div className="text-sm font-semibold text-ink">{isAr ? "أيقونة الاختصار" : "Shortcut Icon"}</div>
                      <div className="text-2xs text-ink-muted">PNG 512×512</div>
                    </div>
                  </div>
                  <label className={cn(pickerClass, "cursor-pointer")}>
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{iconFile ? iconFile.name : isAr ? "تغيير الأيقونة" : "Change Icon"}</span>
                    <input
                      type="file"
                      accept="image/png,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, setIconFile, setIconPreview)}
                    />
                  </label>
                </div>

                <div className="p-4 rounded-control border border-line bg-surface-muted space-y-3">
                  <div className="flex items-center gap-3">
                    <Image
                      src={faviconPreview || "/favicon.ico"}
                      alt={isAr ? "أيقونة المتصفح" : "Favicon"}
                      width={48}
                      height={48}
                      unoptimized
                      className="w-12 h-12 rounded-control border border-line bg-surface object-contain p-2"
                    />
                    <div>
                      <div className="text-sm font-semibold text-ink">{isAr ? "أيقونة المتصفح" : "Favicon"}</div>
                      <div className="text-2xs text-ink-muted">ICO / PNG 32×32</div>
                    </div>
                  </div>
                  <label className={cn(pickerClass, "cursor-pointer")}>
                    <Globe className="w-3.5 h-3.5" />
                    <span>{faviconFile ? faviconFile.name : isAr ? "تغيير أيقونة المتصفح" : "Change Favicon"}</span>
                    <input
                      type="file"
                      accept=".ico,image/png,image/svg+xml"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, setFaviconFile, setFaviconPreview)}
                    />
                  </label>
                </div>
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <SectionHead title={isAr ? "بيانات المنصة" : "Platform Details"} />
            <div className="space-y-4">
              <Field label={isAr ? "اسم المنصة" : "Platform Name"}>
                <Input type="text" value={platformName} onChange={(e) => setPlatformName(e.target.value)} />
              </Field>
              <Field label={isAr ? "الوصف التعريفي" : "Tagline"}>
                <Input type="text" value={platformTagline} onChange={(e) => setPlatformTagline(e.target.value)} />
              </Field>
              <Field label={isAr ? "بريد الدعم" : "Support Email"}>
                <Input type="email" dir="ltr" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} />
              </Field>
              <Field label={isAr ? "هاتف الدعم" : "Support Phone"}>
                <Input type="text" dir="ltr" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} />
              </Field>
            </div>
            {saveButton}
          </SurfaceCard>
        </div>
      )}

      {activeTab === "mail" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SurfaceCard>
              <SectionHead
                title={isAr ? "خادم البريد الصادر" : "Outgoing Mail Server"}
                hint={isAr ? "لرموز التحقق وإعادة التعيين وإشعارات الجمعيات." : "For OTPs, verification, and organization alerts."}
                aside={
                  hasMailPassword ? (
                    <Badge tone="success">
                      <Lock className="w-3 h-3" />
                      {isAr ? "كلمة المرور محفوظة" : "Password saved"}
                    </Badge>
                  ) : undefined
                }
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={isAr ? "محرك الإرسال" : "Mail Driver"}>
                  <Select value={mailMailer} onChange={(e) => setMailMailer(e.target.value as "smtp" | "log")}>
                    <option value="smtp">{isAr ? "SMTP (إرسال فعلي)" : "SMTP (live)"}</option>
                    <option value="log">{isAr ? "سجل محلي (اختبار)" : "Local log (test)"}</option>
                  </Select>
                </Field>
                <Field label={isAr ? "الخادم" : "SMTP Server"}>
                  <Input type="text" dir="ltr" value={mailHost} onChange={(e) => setMailHost(e.target.value)} className="font-mono" />
                </Field>
                <Field label={isAr ? "المنفذ" : "SMTP Port"}>
                  <Select value={mailPort} onChange={(e) => setMailPort(e.target.value)} className="font-mono">
                    <option value="587">{isAr ? "587 (STARTTLS، موصى به)" : "587 (STARTTLS, recommended)"}</option>
                    <option value="465">465 (SSL/TLS)</option>
                    <option value="25">{isAr ? "25 (بدون تشفير)" : "25 (Plain)"}</option>
                  </Select>
                </Field>
                <Field label={isAr ? "التشفير" : "Encryption"}>
                  <Select value={mailEncryption} onChange={(e) => setMailEncryption(e.target.value as "tls" | "ssl" | "none")}>
                    <option value="tls">{isAr ? "تشفير STARTTLS" : "STARTTLS"}</option>
                    <option value="ssl">{isAr ? "تشفير SSL / SMTPS" : "SSL / SMTPS"}</option>
                    <option value="none">{isAr ? "بدون تشفير" : "None"}</option>
                  </Select>
                </Field>
                <Field label={isAr ? "اسم المستخدم" : "SMTP Username"}>
                  <Input type="text" dir="ltr" value={mailUsername} onChange={(e) => setMailUsername(e.target.value)} className="font-mono" />
                </Field>
                <Field
                  label={isAr ? "كلمة المرور" : "SMTP Password"}
                  hint={hasMailPassword ? (isAr ? "اتركه فارغاً للإبقاء على الحالية." : "Leave empty to keep current.") : undefined}
                >
                  <div className="relative">
                    <Input
                      type={showMailPass ? "text" : "password"}
                      dir="ltr"
                      value={mailPassword}
                      onChange={(e) => setMailPassword(e.target.value)}
                      placeholder={hasMailPassword ? "••••••••••••" : ""}
                      className="font-mono pe-10"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={isAr ? "إظهار كلمة المرور" : "Toggle password"}
                      onClick={() => setShowMailPass((p) => !p)}
                      className="absolute end-1 top-1/2 -translate-y-1/2 h-8 w-8 text-ink-muted hover:text-ink"
                    >
                      {showMailPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>
                </Field>
                <Field label={isAr ? "بريد المرسل" : "From Address"}>
                  <Input type="email" dir="ltr" value={mailFromAddress} onChange={(e) => setMailFromAddress(e.target.value)} className="font-mono" />
                </Field>
                <Field label={isAr ? "اسم المرسل" : "From Name"}>
                  <Input type="text" value={mailFromName} onChange={(e) => setMailFromName(e.target.value)} />
                </Field>
              </div>
              {saveButton}
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <SectionHead
              title={isAr ? "اختبار الإرسال" : "Send Test Email"}
              hint={isAr ? "احفظ الإعدادات أولاً ثم أرسل رسالة تجريبية." : "Save settings first, then send a test."}
            />
            <div className="space-y-3">
              <Field label={isAr ? "بريد المستلم" : "Recipient Email"}>
                <Input type="email" dir="ltr" value={testEmailTo} onChange={(e) => setTestEmailTo(e.target.value)} className="font-mono" />
              </Field>
              <Button variant="accent" className="w-full" disabled={sendingTest} onClick={handleSendTestEmail}>
                {sendingTest ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{isAr ? "إرسال رسالة اختبار" : "Send Test Email"}</span>
              </Button>
            </div>
          </SurfaceCard>

          <div className="lg:col-span-3">
            <SurfaceCard className="space-y-4">
              {mailAuthStatus && (
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-control bg-surface-muted border border-line text-xs">
                  <span className="font-bold text-ink">{isAr ? "توثيق النطاق والتشفير:" : "Domain Auth & TLS:"}</span>
                  <span className={`px-2 py-0.5 rounded font-mono font-bold ${mailAuthStatus.spf_valid ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-800"}`}>
                    SPF: {mailAuthStatus.spf_valid ? (isAr ? "موثّق ✓" : "Verified ✓") : (isAr ? "غير مضبوط" : "Missing")}
                  </span>
                  <span className={`px-2 py-0.5 rounded font-mono font-bold ${mailAuthStatus.dkim_valid ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-800"}`}>
                    DKIM: {mailAuthStatus.dkim_valid ? (isAr ? "موثّق ✓" : "Verified ✓") : (isAr ? "غير مضبوط" : "Missing")}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-mono font-bold ${mailAuthStatus.dmarc_valid ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-800"}`}
                    title={mailAuthStatus.dmarc_record || undefined}
                  >
                    DMARC:{" "}
                    {mailAuthStatus.dmarc_valid
                      ? `${isAr ? "موثّق ✓" : "Verified ✓"}${
                          mailAuthStatus.dmarc_record?.includes("p=reject")
                            ? " (p=reject)"
                            : mailAuthStatus.dmarc_record?.includes("p=quarantine")
                            ? " (p=quarantine)"
                            : ""
                        }`
                      : isAr
                      ? "غير مضبوط"
                      : "Missing"}
                  </span>
                  <span className="px-2 py-0.5 rounded font-mono font-bold bg-sky-100 text-sky-900">
                    SMTP: {mailAuthStatus.host}:{mailAuthStatus.port} ({mailAuthStatus.encryption})
                  </span>
                </div>
              )}
              <SectionHead
                title={isAr ? "سجل تسليم البريد" : "Email Delivery Log"}
                hint={isAr ? "آخر 25 محاولة إرسال مع حالة التشفير." : "Latest 25 delivery attempts with encryption status."}
              />
              {emailLogs.length === 0 ? (
                <p className="text-xs text-ink-muted py-4 text-center">
                  {isAr ? "لا توجد محاولات إرسال مسجلة بعد. أرسل رسالة اختبار أعلاه للتحقق." : "No email delivery logs yet."}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-line bg-surface-muted/60 text-ink-muted font-semibold">
                        <th className="py-2 px-3 text-start">{isAr ? "المستلم" : "Recipient"}</th>
                        <th className="py-2 px-3 text-start">{isAr ? "الغرض" : "Purpose"}</th>
                        <th className="py-2 px-3 text-start">{isAr ? "الخادم / التشفير" : "Host / TLS"}</th>
                        <th className="py-2 px-3 text-start">{isAr ? "الحالة" : "Status"}</th>
                        <th className="py-2 px-3 text-start">{isAr ? "التوقيت" : "Time"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {emailLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 px-3 font-mono">{log.recipient_email}</td>
                          <td className="py-2 px-3">{log.purpose === "invite" ? (isAr ? "دعوة مستخدم" : "Invite") : (isAr ? "اختبار SMTP" : "SMTP Test")}</td>
                          <td className="py-2 px-3 font-mono text-ink-soft">
                            {log.smtp_host || "—"} ({log.encryption || "none"})
                          </td>
                          <td className="py-2 px-3">
                            <span className={log.status === "sent" ? "text-emerald-700 font-bold" : "text-rose-700 font-bold"}>
                              {log.status === "sent" ? (isAr ? "تم الإرسال" : "Sent") : (isAr ? "فشل" : "Failed")}
                            </span>
                            {log.error_message && (
                              <span className="block text-[10px] text-rose-600 truncate max-w-xs">{log.error_message}</span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono text-ink-muted">{formatArabicDateTime(log.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SurfaceCard>
          </div>
        </div>
      )}

      {activeTab === "seo" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SurfaceCard>
              <SectionHead title={isAr ? "محركات البحث والمشاركة" : "SEO & OpenGraph"} />
              <div className="space-y-4">
                <Field
                  label={isAr ? "العنوان التسويقي" : "SEO Title"}
                  hint={isAr ? "عنوان الصفحة في البحث والمشاركة." : "title / og:title"}
                >
                  <Input type="text" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
                </Field>
                <Field
                  label={isAr ? "الوصف التسويقي" : "Meta Description"}
                  hint={isAr ? "وصف مختصر يظهر في نتائج البحث." : "description / og:description"}
                >
                  <Textarea rows={3} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
                </Field>
                <Field label={isAr ? "الكلمات المفتاحية" : "SEO Keywords"} hint={isAr ? "افصل بينها بفاصلة." : "Comma separated."}>
                  <Textarea rows={2} value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label={isAr ? "معرف Tag Manager" : "Google Tag Manager ID"}>
                    <Input type="text" dir="ltr" value={gtmId} onChange={(e) => setGtmId(e.target.value)} className="font-mono" />
                  </Field>
                  <Field label={isAr ? "معرف Analytics (GA4)" : "Google Analytics ID (GA4)"}>
                    <Input type="text" dir="ltr" value={googleAnalyticsId} onChange={(e) => setGoogleAnalyticsId(e.target.value)} className="font-mono" />
                  </Field>
                </div>
              </div>
              {saveButton}
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <SectionHead
              title={isAr ? "بطاقة المشاركة" : "Social Share Card"}
              hint={isAr ? "تظهر عند مشاركة الرابط · 1200×630" : "Shown when sharing the link · 1200×630"}
            />
            <div className="rounded-control overflow-hidden border border-line bg-surface-muted mb-4">
              <Image
                src={ogPreview || "/og-image.png"}
                alt={isAr ? "معاينة بطاقة المشاركة" : "OG Preview"}
                width={1200}
                height={630}
                unoptimized
                className="w-full aspect-1200/630 object-cover"
              />
              <div className="p-3 bg-surface border-t border-line">
                <div className="text-xs font-bold text-ink line-clamp-1">{seoTitle || platformName}</div>
                <div className="text-2xs text-ink-muted line-clamp-2 mt-0.5">{seoDescription}</div>
              </div>
            </div>
            <label className={cn(pickerClass, "w-full cursor-pointer")}>
              <Upload className="w-3.5 h-3.5" />
              <span>{ogImageFile ? ogImageFile.name : isAr ? "رفع صورة جديدة" : "Upload New OG Image"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleFileChange(e, setOgImageFile, setOgPreview)}
              />
            </label>
          </SurfaceCard>
        </div>
      )}

      {activeTab === "saas" && (
        <SurfaceCard>
          <SectionHead title={isAr ? "الاشتراكات والتشغيل" : "SaaS & Subscriptions"} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ToggleRow
              title={isAr ? "طلبات تسجيل الجمعيات" : "Public Organization Requests"}
              hint={isAr ? "يفعّل نموذج الطلب في الصفحة الرئيسية." : "Enables the request form on the landing page."}
              checked={allowPublicRegistration}
              onChange={setAllowPublicRegistration}
            />
            <Field label={isAr ? "الفترة التجريبية (أيام)" : "Default Trial (Days)"}>
              <Input type="number" min="0" max="365" value={defaultTrialDays} onChange={(e) => setDefaultTrialDays(e.target.value)} className="font-mono" />
            </Field>
            <Field
              label={isAr ? "بوابة الدفع الإلكتروني" : "Online Payment Gateway"}
              hint={isAr ? "معطّلة حالياً لأن المنصة في الوضع التشغيلي فقط." : "Disabled while the platform operates in operational-only mode."}
            >
              <Input
                type="text"
                disabled
                value={isAr ? "غير مفعّلة (الوضع التشغيلي فقط)" : "Disabled (Operational mode only)"}
                className="bg-surface-muted text-ink-muted cursor-not-allowed"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={isAr ? "العملة" : "Currency"}>
                <Input type="text" dir="ltr" value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value)} className="font-mono" />
              </Field>
              <Field label={isAr ? "ضريبة القيمة المضافة (%)" : "VAT (%)"}>
                <Input type="number" step="0.5" min="0" max="100" value={vatPercentage} onChange={(e) => setVatPercentage(e.target.value)} className="font-mono" />
              </Field>
            </div>
          </div>
          {saveButton}
        </SurfaceCard>
      )}

      {activeTab === "security" && (
        <SurfaceCard>
          <SectionHead title={isAr ? "الأمان والصيانة" : "Security & Maintenance"} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ToggleRow
              title={isAr ? "وضع الصيانة" : "Maintenance Mode"}
              hint={isAr ? "يعرض تنبيه الصيانة أثناء التحديثات." : "Shows a notice during upgrades."}
              checked={maintenanceMode}
              onChange={setMaintenanceMode}
            />
            <ToggleRow
              title={isAr ? "إلزام تأكيد البريد" : "Require Email Verification"}
              hint={isAr ? "رمز تحقق عند تفعيل الحسابات الجديدة." : "OTP check for new accounts."}
              checked={requireEmailVerification}
              onChange={setRequireEmailVerification}
            />
            <Field
              label={isAr ? "انتهاء الجلسة (دقائق)" : "Session Timeout (Minutes)"}
              hint={isAr ? "من 15 إلى 1440 دقيقة." : "15 to 1440 minutes."}
            >
              <Input type="number" min="15" max="1440" value={sessionTimeoutMinutes} onChange={(e) => setSessionTimeoutMinutes(e.target.value)} className="font-mono" />
            </Field>
            <Field
              label={isAr ? "رسالة الصيانة" : "Maintenance Message"}
              hint={isAr ? "تظهر للزوار عند تفعيل وضع الصيانة." : "Shown to visitors during maintenance."}
            >
              <Input type="text" value={maintenanceMessage} onChange={(e) => setMaintenanceMessage(e.target.value)} />
            </Field>
          </div>

          <div className="flex items-center gap-2 pt-5 mt-5 border-t border-line text-2xs text-success">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {isAr ? "الإعدادات وكلمات مرور SMTP تُحفظ مشفّرة وتُطبّق فوراً." : "Settings and SMTP credentials are encrypted and applied immediately."}
            </span>
          </div>
          {saveButton}
        </SurfaceCard>
      )}
    </div>
  );
}
