"use client";
import { todayRiyadhIso } from "../../lib/formatDate";

import React, { useEffect, useState, useRef } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import { PublicVolunteerCard } from "./PublicVolunteerCard";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import {
  Heart,
  FileCheck2,
  FileText,
  ShieldCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  Phone,
  User,
  Users,
  Coins,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  QrCode,
  Gift,
  Printer,
  X,
  Award,
  Check,
  AlertTriangle
} from "lucide-react";

interface ProjectItem {
  id: number;
  code: string;
  name: string;
  allocated_budget: number;
  spent_amount: number;
  target_remaining: number;
  completion_percentage: number;
  is_campaign?: boolean;
  raised_amount?: number;
  goal_amount?: number;
}

interface WaqfItem {
  id: number;
  waqf_name: string;
  waqf_deed_number: string;
  annual_rental_value: number;
  waqf_condition_text: string;
}

interface DisclosureItem {
  id: number;
  title: string;
  document_type: string;
  year: number;
  published_date: string;
  file_url: string;
  description: string;
}

interface PortalData {
  tenant: {
    id: number;
    ngo_name: string;
    license_number: string;
    domain_subdomain: string;
    tax_number: string;
    national_address: string;
    governance_score: number | null;
    governance_evaluated_count?: number;
    is_test_mode?: boolean;
  };
  disclosures: DisclosureItem[];
  projects: ProjectItem[];
  awqaf: WaqfItem[];
  transparency?: {
    donations_total: number;
    donations_count: number;
    waqf_rent_collected: number;
    aid_disbursed_total: number;
    beneficiaries_served: number;
  };
}

const DEMO_SHOWCASE_PORTAL: PortalData = {
  tenant: {
    id: 0,
    ngo_name: "جمعية نموذجية للعرض (مثال افتراضي على يُمْنان)",
    license_number: "DEMO-0000",
    domain_subdomain: "yumnan-demo",
    tax_number: "—",
    national_address: "بيئة عرض افتراضية — لا تمثل جهة مسجلة",
    governance_score: null,
  },
  projects: [
    {
      id: 101,
      code: "DEMO-PRG-01",
      name: "برنامج كفالة ورعاية الأسر (مشروع عرض افتراضي)",
      allocated_budget: 250000,
      spent_amount: 162500,
      target_remaining: 87500,
      completion_percentage: 65,
    },
    {
      id: 102,
      code: "DEMO-PRG-02",
      name: "سلال الإطعام والرعاية الموسمية (مشروع عرض افتراضي)",
      allocated_budget: 120000,
      spent_amount: 90000,
      target_remaining: 30000,
      completion_percentage: 75,
    },
    {
      id: 103,
      code: "DEMO-PRG-03",
      name: "تأهيل وتمكين الأيتام تعليمياً (مشروع عرض افتراضي)",
      allocated_budget: 180000,
      spent_amount: 72000,
      target_remaining: 108000,
      completion_percentage: 40,
    },
  ],
  awqaf: [
    {
      id: 201,
      waqf_name: "وقف استثماري نموذجي (مثال عرض افتراضي)",
      waqf_deed_number: "DEMO-WAQF-01",
      annual_rental_value: 180000,
      waqf_condition_text: "نموذج توضيحي لكيفية عرض الأوقاف وشروط الواقف للمتبرعين في البوابة.",
    },
  ],
  disclosures: [
    {
      id: 301,
      title: "نموذج التقرير السنوي والشفافية المالية (مثال افتراضي)",
      document_type: "financial_report",
      year: 2026,
      published_date: "2026-01-15",
      file_url: "#",
      description: "مثال توضيحي لكيفية نشر القوائم المالية وتقارير الإفصاح للعموم عبر بوابة يُمْنان.",
    },
    {
      id: 302,
      title: "نموذج اللائحة الأساسية وسياسات الحوكمة (مثال افتراضي)",
      document_type: "governance_policy",
      year: 2026,
      published_date: "2026-01-10",
      file_url: "#",
      description: "مثال توضيحي لعرض السياسات واللوائح التنظيمية المعتمدة على بوابة الجمعية.",
    },
  ],
};

export function PublicPortalView({
  onBackToDashboard,
  slugOrId = "1",
  isDemo = false,
}: {
  onBackToDashboard?: () => void;
  slugOrId?: string;
  isDemo?: boolean;
}) {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const [portalData, setPortalData] = useState<PortalData | null>(null);
  const demoMode =
    isDemo ||
    slugOrId === "yumnan-demo" ||
    portalData?.tenant.domain_subdomain === "yumnan-demo";
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"donate" | "apply" | "transparency">("donate");

  // Cart Token for Abandoned Cart Tracking
  const [cartToken] = useState<string>(() => "crt_" + Math.random().toString(36).substring(2, 10));

  // Donation Form State
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [donationAmount, setDonationAmount] = useState<string>("300");
  const [donationCategory, setDonationCategory] = useState<"sadaqah" | "zakat" | "waqf">("sadaqah");
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(true);
  const [donorName, setDonorName] = useState("");
  const [donorPhone, setDonorPhone] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"mada" | "apple_pay" | "credit_card">("mada");
  const [submittingDonation, setSubmittingDonation] = useState(false);
  const [donationReceipt, setDonationReceipt] = useState<any | null>(null);

  // Gift Card State
  const [isGift, setIsGift] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [occasion, setOccasion] = useState("graduation");
  const [giftMessage, setGiftMessage] = useState("");
  const [giftTheme, setGiftTheme] = useState<"emerald" | "gold" | "blue" | "ruby">("emerald");
  const [showGiftCardModal, setShowGiftCardModal] = useState(false);

  // Aid Application Form State (starts completely empty — no pre-filled mock personal data)
  const [aidForm, setAidForm] = useState({
    full_name: "",
    national_id: "",
    phone: "",
    marital_status: "married",
    family_members_count: 1,
    monthly_income: 0,
    monthly_expenses: 0,
    social_status_category: "impoverished",
    assistance_type: "مساعدة مالية",
    requested_amount: 0,
    notes: "",
  });
  const [submittingAid, setSubmittingAid] = useState(false);
  const [aidResult, setAidResult] = useState<any | null>(null);
  const [aidError, setAidError] = useState<string | null>(null);

  // Debounced auto-tracking for Abandoned Cart recovery
  const trackTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (demoMode || !portalData || !donorPhone || donorPhone.length < 9) return;

    if (trackTimeoutRef.current) clearTimeout(trackTimeoutRef.current);
    trackTimeoutRef.current = setTimeout(() => {
      const selectedProject = portalData.projects.find((p) => p.id === selectedCampaignId);
      apiRequest("/public/carts/track", {
        method: "POST",
        body: JSON.stringify({
          tenant_id: portalData.tenant.id,
          cart_token: cartToken,
          donor_name: donorName || "متبرع محتمل",
          donor_phone: donorPhone,
          donor_email: donorEmail || null,
          program_name: selectedProject?.name || "المشاريع العامة والصدقة الجارية",
          amount: parseFloat(donationAmount) || 100,
          is_gift: isGift,
          recipient_name: recipientName || null,
          recipient_phone: recipientPhone || null,
          occasion: occasion || null,
          gift_message: giftMessage || null,
          gift_card_theme: giftTheme,
        }),
      }).catch((e) => console.log("Cart tracking heartbeat error", e));
    }, 1500);

    return () => {
      if (trackTimeoutRef.current) clearTimeout(trackTimeoutRef.current);
    };
  }, [donorPhone, donorName, donationAmount, isGift, recipientName, selectedCampaignId]);

  const fetchPortalData = async () => {
    if (isDemo || slugOrId === "yumnan-demo" || slugOrId.startsWith("demo")) {
      setPortalData(DEMO_SHOWCASE_PORTAL);
      setSelectedCampaignId(DEMO_SHOWCASE_PORTAL.projects[0].id);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const res = await apiRequest(`/public/ngo/${encodeURIComponent(slugOrId)}`);
      if (res.success && res.data) {
        setPortalData(res.data);
        if (res.data.projects?.length > 0) {
          setSelectedCampaignId(res.data.projects[0].id);
        }
      }
    } catch (e) {
      console.error("Failed to load public portal data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPortalData();
  }, [slugOrId]);

  const handleProcessDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalData || !donationAmount || parseFloat(donationAmount) <= 0) return;

    if (demoMode) {
      setDonationReceipt({
        receipt_voucher: {
          voucher_number: "DEMO-RV-2026-0001",
          amount: parseFloat(donationAmount),
          voucher_date: todayRiyadhIso(),
        },
        gift_card: isGift
          ? {
              recipient_name: recipientName || "مستلم تجريبي",
              sender_name: donorName || "متبرع تجريبي",
              occasion,
              message: giftMessage || "معاينة بطاقة إهداء رقمية تجريبية",
            }
          : null,
      });
      return;
    }

    try {
      setSubmittingDonation(true);
      const selectedProj: any = portalData.projects.find((p) => p.id === selectedCampaignId);
      const res = await apiRequest("/public/donations", {
        method: "POST",
        body: JSON.stringify({
          tenant_id: portalData.tenant.id,
          donor_name: donorName || t("common.anonymous_donor"),
          donor_phone: donorPhone || "+966500000000",
          donor_email: donorEmail || null,
          amount: parseFloat(donationAmount),
          donation_category: donationCategory,
          campaign_id: selectedProj?.is_campaign ? selectedProj.id : null,
          cost_center_id: selectedProj?.is_campaign ? (selectedProj.cost_center_id ?? null) : selectedCampaignId,
          payment_method: paymentMethod,
          restriction_type: donationCategory === "zakat" ? "temporarily_restricted" : donationCategory === "waqf" ? "permanently_restricted" : "unrestricted",
          notes: "Public Portal Instant Contribution",
          is_gift: isGift,
          recipient_name: isGift ? recipientName : null,
          recipient_phone: isGift ? recipientPhone : null,
          occasion: isGift ? occasion : null,
          gift_message: isGift ? giftMessage : null,
          gift_card_theme: giftTheme,
          cart_token: cartToken,
        }),
      });

      if (res.success && res.data) {
        setDonationReceipt(res.data);
      }
    } catch (e) {
      console.error("Failed to submit donation", e);
    } finally {
      setSubmittingDonation(false);
    }
  };

  const handleSubmitAidApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setAidError(null);
    if (!portalData || !aidForm.full_name.trim() || !aidForm.national_id.trim()) {
      setAidError(locale === "ar" ? "يرجى إدخال الاسم الكامل ورقم الهوية." : "Please enter full name and national ID.");
      return;
    }
    if (!aidForm.requested_amount || Number(aidForm.requested_amount) <= 0) {
      setAidError(locale === "ar" ? "يرجى إدخال مبلغ مساعدة صالح أكبر من صفر." : "Please enter a valid requested amount.");
      return;
    }

    if (demoMode) {
      setAidResult({
        request_number: "DEMO-AID-2026-0001",
        file_number: "DEMO-BEN-0001",
      });
      return;
    }

    try {
      setSubmittingAid(true);
      const res = await apiRequest("/public/aid-requests", {
        method: "POST",
        body: JSON.stringify({
          tenant_id: portalData.tenant.id,
          ...aidForm,
          assistance_type: aidForm.assistance_type || "مساعدة مالية",
        }),
      });

      if (res.success && res.data) {
        setAidResult(res.data);
        setAidError(null);
      } else {
        setAidError(res?.message || (locale === "ar" ? "تعذّر إرسال الطلب. يرجى التحقق من البيانات والمحاولة مرة أخرى." : "Failed to submit aid request."));
      }
    } catch (err: unknown) {
      console.error("Failed to submit aid request", err);
      setAidError(
        err instanceof Error && err.message
          ? err.message
          : locale === "ar"
          ? "حدث خطأ أثناء إرسال طلب المساعدة. يرجى المحاولة مرة أخرى."
          : "An error occurred while submitting your application."
      );
    } finally {
      setSubmittingAid(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[600px] flex items-center justify-center bg-white rounded-2xl border border-zinc-200">
        <RefreshCw className="w-8 h-8 animate-spin text-brand" />
      </div>
    );
  }

  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;

  // Theme configuration for the Luxury Gift Card
  const themeStyles = {
    emerald: {
      bg: "from-emerald-950 via-teal-900 to-emerald-900",
      accent: "text-emerald-300",
      border: "border-amber-400/40",
      badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
      innerCard: "bg-emerald-900/40 border-amber-400/30",
    },
    gold: {
      bg: "from-amber-950 via-yellow-950 to-amber-900",
      accent: "text-amber-300",
      border: "border-amber-400/60",
      badge: "bg-amber-500/20 text-amber-200 border-amber-400/40",
      innerCard: "bg-amber-900/30 border-amber-400/40",
    },
    blue: {
      bg: "from-slate-950 via-blue-950 to-indigo-950",
      accent: "text-blue-300",
      border: "border-blue-400/40",
      badge: "bg-blue-500/20 text-blue-200 border-blue-400/30",
      innerCard: "bg-blue-900/30 border-blue-400/30",
    },
    ruby: {
      bg: "from-rose-950 via-red-950 to-rose-900",
      accent: "text-rose-300",
      border: "border-rose-400/50",
      badge: "bg-rose-500/20 text-rose-200 border-rose-400/30",
      innerCard: "bg-rose-900/30 border-rose-400/30",
    },
  }[giftTheme];

  return (
    <div className="space-y-6">
      {/* Top Banner & Header (Unified Obsidian-Navy Brand DNA) */}
      <div className="bg-gradient-to-br from-night via-night-soft to-brand text-white rounded-3xl p-6 sm:p-9 shadow-lg relative overflow-hidden border border-white/10">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute top-0 end-0 p-8 opacity-[0.06] pointer-events-none">
          <Building2 className="w-64 h-64" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
              {portalData?.tenant.ngo_name}
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/80 leading-relaxed">
              {t("public_portal.portal_subtitle")}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <span className="px-3 py-1 rounded-full font-mono font-bold bg-white/10 text-sky-100 border border-white/15">
                {portalData?.tenant.license_number}
              </span>
              {portalData?.tenant.governance_score != null ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  {t("governance.overall_score")}: {portalData.tenant.governance_score}%
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold bg-white/10 text-sky-100/80 border border-white/15">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-200" />
                  {locale === "ar" ? "تقييم الحوكمة: لم يُقيّم بعد" : "Governance: Not yet assessed"}
                </span>
              )}
            </div>
          </div>

          {onBackToDashboard && user && (
            <div className="flex items-center gap-3">
              <button
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-xs border border-white/20 transition-all cursor-pointer whitespace-nowrap"
              >
                <BackIcon className="w-4 h-4" />
                <span>{t("public_portal.back_to_dashboard")}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Tabs (Unified Pill Style) */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-1.5 bg-white rounded-2xl border border-zinc-200/80 shadow-2xs">
        <button
          onClick={() => setActiveTab("donate")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "donate"
              ? "bg-brand text-white shadow-xs"
              : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>{t("public_portal.tab_donate")}</span>
        </button>

        <button
          onClick={() => setActiveTab("apply")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "apply"
              ? "bg-brand text-white shadow-xs"
              : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{t("public_portal.tab_apply_aid")}</span>
        </button>

        <button
          onClick={() => setActiveTab("transparency")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "transparency"
              ? "bg-brand text-white shadow-xs"
              : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{t("public_portal.tab_transparency")}</span>
        </button>
      </div>

      {/* TAB 1: Direct Donations & Gift Card */}
      {activeTab === "donate" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Donation Form */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200/80 p-6 space-y-6 shadow-2xs">
            {donationReceipt ? (
              <div className="text-center py-8 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-bounce">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-zinc-900">
                  {t("public_portal.donation_success_title")}
                </h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  {t("public_portal.donation_success_desc")}
                </p>

                <div className="max-w-sm mx-auto p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-start space-y-2 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{t("vouchers.voucher_number")}:</span>
                    <span className="font-bold text-zinc-900">{donationReceipt.receipt_voucher.voucher_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{t("common.amount")}:</span>
                    <span className="font-bold text-emerald-600">{donationReceipt.receipt_voucher.amount} {t("common.sar")}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{t("common.date")}:</span>
                    <span>{donationReceipt.receipt_voucher.voucher_date}</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  {(isGift || donationReceipt.cart?.is_gift) && (
                    <button
                      type="button"
                      onClick={() => setShowGiftCardModal(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-600 hover:to-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{t("public_portal.view_gift_card_btn")}</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setDonationReceipt(null);
                      setIsGift(false);
                      setRecipientName("");
                      setGiftMessage("");
                    }}
                    className="px-6 py-2.5 bg-zinc-900 text-white rounded-xl text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                  >
                    {t("public_portal.tab_donate")}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleProcessDonation} className="space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 mb-1">
                    {t("public_portal.donate_card_title")}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {t("public_portal.select_campaign")}
                  </p>
                </div>

                {/* Projects Selector Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {portalData?.projects.map((proj) => {
                    const isSelected = selectedCampaignId === proj.id;
                    const pct = Math.min(100, Math.max(0, Number(proj.completion_percentage) || 0));
                    return (
                      <div
                        key={proj.id}
                        onClick={() => setSelectedCampaignId(proj.id)}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                          isSelected
                            ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-500"
                            : "border-zinc-200 hover:border-zinc-300 bg-zinc-50/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-zinc-800">{proj.name}</span>
                          <span className="text-2xs font-mono text-zinc-400 shrink-0">{proj.code}</span>
                        </div>
                        {proj.is_campaign ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-2xs font-mono">
                              <span className="text-emerald-700 font-bold">
                                {(proj.raised_amount ?? proj.spent_amount ?? 0).toLocaleString()} / {(proj.goal_amount ?? proj.allocated_budget ?? 0).toLocaleString()} {t("common.sar")}
                              </span>
                              <span className="font-bold text-zinc-700">{pct}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-600 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="text-2xs text-zinc-500 font-mono">
                            {t("accounting.project_budget")}: {proj.allocated_budget.toLocaleString()} {t("common.sar")}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Donation Category: Zakat / Sadaqah / Waqf */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {locale === "ar" ? "تصنيف التبرع (يُرحّل آلياً لحسابه المحاسبي)" : "Donation Category (Auto-routed to GL)"}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "sadaqah", ar: "صدقة عامة", en: "Sadaqah" },
                      { id: "zakat", ar: "زكاة مقيدة", en: "Zakat (Restricted)" },
                      { id: "waqf", ar: "مساهمة وقف", en: "Waqf Endowment" },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setDonationCategory(cat.id as "sadaqah" | "zakat" | "waqf")}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                          donationCategory === cat.id
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500"
                            : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                        }`}
                      >
                        {locale === "ar" ? cat.ar : cat.en}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Amount Selection */}
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t("common.amount")}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {["100", "300", "500", "1000"].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDonationAmount(preset)}
                        className={`py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${
                          donationAmount === preset
                            ? "bg-zinc-900 text-white shadow-2xs"
                            : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                        }`}
                      >
                        {preset} {t("common.sar")}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="1"
                      min="10"
                      value={donationAmount}
                      onChange={(e) => setDonationAmount(e.target.value)}
                      placeholder={t("public_portal.other_amount")}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                      {t("common.sar")}
                    </span>
                  </div>
                </div>

                {/* Donor Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      {t("public_portal.donor_name")}
                    </label>
                    <input
                      type="text"
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder={t("common.anonymous_donor")}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      {t("public_portal.donor_phone")}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={donorPhone}
                      onChange={(e) => setDonorPhone(e.target.value)}
                      placeholder="+9665xxxxxxxx"
                      className="w-full text-xs font-mono text-start px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* Gift Donation Feature Toggle (الإهداء الخيري) */}
                <div className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/30 space-y-4">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isGift}
                      onChange={(e) => setIsGift(e.target.checked)}
                      className="w-4 h-4 rounded text-brand focus:ring-brand border-zinc-300"
                    />
                    <div className="flex items-center gap-2">
                      <Gift className="w-4 h-4 text-brand" />
                      <span className="text-xs font-bold text-zinc-900">
                        {t("public_portal.is_gift_checkbox")}
                      </span>
                    </div>
                  </label>

                  {isGift && (
                    <div className="space-y-4 pt-3 border-t border-emerald-200/60 animate-in fade-in duration-200">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            {t("public_portal.recipient_name")}
                          </label>
                          <input
                            type="text"
                            required={isGift}
                            placeholder=""
                            value={recipientName}
                            onChange={(e) => setRecipientName(e.target.value)}
                            className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            {t("public_portal.recipient_phone")}
                          </label>
                          <input
                            type="text"
                            placeholder="+9665xxxxxxxx"
                            value={recipientPhone}
                            onChange={(e) => setRecipientPhone(e.target.value)}
                            className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            {t("public_portal.occasion_label")}
                          </label>
                          <select
                            value={occasion}
                            onChange={(e) => setOccasion(e.target.value)}
                            className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                          >
                            <option value="graduation">{t("public_portal.occasion_graduation")}</option>
                            <option value="parents">{t("public_portal.occasion_parents")}</option>
                            <option value="healing">{t("public_portal.occasion_healing")}</option>
                            <option value="wedding">{t("public_portal.occasion_wedding")}</option>
                            <option value="deceased">{t("public_portal.occasion_deceased")}</option>
                            <option value="newborn">{t("public_portal.occasion_newborn")}</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            {t("public_portal.gift_theme_label")}
                          </label>
                          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                            {[
                              { id: "emerald", label: "زمردي", color: "bg-emerald-600" },
                              { id: "gold", label: "ذهبي", color: "bg-amber-500" },
                              { id: "blue", label: "كحلي", color: "bg-blue-700" },
                              { id: "ruby", label: "عقيقي", color: "bg-rose-700" },
                            ].map((th) => (
                              <button
                                key={th.id}
                                type="button"
                                onClick={() => setGiftTheme(th.id as any)}
                                className={`py-1.5 px-1 rounded-md text-2xs font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                                  giftTheme === th.id
                                    ? "border-zinc-900 bg-white text-zinc-900 shadow-2xs ring-1 ring-zinc-900"
                                    : "border-zinc-200 text-zinc-600 hover:bg-white"
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full ${th.color}`} />
                                <span>{th.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          {t("public_portal.gift_message_label")}
                        </label>
                        <textarea
                          rows={2}
                          placeholder="كلمات صادقة وعبارات مباركة تسعد قلب المهدى إليه..."
                          value={giftMessage}
                          onChange={(e) => setGiftMessage(e.target.value)}
                          className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t("public_portal.payment_method")}
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: "mada", label: t("public_portal.pay_mada") },
                      { id: "apple_pay", label: t("public_portal.pay_apple") },
                      { id: "credit_card", label: t("public_portal.pay_credit") },
                    ].map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id as any)}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          paymentMethod === method.id
                            ? "border-brand bg-brand/10 text-brand"
                            : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{method.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Test Mode Notice + Terms & Privacy Acceptance */}
                {(demoMode || portalData?.tenant?.is_test_mode) && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-2xs text-amber-950 font-semibold">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      {locale === "ar"
                        ? "وضع اختبار معلّم (Test Mode): هذه البوابة في بيئة اختبار ولا يتم خصم أي مبالغ مالية حقيقية."
                        : "Test Mode Active: No live financial charges will be processed."}
                    </span>
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-2xs text-zinc-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-zinc-300 text-emerald-600"
                  />
                  <span>
                    {locale === "ar" ? (
                      <>
                        أوافق على{" "}
                        <a href="/terms" target="_blank" rel="noreferrer" className="font-bold text-emerald-700 underline">
                          الشروط والأحكام
                        </a>{" "}
                        و
                        <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-emerald-700 underline">
                          سياسة الخصوصية
                        </a>{" "}
                        المعتمدة للتبرع الإلكتروني.
                      </>
                    ) : (
                      <>
                        I agree to the{" "}
                        <a href="/terms" target="_blank" rel="noreferrer" className="font-bold text-emerald-700 underline">
                          Terms &amp; Conditions
                        </a>{" "}
                        and{" "}
                        <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-emerald-700 underline">
                          Privacy Policy
                        </a>
                        .
                      </>
                    )}
                  </span>
                </label>

                {demoMode && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-2xs text-amber-950 font-medium">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      {locale === "ar"
                        ? "نموذج معاينة تجريبي: لن يُخصم أي مبلغ مالي ولن تُحفظ بياناتك في قاعدة البيانات."
                        : "Demo preview form: no payment will be charged and no personal data is stored."}
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingDonation}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Heart className="w-4 h-4 fill-white" />
                  <span>
                    {submittingDonation
                      ? t("common.loading")
                      : demoMode
                      ? locale === "ar"
                        ? "معاينة إتمام التبرع (تجريبي)"
                        : "Preview Donation Receipt (Demo)"
                      : t("public_portal.confirm_donation")}
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Awqaf Impact Sidebar */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 space-y-3 shadow-2xs">
              <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
                <Building2 className="w-4 h-4 text-brand" />
                <h3 className="text-xs font-bold text-zinc-900">
                  {t("donors.tab_awqaf")}
                </h3>
              </div>
              <p className="text-2xs text-zinc-500 leading-relaxed">
                {t("public_portal.awqaf_public_desc")}
              </p>

              <div className="space-y-2 pt-1">
                {portalData?.awqaf.map((w) => (
                  <div key={w.id} className="p-3 rounded-xl bg-zinc-50/60 border border-zinc-200/60 space-y-1">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-zinc-800">{w.waqf_name}</span>
                      <span className="font-mono text-2xs text-cyan-700 font-semibold">
                        {Number(w.annual_rental_value).toLocaleString()} {t("common.sar")}
                      </span>
                    </div>
                    <p className="text-2xs text-zinc-500 line-clamp-2 leading-relaxed">
                      {w.waqf_condition_text}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 space-y-2">
              <div className="flex items-center gap-2 text-brand font-bold text-xs">
                <Gift className="w-4 h-4 text-brand" />
                <span>إهداء الأثر لروح من تحب</span>
              </div>
              <p className="text-2xs text-ink-soft leading-relaxed">
                كل تبرع أو مساهمة تصدر لها شهادة إهداء رقمية فاخرة موثقة رسمياً برمز تحقق QR وفاءً وعرفاناً لأحبابك.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Citizen Assistance Application */}
      {activeTab === "apply" && (
        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-zinc-200/80 p-6 sm:p-8 space-y-6 shadow-2xs">
          {aidResult ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <FileCheck2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900">
                {t("public_portal.app_success_title")}
              </h3>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                {t("public_portal.app_success_desc")}
              </p>

              <div className="max-w-sm mx-auto p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-start space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("public_portal.request_number")}:</span>
                  <span className="font-bold text-zinc-900">{aidResult.request_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("public_portal.file_number")}:</span>
                  <span className="font-bold text-emerald-600">{aidResult.file_number}</span>
                </div>
              </div>

              <button
                onClick={() => setAidResult(null)}
                className="px-6 py-2 bg-zinc-900 text-white rounded-lg text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
              >
                تقديم طلب جديد
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitAidApplication} className="space-y-5 text-xs">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  {t("public_portal.apply_card_title")}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {t("public_portal.apply_card_desc")}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.full_name")}
                  </label>
                  <input
                    type="text"
                    required
                    value={aidForm.full_name}
                    onChange={(e) => setAidForm({ ...aidForm, full_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.national_id")}
                  </label>
                  <input
                    type="text"
                    required
                    value={aidForm.national_id}
                    onChange={(e) => setAidForm({ ...aidForm, national_id: e.target.value })}
                    className="w-full font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.phone")}
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="05[0-9]{8}"
                    placeholder="05XXXXXXXX"
                    required
                    value={aidForm.phone}
                    onChange={(e) => setAidForm({ ...aidForm, phone: sanitizeSaudiPhone(e.target.value) })}
                    className="w-full font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.marital_status")}
                  </label>
                  <select
                    value={aidForm.marital_status}
                    onChange={(e) => setAidForm({ ...aidForm, marital_status: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="married">{t("beneficiaries.marital_married")}</option>
                    <option value="single">{t("beneficiaries.marital_single")}</option>
                    <option value="widowed">{t("beneficiaries.marital_widowed")}</option>
                    <option value="divorced">{t("beneficiaries.marital_divorced")}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.family_count")}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={aidForm.family_members_count}
                    onChange={(e) => setAidForm({ ...aidForm, family_members_count: parseInt(e.target.value) || 1 })}
                    className="w-full font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.monthly_income")}
                  </label>
                  <input
                    type="number"
                    required
                    value={aidForm.monthly_income}
                    onChange={(e) => setAidForm({ ...aidForm, monthly_income: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.monthly_expenses")}
                  </label>
                  <input
                    type="number"
                    required
                    value={aidForm.monthly_expenses}
                    onChange={(e) => setAidForm({ ...aidForm, monthly_expenses: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.assistance_category")}
                  </label>
                  <select
                    value={aidForm.social_status_category}
                    onChange={(e) => setAidForm({ ...aidForm, social_status_category: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="impoverished">{t("beneficiaries.cat_impoverished")}</option>
                    <option value="orphans">{t("beneficiaries.cat_orphans")}</option>
                    <option value="widows">{t("beneficiaries.cat_widows")}</option>
                    <option value="special_needs">{t("beneficiaries.cat_special_needs")}</option>
                    <option value="chronic_illness">{t("beneficiaries.cat_chronic_illness")}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {locale === "ar" ? "نوع المساعدة" : "Assistance Type"}
                  </label>
                  <select
                    value={aidForm.assistance_type}
                    onChange={(e) => setAidForm({ ...aidForm, assistance_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="مساعدة مالية">{locale === "ar" ? "مساعدة مالية" : "Financial Cash Aid"}</option>
                    <option value="دعم إيجار وسكن">{locale === "ar" ? "دعم إيجار وسكن" : "Rent & Housing Relief"}</option>
                    <option value="دعم علاجي وطبي">{locale === "ar" ? "دعم علاجي وطبي" : "Medical Support"}</option>
                    <option value="دعم تعليمي">{locale === "ar" ? "دعم تعليمي" : "Educational Support"}</option>
                    <option value="سلة غذائية">{locale === "ar" ? "سلة غذائية" : "Food Basket"}</option>
                    <option value="مساعدة طارئة">{locale === "ar" ? "مساعدة طارئة" : "Emergency Aid"}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 mb-1">
                    {t("public_portal.requested_amount")}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={aidForm.requested_amount}
                    onChange={(e) => setAidForm({ ...aidForm, requested_amount: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono font-bold px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {aidError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{aidError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-zinc-700 mb-1">
                  {t("public_portal.notes_details")}
                </label>
                <textarea
                  rows={3}
                  value={aidForm.notes}
                  onChange={(e) => setAidForm({ ...aidForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {demoMode && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-2xs text-amber-950 font-medium">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    {locale === "ar"
                      ? "نموذج معاينة تجريبي: لا تُدخل بياناتك الشخصية الحقيقية؛ هذا العرض مخصص لمعاينة مسار المستفيد فقط."
                      : "Demo preview form: do not enter real personal information. Preview only."}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={submittingAid}
                className="w-full py-3 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                {submittingAid
                  ? t("common.loading")
                  : demoMode
                  ? locale === "ar"
                    ? "معاينة تقديم الطلب (تجريبي)"
                    : "Preview Application Submission (Demo)"
                  : t("public_portal.submit_app_btn")}
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: Transparency Disclosures */}
      {activeTab === "transparency" && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-2xs space-y-1">
            <h3 className="text-sm font-bold text-zinc-900">
              {t("public_portal.tab_transparency")}
            </h3>
            <p className="text-xs text-zinc-500">
              {t("public_portal.transparency_public_desc")}
            </p>
          </div>

          {/* Real ledger-derived Transparency KPIs */}
          {portalData?.transparency && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-2xs">
                <p className="text-2xs text-zinc-500 font-semibold">
                  {locale === "ar" ? "إجمالي التبرعات المستلمة" : "Total Donations Received"}
                </p>
                <p className="text-lg font-mono font-bold text-emerald-700 mt-1 tabular-nums">
                  {Number(portalData.transparency.donations_total || 0).toLocaleString()} {t("common.sar")}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-2xs">
                <p className="text-2xs text-zinc-500 font-semibold">
                  {locale === "ar" ? "ريع الأوقاف المحصّل" : "Waqf Rent Collected"}
                </p>
                <p className="text-lg font-mono font-bold text-amber-800 mt-1 tabular-nums">
                  {Number(portalData.transparency.waqf_rent_collected || 0).toLocaleString()} {t("common.sar")}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-2xs">
                <p className="text-2xs text-zinc-500 font-semibold">
                  {locale === "ar" ? "المساعدات المصروفة" : "Aid Disbursed"}
                </p>
                <p className="text-lg font-mono font-bold text-zinc-900 mt-1 tabular-nums">
                  {Number(portalData.transparency.aid_disbursed_total || 0).toLocaleString()} {t("common.sar")}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-2xs">
                <p className="text-2xs text-zinc-500 font-semibold">
                  {locale === "ar" ? "المستفيدون المسجلون" : "Registered Beneficiaries"}
                </p>
                <p className="text-lg font-mono font-bold text-zinc-900 mt-1 tabular-nums">
                  {Number(
                    (portalData.transparency as any).beneficiaries_count ??
                      portalData.transparency.beneficiaries_served ??
                      0
                  ).toLocaleString()}
                </p>
                {Number(portalData.transparency.beneficiaries_served || 0) > 0 && (
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {locale === "ar"
                      ? `تم صرف مساعدة لـ ${Number(portalData.transparency.beneficiaries_served).toLocaleString()} مستفيد`
                      : `${Number(portalData.transparency.beneficiaries_served).toLocaleString()} served`}
                  </p>
                )}
              </div>
            </div>
          )}

          {portalData?.disclosures.length === 0 ? (
            <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 text-center text-xs text-zinc-500">
              {locale === "ar"
                ? "لم تُنشر مستندات إفصاح إضافية بعد؛ الأرقام أعلاه مستمدة مباشرة من السجلات الفعلية للجمعية."
                : "No additional disclosure documents published yet; the figures above are derived directly from live records."}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {portalData?.disclosures.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white p-5 rounded-2xl border border-zinc-200/80 hover:border-zinc-300 transition-all space-y-3 shadow-2xs flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full text-2xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/50">
                        {doc.year}
                      </span>
                      <span className="text-2xs text-zinc-400 font-mono">
                        {doc.published_date?.split("T")[0]}
                      </span>
                    </div>

                    <h4 className="text-xs font-bold text-zinc-900 leading-snug">
                      {doc.title}
                    </h4>

                    {doc.description && (
                      <p className="text-2xs text-zinc-500 leading-relaxed">
                        {doc.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                    <span className="text-2xs text-zinc-400 uppercase font-mono">
                      {doc.document_type}
                    </span>
                    <a
                      href={doc.file_url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-2xs font-bold text-brand hover:text-brand-hover"
                    >
                      <span>{t("common.view")}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* LUXURY GIFT CARD MODAL */}
      {showGiftCardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-zinc-200 max-w-xl w-full overflow-hidden p-6 space-y-5">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-amber-500" />
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("public_portal.gift_card_modal_title")}
                </h3>
              </div>
              <button
                onClick={() => setShowGiftCardModal(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Certificate Canvas */}
            <div className={`p-8 rounded-2xl bg-gradient-to-br ${themeStyles.bg} text-white border-4 ${themeStyles.border} shadow-xl relative overflow-hidden space-y-6 text-center`}>
              {/* Islamic Arabesque Corners Accent */}
              <div className="absolute top-2 start-2 text-amber-300/30 text-xs font-serif pointer-events-none select-none">
                ✦ ❖ ✦
              </div>
              <div className="absolute top-2 end-2 text-amber-300/30 text-xs font-serif pointer-events-none select-none">
                ✦ ❖ ✦
              </div>
              <div className="absolute bottom-2 start-2 text-amber-300/30 text-xs font-serif pointer-events-none select-none">
                ✦ ❖ ✦
              </div>
              <div className="absolute bottom-2 end-2 text-amber-300/30 text-xs font-serif pointer-events-none select-none">
                ✦ ❖ ✦
              </div>

              {/* Header Seal */}
              <div className="space-y-1">
                <span className="text-2xs tracking-widest text-amber-200/80 uppercase font-mono block">
                  {portalData?.tenant.ngo_name}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-amber-200 tracking-wide font-serif">
                  بطاقة إهداء أثر مبارك
                </h2>
                <div className="w-24 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent mx-auto" />
              </div>

              {/* Dedication Block */}
              <div className="space-y-3 py-2">
                <div className="space-y-1">
                  <span className="text-xs text-emerald-200/80 font-medium block">
                    {t("public_portal.gift_card_to")}
                  </span>
                  <div className="text-2xl font-extrabold text-white tracking-wide">
                    {recipientName || "العزيز الغالي"}
                  </div>
                </div>

                <div className="inline-block px-4 py-1 rounded-full text-xs font-bold bg-white/10 text-amber-200 border border-white/20">
                  بمناسبة: {t(`public_portal.occasion_${occasion}`)}
                </div>

                {giftMessage && (
                  <p className="text-xs text-white/90 leading-relaxed font-serif italic max-w-md mx-auto pt-2 px-4">
                    &ldquo;{giftMessage}&rdquo;
                  </p>
                )}
              </div>

              {/* Giver & Impact Details */}
              <div className={`p-4 rounded-xl ${themeStyles.innerCard} border text-start flex items-center justify-between text-xs`}>
                <div>
                  <span className="text-2xs text-amber-200/70 block">{t("public_portal.gift_card_dedication")}</span>
                  <span className="font-bold text-white text-sm">{donorName || t("common.anonymous_donor")}</span>
                  <span className="block text-2xs text-emerald-200/70 mt-1">
                    المشروع: {portalData?.projects.find((p) => p.id === selectedCampaignId)?.name || "الصدقة الجارية وكفالة الأسر"}
                  </span>
                </div>
                <div className="text-end">
                  <span className="text-2xs text-amber-200/70 block">قيمة التبرع المحقق</span>
                  <span className="font-mono font-black text-amber-300 text-base">
                    {donationAmount} {t("common.sar")}
                  </span>
                  <span className="block text-2xs text-white/60 font-mono">
                    {donationReceipt?.receipt_voucher?.voucher_number}
                  </span>
                </div>
              </div>

              {/* Verification & Barcode */}
              <div className="pt-2 flex items-center justify-between border-t border-white/10 text-2xs text-white/70">
                <div className="flex items-center gap-2 text-start">
                  <QrCode className="w-8 h-8 text-amber-300 shrink-0" />
                  <span className="leading-tight text-2xs">
                    {t("public_portal.gift_card_barcode_note")}<br />
                    مرخص برقم: {portalData?.tenant.license_number}
                  </span>
                </div>
                <div className="text-end">
                  <span className="font-semibold text-amber-200 block">منصة يُمْنان للقطاع غير الربحي</span>
                  <span className="text-2xs text-white/60">موثق ومعتمد رسمياً</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t("public_portal.print_gift_card")}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGiftCardModal(false)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}
      {portalData?.tenant?.id && (
        <PublicVolunteerCard tenantId={portalData.tenant.id} isAr={locale === "ar"} />
      )}
    </div>
  );
}
