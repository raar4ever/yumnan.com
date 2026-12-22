"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useBranding } from "../../context/BrandingContext";
import { API_BASE_URL, apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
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
  const [mailFromName, setMailFromName] = useState("منصة يمنان");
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

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/platform-settings");
      if (res?.success && res?.data) {
        const d = res.data;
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
        setMailFromName(d.mail_from_name || "منصة يمنان");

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
      }
    } catch {
      showToast(
        isAr ? "تعذر تحميل إعدادات المنصة" : "Failed to load platform settings",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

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

      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Update failed");
      }

      setLogoFile(null);
      setIconFile(null);
      setFaviconFile(null);
      setOgImageFile(null);
      setMailPassword("");
      setHasMailPassword(Boolean(data.data.has_mail_password));
      setLogoPreview(data.data.logo_url);
      setIconPreview(data.data.icon_url);
      setFaviconPreview(data.data.favicon_url);
      setOgPreview(data.data.og_image_url || "/og-image.png");

      await refreshBranding();
      showToast(
        isAr ? "تم حفظ جميع إعدادات المنصة في قاعدة البيانات" : "Platform settings saved to database",
        "success"
      );
    } catch (err: any) {
      showToast(
        err?.message || (isAr ? "تعذر حفظ الإعدادات" : "Failed to save settings"),
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) {
      showToast(
        isAr ? "أدخل البريد الإلكتروني المستلم للاختبار" : "Enter recipient email address",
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
    } catch (err: any) {
      showToast(
        err?.message || (isAr ? "فشل إرسال البريد التجريبي" : "Test email failed"),
        "error"
      );
    } finally {
      setSendingTest(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[360px] flex items-center justify-center">
        <RefreshCw className="w-7 h-7 text-[#1A365D] animate-spin" />
      </div>
    );
  }

  const tabs: { id: SettingsTab; label: string; icon: React.ElementType }[] = [
    { id: "branding", label: isAr ? "الهوية والشعار" : "Branding", icon: ImageIcon },
    { id: "mail", label: isAr ? "إعدادات البريد (SMTP)" : "Mail & SMTP", icon: Mail },
    { id: "seo", label: isAr ? "التسويق و SEO" : "SEO & Social", icon: Search },
    { id: "saas", label: isAr ? "الاشتراكات والتشغيل" : "SaaS & Billing", icon: CreditCard },
    { id: "security", label: isAr ? "الأمان والصيانة" : "Security & Maintenance", icon: Shield },
  ];

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1A365D]/15 focus:border-[#1A365D]";

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "إعدادات المنصة المركزية" : "Central SaaS Platform Settings"}
        subtitle={
          isAr
            ? "تحكم كامل بالهوية، خادم البريد SMTP، التسويق والـ SEO، الاشتراكات، والأمان — محفوظة في قاعدة البيانات."
            : "Manage branding, SMTP mail server, SEO, SaaS billing, and security directly from the database."
        }
        actions={
          <div className="flex items-center gap-2">
            {activeTab === "branding" && (
              <button
                type="button"
                disabled={saving}
                onClick={() => submitForm(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? "استعادة الافتراضي" : "Reset Default"}</span>
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => submitForm(false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{isAr ? "حفظ الإعدادات" : "Save Settings"}</span>
            </button>
          </div>
        }
      />

      {/* Unified Horizontal Pill Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white rounded-2xl border border-zinc-200/80 shadow-2xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? "bg-[#1A365D] text-white shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BRANDING */}
      {activeTab === "branding" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <SurfaceCard>
              <div className="mb-4">
                <h3 className="text-sm font-bold text-zinc-900">
                  {isAr ? "الشعار الرسمي للمنصة (Wordmark)" : "Platform Official Logo"}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {isAr
                    ? "يُعرض تلقائياً في الصفحة الرئيسية، الدخول، الشريط الجانبي، وبوابات الجمعيات دون تكرار الاسم."
                    : "Displayed automatically across landing, login, sidebar, and NGO portals."}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                <div className="p-5 rounded-xl bg-white border border-zinc-200 flex flex-col items-center justify-center gap-2 min-h-[120px]">
                  <img src={logoPreview} alt={platformName} className="h-14 w-auto object-contain" />
                  <span className="text-[11px] text-zinc-500 font-medium">
                    {isAr ? "خلفية فاتحة" : "Light surface"}
                  </span>
                </div>
                <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800 flex flex-col items-center justify-center gap-2 min-h-[120px]">
                  <img
                    src={logoPreview}
                    alt={platformName}
                    className="h-14 w-auto object-contain brightness-0 invert"
                  />
                  <span className="text-[11px] text-slate-400 font-medium">
                    {isAr ? "خلفية داكنة" : "Dark surface"}
                  </span>
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 hover:bg-zinc-100/70 transition-colors cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1A365D]/10 text-[#1A365D] flex items-center justify-center shrink-0">
                    <Upload className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-zinc-900">
                      {logoFile ? logoFile.name : isAr ? "رفع شعار جديد (PNG / SVG شفاف)" : "Upload new logo"}
                    </div>
                    <div className="text-[11px] text-zinc-500">{isAr ? "الحد الأقصى 4 ميجابايت" : "Max 4 MB"}</div>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-700">
                  {isAr ? "استعراض" : "Browse"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/svg+xml,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, setLogoFile, setLogoPreview)}
                />
              </label>
            </SurfaceCard>

            <SurfaceCard>
              <div className="mb-4">
                <h3 className="text-sm font-bold text-zinc-900">
                  {isAr ? "أيقونة المنصة و Favicon" : "App Icon & Favicon"}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {isAr
                    ? "تُستخدم كاختصار على الجوال، تبويب المتصفح، والقائمة الجانبية المصغّرة."
                    : "Used for mobile shortcut, browser favicon, and collapsed sidebar."}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/60 space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={iconPreview}
                      alt="App Icon"
                      className="w-12 h-12 rounded-xl border border-zinc-200 bg-white object-contain p-1"
                    />
                    <div>
                      <div className="text-xs font-bold text-zinc-900">
                        {isAr ? "أيقونة الاختصار" : "Shortcut Icon"}
                      </div>
                      <div className="text-[11px] text-zinc-500">PNG 512×512</div>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer">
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

                <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/60 space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={faviconPreview}
                      alt="Favicon"
                      className="w-12 h-12 rounded-xl border border-zinc-200 bg-white object-contain p-2"
                    />
                    <div>
                      <div className="text-xs font-bold text-zinc-900">Favicon</div>
                      <div className="text-[11px] text-zinc-500">ICO / PNG 32×32</div>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer">
                    <Globe className="w-3.5 h-3.5" />
                    <span>{faviconFile ? faviconFile.name : isAr ? "تغيير Favicon" : "Change Favicon"}</span>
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
            <h3 className="text-sm font-bold text-zinc-900 mb-4">
              {isAr ? "بيانات المنصة والتواصل" : "Platform Details"}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "اسم المنصة" : "Platform Name"}
                </label>
                <input type="text" value={platformName} onChange={(e) => setPlatformName(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "الوصف التعريفي" : "Tagline"}
                </label>
                <input type="text" value={platformTagline} onChange={(e) => setPlatformTagline(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "بريد الدعم الرسمي" : "Support Email"}
                </label>
                <input type="email" dir="ltr" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "رقم الدعم الفني" : "Support Phone"}
                </label>
                <input type="text" dir="ltr" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} className={inputClass} />
              </div>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 2: SMTP & MAIL */}
      {activeTab === "mail" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SurfaceCard>
              <div className="flex items-center justify-between gap-2 mb-5">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    {isAr ? "إعدادات خادم البريد الصادر (SMTP)" : "Outgoing Mail Server (SMTP)"}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {isAr
                      ? "تُستخدم لإرسال رموز إعادة تعيين كلمة المرور، التحقق، وإشعارات الجمعيات."
                      : "Used for password reset OTPs, verification, and organization alerts."}
                  </p>
                </div>
                {hasMailPassword && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                    <Lock className="w-3 h-3" />
                    {isAr ? "كلمة المرور محفوظة ومشفّرة" : "Password Encrypted"}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "محرك الإرسال" : "Mail Driver"}
                  </label>
                  <select
                    value={mailMailer}
                    onChange={(e) => setMailMailer(e.target.value as "smtp" | "log")}
                    className={inputClass}
                  >
                    <option value="smtp">SMTP (إرسال فعلي)</option>
                    <option value="log">Log (سجل اختباري محلي)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "خادم SMTP (Host)" : "SMTP Server"}
                  </label>
                  <input type="text" dir="ltr" value={mailHost} onChange={(e) => setMailHost(e.target.value)} className={`${inputClass} font-mono`} />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "المنفذ (Port)" : "SMTP Port"}
                  </label>
                  <select value={mailPort} onChange={(e) => setMailPort(e.target.value)} className={`${inputClass} font-mono`}>
                    <option value="587">587 (STARTTLS — موصى به)</option>
                    <option value="465">465 (SSL/TLS)</option>
                    <option value="25">25 (Plain)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "بروتوكول التشفير" : "Security / Encryption"}
                  </label>
                  <select
                    value={mailEncryption}
                    onChange={(e) => setMailEncryption(e.target.value as "tls" | "ssl" | "none")}
                    className={inputClass}
                  >
                    <option value="tls">STARTTLS (TLS)</option>
                    <option value="ssl">SSL / SMTPS</option>
                    <option value="none">بدون تشفير (None)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "اسم المستخدم (البريد)" : "SMTP Username"}
                  </label>
                  <input type="text" dir="ltr" value={mailUsername} onChange={(e) => setMailUsername(e.target.value)} className={`${inputClass} font-mono`} />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "كلمة مرور البريد" : "SMTP Password"}
                  </label>
                  <div className="relative">
                    <input
                      type={showMailPass ? "text" : "password"}
                      dir="ltr"
                      value={mailPassword}
                      onChange={(e) => setMailPassword(e.target.value)}
                      placeholder={hasMailPassword ? "••••••••••••" : ""}
                      className={`${inputClass} font-mono pe-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowMailPass((p) => !p)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {showMailPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "عنوان المرسل (From Email)" : "From Address"}
                  </label>
                  <input type="email" dir="ltr" value={mailFromAddress} onChange={(e) => setMailFromAddress(e.target.value)} className={`${inputClass} font-mono`} />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "اسم المرسل (From Name)" : "From Name"}
                  </label>
                  <input type="text" value={mailFromName} onChange={(e) => setMailFromName(e.target.value)} className={inputClass} />
                </div>
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-2">
              {isAr ? "اختبار إرسال البريد" : "Send Test Email"}
            </h3>
            <p className="text-xs text-zinc-500 mb-4 leading-relaxed">
              {isAr
                ? "احفظ إعدادات SMTP أولاً، ثم أرسل رسالة تجريبية للتحقق من نجاح الاتصال والوصول."
                : "Save SMTP settings first, then send a live test email to verify delivery."}
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "البريد المستلم للاختبار" : "Recipient Email"}
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <button
                type="button"
                disabled={sendingTest}
                onClick={handleSendTestEmail}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {sendingTest ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{isAr ? "إرسال رسالة اختبار الآن" : "Send Test Email"}</span>
              </button>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 3: SEO & SOCIAL */}
      {activeTab === "seo" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SurfaceCard>
              <h3 className="text-sm font-bold text-zinc-900 mb-4">
                {isAr ? "بيانات محركات البحث والمشاركة (SEO & OpenGraph)" : "SEO & OpenGraph Metadata"}
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "العنوان التسويقي (Title / og:title)" : "Marketing SEO Title"}
                  </label>
                  <input type="text" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "الوصف التسويقي (Description / og:description)" : "Meta Description"}
                  </label>
                  <textarea
                    rows={3}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {isAr ? "الكلمات المفتاحية (مفصولة بفاصلة)" : "SEO Keywords"}
                  </label>
                  <textarea
                    rows={2}
                    value={seoKeywords}
                    onChange={(e) => setSeoKeywords(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      {isAr ? "معرف Google Tag Manager (GTM)" : "Google Tag Manager ID (GTM)"}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={gtmId}
                      onChange={(e) => setGtmId(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      {isAr ? "معرف تحليلات Google Analytics (GA4)" : "Google Analytics ID (GA4)"}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={googleAnalyticsId}
                      onChange={(e) => setGoogleAnalyticsId(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-2">
              {isAr ? "بطاقة المشاركة (واتساب / X)" : "Social Share Card (1200×630)"}
            </h3>
            <p className="text-xs text-zinc-500 mb-4">
              {isAr ? "تظهر عند لصق رابط المنصة في واتساب وتيليجرام ومنصة X." : "Displayed when sharing yumnan.com on WhatsApp, Telegram, or X."}
            </p>
            <div className="rounded-xl overflow-hidden border border-zinc-200 bg-zinc-50 mb-4">
              <img src={ogPreview} alt="OG Preview" className="w-full aspect-[1200/630] object-cover" />
              <div className="p-3 bg-white border-t border-zinc-100">
                <div className="text-xs font-bold text-zinc-900 line-clamp-1">{seoTitle || platformName}</div>
                <div className="text-[11px] text-zinc-500 line-clamp-2 mt-0.5">{seoDescription}</div>
              </div>
            </div>
            <label className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{ogImageFile ? ogImageFile.name : isAr ? "رفع صورة مشاركة جديدة" : "Upload New OG Image"}</span>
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

      {/* TAB 4: SAAS & SUBSCRIPTIONS */}
      {activeTab === "saas" && (
        <SurfaceCard>
          <h3 className="text-sm font-bold text-zinc-900 mb-5">
            {isAr ? "إعدادات الاشتراكات والتشغيل (SaaS)" : "SaaS Operations & Subscriptions"}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-zinc-200 bg-zinc-50/50 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-zinc-900">
                  {isAr ? "السماح بطلبات تسجيل الجمعيات الجديدة" : "Allow Public Organization Requests"}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {isAr ? "تفعيل نموذج طلب الاشتراك في الصفحة الرئيسية." : "Enable onboarding request form on landing page."}
                </div>
              </div>
              <input
                type="checkbox"
                checked={allowPublicRegistration}
                onChange={(e) => setAllowPublicRegistration(e.target.checked)}
                className="w-4 h-4 accent-[#1A365D]"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {isAr ? "المدة التجريبية الافتراضية (بالأيام)" : "Default Trial Period (Days)"}
              </label>
              <input type="number" min="0" max="365" value={defaultTrialDays} onChange={(e) => setDefaultTrialDays(e.target.value)} className={`${inputClass} font-mono`} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {isAr ? "بوابة الدفع الإلكتروني الافتراضية" : "Default Payment Gateway"}
              </label>
              <select
                value={paymentGateway}
                onChange={(e) => setPaymentGateway(e.target.value as "moyasar" | "sandbox")}
                className={inputClass}
              >
                <option value="moyasar">Moyasar (مدى / Apple Pay / بطاقات)</option>
                <option value="sandbox">Sandbox (وضع اختباري)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "العملة الافتراضية" : "Currency"}
                </label>
                <input type="text" dir="ltr" value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "ضريبة القيمة المضافة (%)" : "VAT (%)"}
                </label>
                <input type="number" step="0.5" min="0" max="100" value={vatPercentage} onChange={(e) => setVatPercentage(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* TAB 5: SECURITY & MAINTENANCE */}
      {activeTab === "security" && (
        <SurfaceCard>
          <h3 className="text-sm font-bold text-zinc-900 mb-5">
            {isAr ? "الأمان ووضع الصيانة" : "Security & Maintenance Mode"}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-zinc-200 bg-zinc-50/50 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-zinc-900">
                  {isAr ? "تفعيل وضع الصيانة للمنصة" : "Enable Maintenance Mode"}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {isAr ? "إظهار تنبيه الصيانة للجمعيات أثناء التحديثات الكبرى." : "Display maintenance notice during major upgrades."}
                </div>
              </div>
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="w-4 h-4 accent-[#1A365D]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-zinc-200 bg-zinc-50/50 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-zinc-900">
                  {isAr ? "إلزام التحقق من البريد الإلكتروني" : "Require Email Verification"}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  {isAr ? "التحقق عبر SMTP عند تفعيل الحسابات الجديدة." : "Require email OTP verification for new accounts."}
                </div>
              </div>
              <input
                type="checkbox"
                checked={requireEmailVerification}
                onChange={(e) => setRequireEmailVerification(e.target.checked)}
                className="w-4 h-4 accent-[#1A365D]"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {isAr ? "مدة انتهاء الجلسة (بالدقائق)" : "Session Timeout (Minutes)"}
              </label>
              <input type="number" min="15" max="1440" value={sessionTimeoutMinutes} onChange={(e) => setSessionTimeoutMinutes(e.target.value)} className={`${inputClass} font-mono`} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {isAr ? "رسالة وضع الصيانة" : "Maintenance Message"}
              </label>
              <input type="text" value={maintenanceMessage} onChange={(e) => setMaintenanceMessage(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-5 mt-5 border-t border-zinc-100 text-[11px] text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {isAr
                ? "جميع إعدادات المنصة وكلمات مرور SMTP تُحفظ مشفّرة في قاعدة البيانات وتُطبّق فورياً."
                : "All platform settings and SMTP credentials are encrypted in the database and applied immediately."}
            </span>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}
