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
} from "lucide-react";

export function PlatformSettingsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { branding, refreshBranding } = useBranding();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [platformName, setPlatformName] = useState(branding.platform_name);
  const [platformTagline, setPlatformTagline] = useState(branding.platform_tagline);
  const [supportEmail, setSupportEmail] = useState(branding.support_email || "");
  const [supportPhone, setSupportPhone] = useState(branding.support_phone || "");

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);

  const [logoPreview, setLogoPreview] = useState<string>(branding.logo_url);
  const [iconPreview, setIconPreview] = useState<string>(branding.icon_url);
  const [faviconPreview, setFaviconPreview] = useState<string>(branding.favicon_url);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/platform-settings");
      if (res?.success && res?.data) {
        setPlatformName(res.data.platform_name || "");
        setPlatformTagline(res.data.platform_tagline || "");
        setSupportEmail(res.data.support_email || "");
        setSupportPhone(res.data.support_phone || "");
        setLogoPreview(res.data.logo_url || "/yumnan-logo.png");
        setIconPreview(res.data.icon_url || "/yumnan-icon.png");
        setFaviconPreview(res.data.favicon_url || "/favicon.ico");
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
      formData.append("platform_name", platformName);
      formData.append("platform_tagline", platformTagline);
      formData.append("support_email", supportEmail);
      formData.append("support_phone", supportPhone);
      if (resetBranding) {
        formData.append("reset_branding", "1");
      } else {
        if (logoFile) formData.append("logo", logoFile);
        if (iconFile) formData.append("icon", iconFile);
        if (faviconFile) formData.append("favicon", faviconFile);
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
      setLogoPreview(data.data.logo_url);
      setIconPreview(data.data.icon_url);
      setFaviconPreview(data.data.favicon_url);

      await refreshBranding();
      showToast(
        isAr ? "تم تحديث هوية وإعدادات المنصة بنجاح" : "Platform branding updated",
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

  if (loading) {
    return (
      <div className="min-h-[360px] flex items-center justify-center">
        <RefreshCw className="w-7 h-7 text-[#1A365D] animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "إعدادات وهوية المنصة" : "Platform Settings & Branding"}
        subtitle={
          isAr
            ? "إدارة الشعار الرسمي، الأيقونة المختصرة، وبيانات التواصل للمنصة."
            : "Manage the platform wordmark, icon, favicon, and contact info."
        }
        actions={
          <button
            type="button"
            disabled={saving}
            onClick={() => submitForm(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? "استعادة الشعار الافتراضي" : "Reset Default Logo"}</span>
          </button>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitForm(false);
        }}
        className="grid grid-cols-1 lg:grid-cols-3 gap-6"
      >
        {/* Logo & Icons Upload Column */}
        <div className="lg:col-span-2 space-y-6">
          <SurfaceCard>
            <div className="mb-4">
              <h3 className="text-sm font-bold text-zinc-900">
                {isAr ? "الشعار الرسمي للمنصة (Wordmark)" : "Platform Official Logo"}
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                {isAr
                  ? "يُعرض تلقائياً في الصفحة الرئيسية، صفحة الدخول، الشريط الجانبي، وبوابات الجمعيات دون تكرار الاسم."
                  : "Displayed automatically across landing, login, sidebar, and NGO portals."}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div className="p-5 rounded-xl bg-white border border-zinc-200 flex flex-col items-center justify-center gap-2 min-h-[120px]">
                <img
                  src={logoPreview}
                  alt={platformName}
                  className="h-14 w-auto object-contain"
                />
                <span className="text-[11px] text-zinc-500 font-medium">
                  {isAr ? "معاينة على خلفية فاتحة" : "Light surface preview"}
                </span>
              </div>
              <div className="p-5 rounded-xl bg-[#0B1220] border border-slate-800 flex flex-col items-center justify-center gap-2 min-h-[120px]">
                <img
                  src={logoPreview}
                  alt={platformName}
                  className="h-14 w-auto object-contain brightness-0 invert"
                />
                <span className="text-[11px] text-slate-400 font-medium">
                  {isAr ? "معاينة على خلفية داكنة" : "Dark surface preview"}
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
                    {logoFile
                      ? logoFile.name
                      : isAr
                      ? "اختر شعاراً جديداً (PNG أو SVG بخلفية شفافة)"
                      : "Choose new logo (transparent PNG or SVG)"}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {isAr ? "الحد الأقصى 4 ميجابايت" : "Max 4 MB"}
                  </div>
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
                  : "Used for mobile shortcut, browser tab favicon, and collapsed sidebar."}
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
                      {isAr ? "أيقونة الاختصار والتطبيق" : "App Shortcut Icon"}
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
                    <div className="text-xs font-bold text-zinc-900">
                      {isAr ? "أيقونة المتصفح (Favicon)" : "Browser Favicon"}
                    </div>
                    <div className="text-[11px] text-zinc-500">ICO / PNG 32×32</div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <Globe className="w-3.5 h-3.5" />
                  <span>
                    {faviconFile ? faviconFile.name : isAr ? "تغيير Favicon" : "Change Favicon"}
                  </span>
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

        {/* Metadata Column */}
        <div className="space-y-6">
          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-4">
              {isAr ? "بيانات المنصة" : "Platform Details"}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "اسم المنصة" : "Platform Name"}
                </label>
                <input
                  type="text"
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1A365D]/15 focus:border-[#1A365D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "الوصف التعريفي" : "Tagline"}
                </label>
                <input
                  type="text"
                  value={platformTagline}
                  onChange={(e) => setPlatformTagline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1A365D]/15 focus:border-[#1A365D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "بريد الدعم الفني" : "Support Email"}
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1A365D]/15 focus:border-[#1A365D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "رقم الدعم الفني" : "Support Phone"}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#1A365D]/15 focus:border-[#1A365D]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{isAr ? "حفظ وتعميم التغييرات" : "Save & Apply Changes"}</span>
              </button>

              <div className="flex items-start gap-2 pt-2 text-[11px] text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {isAr
                    ? "يتم حفظ الشعار في قاعدة البيانات وتحديثه فوراً في جميع صفحات المنصة."
                    : "Logo is stored in the database and reflected immediately across all pages."}
                </span>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </form>
    </div>
  );
}
