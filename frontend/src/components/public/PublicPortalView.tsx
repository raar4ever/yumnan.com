"use client";

import React, { useEffect, useState, useRef } from "react";
import { todayRiyadhIso, formatArabicDate } from "../../lib/formatDate";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import { PublicVolunteerCard } from "./PublicVolunteerCard";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { OrgLogo } from "../ui/OrgLogo";
import {
  Heart,
  FileCheck2,
  ShieldCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  Users,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  QrCode,
  Gift,
  Printer,
  X,
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface ProjectItem {
  id: number;
  code: string;
  name: string;
  name_en?: string | null;
  description?: string | null;
  description_en?: string | null;
  cost_center_name?: string | null;
  image_url?: string | null;
  beneficiaries_count?: number;
  donations_count?: number;
  allocated_budget: number;
  spent_amount: number;
  target_remaining: number;
  completion_percentage: number;
  is_campaign?: boolean;
  raised_amount?: number;
  goal_amount?: number;
  start_date?: string | null;
  end_date?: string | null;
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
    ngo_name_en?: string | null;
    license_number: string;
    domain_subdomain: string;
    tax_number: string;
    national_address: string;
    logo_url?: string | null;
    is_demo?: boolean;
    governance_score: number | null;
    governance_evaluated_count?: number;
    is_test_mode?: boolean;
  };
  disclosures: DisclosureItem[];
  projects: ProjectItem[];
  awqaf: WaqfItem[];
  transparency?: {
    donations_total: number;
    campaigns_donations_total?: number;
    general_donations_total?: number;
    donations_count: number;
    waqf_rent_collected: number;
    aid_disbursed_total: number;
    beneficiaries_count?: number;
    beneficiaries_served: number;
    period_start?: string;
    period_end?: string;
    updated_at?: string;
  };
}

const DEMO_SHOWCASE_PORTAL: PortalData = {
  tenant: {
    id: 0,
    ngo_name: "جمعية نموذجية للعرض",
    license_number: "نموذجي",
    domain_subdomain: "yumnan-demo",
    tax_number: "—",
    national_address: "بيئة عرض تجريبية",
    governance_score: null,
    is_test_mode: true,
  },
  transparency: {
    donations_total: 324500,
    donations_count: 142,
    waqf_rent_collected: 180000,
    aid_disbursed_total: 295000,
    beneficiaries_count: 185,
    beneficiaries_served: 120,
    updated_at: "24/12/2026",
  },
  projects: [
    {
      id: 101,
      code: "PRG-01",
      name: "كفالة ورعاية الأسر",
      description: "دعم شهري منتظم للأسر الأشد احتياجاً في نطاق الجمعية.",
      beneficiaries_count: 65,
      allocated_budget: 250000,
      spent_amount: 162500,
      raised_amount: 162500,
      goal_amount: 250000,
      target_remaining: 87500,
      completion_percentage: 65,
      is_campaign: true,
    },
    {
      id: 102,
      code: "PRG-02",
      name: "سلال الإطعام الموسمية",
      description: "تأمين السلال الغذائية الأساسية وتوزيعها مباشرة على المستفيدين.",
      beneficiaries_count: 90,
      allocated_budget: 120000,
      spent_amount: 90000,
      raised_amount: 90000,
      goal_amount: 120000,
      target_remaining: 30000,
      completion_percentage: 75,
      is_campaign: true,
    },
    {
      id: 103,
      code: "PRG-03",
      name: "تأهيل وتمكين الأيتام",
      description: "برامج تعليمية وتدريبية لتمكين أبناء الأسر المستفيدة.",
      beneficiaries_count: 30,
      allocated_budget: 180000,
      spent_amount: 72000,
      raised_amount: 72000,
      goal_amount: 180000,
      target_remaining: 108000,
      completion_percentage: 40,
      is_campaign: true,
    },
  ],
  awqaf: [
    {
      id: 201,
      waqf_name: "وقف استثماري نموذجي",
      waqf_deed_number: "نموذجي",
      annual_rental_value: 180000,
      waqf_condition_text: "نموذج توضيحي لعرض الأوقاف وشروط الواقف.",
    },
  ],
  disclosures: [
    {
      id: 301,
      title: "التقرير السنوي والمالي",
      document_type: "financial_report",
      year: 2026,
      published_date: "2026-01-15",
      file_url: "#",
      description: "نموذج توضيحي لنشر التقارير المالية.",
    },
    {
      id: 302,
      title: "اللائحة الأساسية والحوكمة",
      document_type: "governance_policy",
      year: 2026,
      published_date: "2026-01-10",
      file_url: "#",
      description: "نموذج توضيحي لنشر اللوائح.",
    },
  ],
};

export function PublicPortalView({
  onBackToDashboard,
  slugOrId = "1",
  isDemo = false,
  visitorPreview = false,
}: {
  onBackToDashboard?: () => void;
  slugOrId?: string;
  isDemo?: boolean;
  visitorPreview?: boolean;
}) {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);

  const [portalData, setPortalData] = useState<PortalData | null>(null);
  const demoMode =
    isDemo ||
    slugOrId === "yumnan-demo" ||
    portalData?.tenant.domain_subdomain === "yumnan-demo";
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"donate" | "apply" | "transparency">("donate");

  const donationFormRef = useRef<HTMLDivElement | null>(null);
  const aidFormRef = useRef<HTMLDivElement | null>(null);

  // Cart Token for Abandoned Cart Tracking
  const [cartToken] = useState<string>(() => "crt_" + Math.random().toString(36).substring(2, 10));

  // Donation Form State
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [donationAmount, setDonationAmount] = useState<string>("300");
  const [donationCategory, setDonationCategory] = useState<"sadaqah" | "zakat" | "waqf">("sadaqah");
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [donorName, setDonorName] = useState("");
  const [donorPhone, setDonorPhone] = useState("");
  const [donorEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"mada" | "apple_pay" | "credit_card">("mada");
  const [submittingDonation, setSubmittingDonation] = useState(false);
  const [donationReceipt, setDonationReceipt] = useState<any | null>(null);

  // Gift Card State
  const [isGift, setIsGift] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [occasion, setOccasion] = useState("graduation");
  const [giftMessage, setGiftMessage] = useState("");
  const [giftTheme, setGiftTheme] = useState<"navy" | "gold" | "slate" | "bronze">("navy");
  const [showGiftCardModal, setShowGiftCardModal] = useState(false);

  // Aid Application Form State (3 numbered steps — zero sensitive pre-selected defaults)
  const [aidStep, setAidStep] = useState<1 | 2 | 3>(1);
  const [aidPrivacyAccepted, setAidPrivacyAccepted] = useState(false);
  const [aidForm, setAidForm] = useState({
    full_name: "",
    national_id: "",
    phone: "",
    marital_status: "",
    family_members_count: "",
    monthly_income: "",
    monthly_expenses: "",
    social_status_category: "",
    assistance_type: "",
    requested_amount: "",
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

  const scrollToDonation = (campaignId?: number) => {
    if (campaignId !== undefined) {
      setSelectedCampaignId(campaignId);
    }
    setActiveTab("donate");
    setTimeout(() => {
      donationFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const scrollToAid = () => {
    setActiveTab("apply");
    setTimeout(() => {
      aidFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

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
          restriction_type:
            donationCategory === "zakat"
              ? "temporarily_restricted"
              : donationCategory === "waqf"
              ? "permanently_restricted"
              : "unrestricted",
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

  const handleAidNextStep = () => {
    setAidError(null);
    if (aidStep === 1) {
      if (!aidForm.full_name.trim() || !aidForm.national_id.trim() || !aidForm.phone.trim()) {
        setAidError(tr("يرجى إكمال الاسم الكامل ورقم الهوية ورقم الجوال للمتابعة.", "Please fill in full name, national ID, and phone to continue."));
        return;
      }
      setAidStep(2);
    } else if (aidStep === 2) {
      if (
        !aidForm.marital_status ||
        !aidForm.family_members_count ||
        Number(aidForm.family_members_count) < 1 ||
        aidForm.monthly_income === "" ||
        aidForm.monthly_expenses === ""
      ) {
        setAidError(tr("يرجى إكمال الحالة الاجتماعية وعدد أفراد الأسرة والدخل والمصروفات للمتابعة.", "Please complete marital status, family count, income, and expenses."));
        return;
      }
      setAidStep(3);
    }
  };

  const handleSubmitAidApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setAidError(null);
    if (!portalData || !aidForm.full_name.trim() || !aidForm.national_id.trim()) {
      setAidError(tr("يرجى إدخال الاسم الكامل ورقم الهوية.", "Please enter full name and national ID."));
      setAidStep(1);
      return;
    }
    if (!aidForm.social_status_category || !aidForm.assistance_type) {
      setAidError(tr("يرجى اختيار الفئة الاجتماعية ونوع المساعدة.", "Please select social category and assistance type."));
      return;
    }
    if (!aidForm.requested_amount || Number(aidForm.requested_amount) <= 0) {
      setAidError(tr("يرجى إدخال مبلغ مساعدة صالح أكبر من صفر.", "Please enter a valid requested amount."));
      return;
    }
    if (!aidPrivacyAccepted) {
      setAidError(tr("يرجى الموافقة على معالجة البيانات الشخصية والصحية قبل الإرسال.", "Please accept the privacy consent before submitting."));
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
          full_name: aidForm.full_name,
          national_id: aidForm.national_id,
          phone: aidForm.phone,
          marital_status: aidForm.marital_status,
          family_members_count: parseInt(aidForm.family_members_count, 10) || 1,
          monthly_income: parseFloat(aidForm.monthly_income) || 0,
          monthly_expenses: parseFloat(aidForm.monthly_expenses) || 0,
          social_status_category: aidForm.social_status_category,
          assistance_type: aidForm.assistance_type,
          requested_amount: parseFloat(aidForm.requested_amount) || 0,
          notes: aidForm.notes,
        }),
      });

      if (res.success && res.data) {
        setAidResult(res.data);
        setAidError(null);
      } else {
        setAidError(
          res?.message ||
            tr("تعذّر إرسال الطلب. يرجى التحقق من البيانات والمحاولة مرة أخرى.", "Failed to submit aid request.")
        );
      }
    } catch (err: unknown) {
      console.error("Failed to submit aid request", err);
      setAidError(
        err instanceof Error && err.message
          ? err.message
          : tr("حدث خطأ أثناء إرسال طلب المساعدة. يرجى المحاولة مرة أخرى.", "An error occurred while submitting your application.")
      );
    } finally {
      setSubmittingAid(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[520px] flex items-center justify-center bg-white rounded-2xl border border-[#E7E2D8] shadow-xs">
        <RefreshCw className="w-7 h-7 animate-spin text-[#102A43]" />
      </div>
    );
  }

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const NextStepIcon = isAr ? ChevronLeft : ChevronRight;
  const PrevStepIcon = isAr ? ChevronRight : ChevronLeft;

  const selectedProject = portalData?.projects.find((p) => p.id === selectedCampaignId) ?? null;
  const categoryLabelMap = {
    sadaqah: tr("صدقة عامة", "Sadaqah"),
    zakat: tr("زكاة مقيدة", "Zakat"),
    waqf: tr("مساهمة وقف", "Waqf"),
  };

  const transparencyUpdatedDate =
    portalData?.transparency?.updated_at || formatArabicDate(todayRiyadhIso());

  const themeStyles = {
    navy: {
      bg: "from-[#0B1F33] via-[#102A43] to-[#1B3A5C]",
      border: "border-[#C8A45D]/50",
      innerCard: "bg-white/10 border-[#C8A45D]/35",
    },
    gold: {
      bg: "from-[#3D2B10] via-[#5A3F16] to-[#3D2B10]",
      border: "border-[#E5C67B]/60",
      innerCard: "bg-white/10 border-[#E5C67B]/40",
    },
    slate: {
      bg: "from-[#1E293B] via-[#334155] to-[#1E293B]",
      border: "border-[#C8A45D]/40",
      innerCard: "bg-white/10 border-white/20",
    },
    bronze: {
      bg: "from-[#2D1E12] via-[#4A321F] to-[#2D1E12]",
      border: "border-[#D4AF37]/45",
      innerCard: "bg-white/10 border-[#D4AF37]/30",
    },
  }[giftTheme];

  const isTestMode = Boolean(demoMode || portalData?.tenant?.is_test_mode);
  const orgDisplayName =
    (!isAr && portalData?.tenant.ngo_name_en?.trim()) ||
    portalData?.tenant.ngo_name ||
    "";
  const rawLicense = String(portalData?.tenant.license_number || "").trim();
  const isTestLicense =
    Boolean(demoMode || portalData?.tenant?.is_demo) ||
    /^(TEST|DEMO|VER|نموذجي)/i.test(rawLicense);
  const transparencyPeriodStart =
    portalData?.transparency?.period_start || `01/01/${new Date().getFullYear()}`;
  const transparencyPeriodEnd =
    portalData?.transparency?.period_end || transparencyUpdatedDate;

  return (
    <div className="space-y-8 font-sans">
      {/* 2. PERSISTENT TEST DATA BANNER ABOVE ALL TABS */}
      {isTestMode && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#FAF6EC] border border-[#DFC996] text-xs text-[#6B4E16] font-semibold shadow-xs">
          <AlertTriangle className="w-4 h-4 text-[#8F6B24] shrink-0" />
          <span>
            {tr(
              "بيانات اختبارية — وضع التجربة مفعّل لهذه البوابة، ولا تُعد الأرقام أو الطلبات هنا معاملات مالية حقيقية.",
              "Test Data — Test mode is active on this portal; figures and submissions here are not live financial transactions."
            )}
          </span>
        </div>
      )}

      {/* 1. COMPACT HERO HEADER (Logo, Name, License, Donate & Apply CTAs) */}
      <section className="bg-[#102A43] text-white rounded-3xl px-6 py-6 sm:px-8 sm:py-7 shadow-xs border border-[#C8A45D]/25">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 border border-[#C8A45D]/40 shrink-0 flex items-center justify-center shadow-xs">
              <OrgLogo
                logoUrl={portalData?.tenant.logo_url}
                name={portalData?.tenant.ngo_name || ""}
                size="lg"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug truncate">
                {orgDisplayName}
              </h1>
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#E5D5B0]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#C8A45D]/35 font-medium tabular-nums">
                  {isTestLicense
                    ? tr("ترخيص اختباري (غير رسمي):", "Test License (Unofficial):")
                    : tr("ترخيص رقم:", "License:")}{" "}
                  {rawLicense || "—"}
                </span>
                {onBackToDashboard && user && !visitorPreview && (
                  <button
                    type="button"
                    onClick={onBackToDashboard}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer"
                  >
                    <BackIcon className="w-3.5 h-3.5" />
                    <span>{t("public_portal.back_to_dashboard")}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollToDonation()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C8A45D] hover:bg-[#B8934B] text-[#102A43] text-xs font-bold transition-colors cursor-pointer shadow-xs"
            >
              <Heart className="w-4 h-4" />
              <span>{tr("تبرع الآن", "Donate Now")}</span>
            </button>
            <button
              type="button"
              onClick={scrollToAid}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 text-white border border-white/25 text-xs font-bold transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>{tr("اطلب مساعدة", "Apply for Aid")}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. SINGLE-STRIP TRANSPARENCY BAR WITH UPDATE DATE */}
      {portalData?.transparency && (
        <section className="bg-white rounded-2xl border border-[#E7E2D8] shadow-xs px-5 py-4 sm:px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x lg:divide-x-reverse lg:divide-[#EEEAE2]">
            <div className="lg:px-5 first:lg:ps-0">
              <p className="text-xs text-zinc-500 font-medium">
                {tr("إجمالي التبرعات", "Total Donations")}
              </p>
              <p className="text-lg sm:text-xl font-bold text-[#102A43] mt-1 tabular-nums">
                {Number(portalData.transparency.donations_total || 0).toLocaleString("en-US")}{" "}
                <span className="text-xs font-semibold text-zinc-500">{t("common.sar")}</span>
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums leading-relaxed">
                {portalData.transparency.general_donations_total !== undefined
                  ? tr(
                      `منها ${Number(portalData.transparency.general_donations_total || 0).toLocaleString("en-US")} ر.س تبرعات عامة و${Number(portalData.transparency.campaigns_donations_total || 0).toLocaleString("en-US")} ر.س للحملات`,
                      `Includes ${Number(portalData.transparency.general_donations_total || 0).toLocaleString("en-US")} SAR general & ${Number(portalData.transparency.campaigns_donations_total || 0).toLocaleString("en-US")} SAR campaign donations`
                    )
                  : tr("يشمل التبرعات العامة وتبرعات الحملات", "Includes general & campaign donations")}
              </p>
            </div>

            <div className="lg:px-5">
              <p className="text-xs text-zinc-500 font-medium">
                {tr("ريع الأوقاف", "Waqf Revenue")}
              </p>
              <p className="text-lg sm:text-xl font-bold text-[#8F6B24] mt-1 tabular-nums">
                {Number(portalData.transparency.waqf_rent_collected || 0).toLocaleString("en-US")}{" "}
                <span className="text-xs font-semibold text-zinc-500">{t("common.sar")}</span>
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
                {tr(
                  "إيجارات وعوائد الأوقاف المحصّلة (منفصلة عن التبرعات)",
                  "Collected Waqf rental revenue (separate from donations)"
                )}
              </p>
            </div>

            <div className="lg:px-5">
              <p className="text-xs text-zinc-500 font-medium">
                {tr("المساعدات المصروفة", "Aid Disbursed")}
              </p>
              <p className="text-lg sm:text-xl font-bold text-[#102A43] mt-1 tabular-nums">
                {Number(portalData.transparency.aid_disbursed_total || 0).toLocaleString("en-US")}{" "}
                <span className="text-xs font-semibold text-zinc-500">{t("common.sar")}</span>
              </p>
            </div>

            <div className="lg:px-5 last:lg:pe-0">
              <p className="text-xs text-zinc-500 font-medium">
                {tr("المستفيدون النشطون", "Active Beneficiaries")}
              </p>
              <p className="text-lg sm:text-xl font-bold text-[#102A43] mt-1 tabular-nums">
                {Number(
                  portalData.transparency.beneficiaries_count ??
                    portalData.transparency.beneficiaries_served ??
                    0
                ).toLocaleString("en-US")}
              </p>
            </div>
          </div>

          <div className="mt-3.5 pt-3 border-t border-[#F1EDE5] flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#8F6B24]" />
                <span>
                  {tr("الفترة:", "Period:")}{" "}
                  <bdi dir="ltr" className="font-semibold text-[#102A43] tabular-nums">
                    {transparencyPeriodStart} – {transparencyPeriodEnd}
                  </bdi>
                </span>
              </span>
              <span className="text-zinc-300 hidden sm:inline">•</span>
              <span>
                {tr("تاريخ التحديث:", "Updated:")}{" "}
                <bdi dir="ltr" className="font-semibold text-[#102A43] tabular-nums">
                  {transparencyUpdatedDate}
                </bdi>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("transparency")}
              className="font-semibold text-[#102A43] hover:text-[#8F6B24] transition-colors cursor-pointer"
            >
              {tr("تفاصيل الإفصاح", "Disclosure details")}
            </button>
          </div>
        </section>
      )}

      {/* NAVIGATION TABS */}
      <nav className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-1.5 bg-white rounded-2xl border border-[#E7E2D8] shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab("donate")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "donate"
              ? "bg-[#102A43] text-white shadow-xs"
              : "text-zinc-600 hover:text-[#102A43] hover:bg-[#FAF9F6]"
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>{t("public_portal.tab_donate")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("apply")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "apply"
              ? "bg-[#102A43] text-white shadow-xs"
              : "text-zinc-600 hover:text-[#102A43] hover:bg-[#FAF9F6]"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{t("public_portal.tab_apply_aid")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("transparency")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "transparency"
              ? "bg-[#102A43] text-white shadow-xs"
              : "text-zinc-600 hover:text-[#102A43] hover:bg-[#FAF9F6]"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{t("public_portal.tab_transparency")}</span>
        </button>
      </nav>

      {/* TAB 1: CAMPAIGN CARDS + SINGLE DONATION CARD WITH SUMMARY */}
      {activeTab === "donate" && (
        <div className="space-y-8">
          {/* 3. CAMPAIGN CARDS GRID */}
          {portalData && portalData.projects.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#102A43]">
                  {tr("الحملات والمشاريع", "Campaigns & Projects")}
                </h2>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {portalData.projects.length} {tr("مشاريع", "projects")}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {portalData.projects.map((proj, idx) => {
                  const isSelected = selectedCampaignId === proj.id;
                  const goal = Number(proj.goal_amount ?? proj.allocated_budget ?? 0);
                  const raised = Number(proj.raised_amount ?? proj.spent_amount ?? 0);
                  const remaining =
                    proj.target_remaining !== undefined
                      ? Math.max(0, Number(proj.target_remaining))
                      : Math.max(0, goal - raised);
                  const pct = Math.min(100, Math.max(0, Number(proj.completion_percentage) || 0));
                  const benCount = Number(proj.beneficiaries_count || 0);
                  const donationsCount = Number(proj.donations_count || 0);
                  const projTitle = (!isAr && proj.name_en?.trim()) || proj.name;

                  const titleText = `${proj.name || ""} ${proj.name_en || ""}`.toLowerCase();
                  const coverSrc =
                    proj.image_url ||
                    (titleText.includes("كسوة") ||
                    titleText.includes("شتاء") ||
                    titleText.includes("بطاني") ||
                    titleText.includes("ملابس") ||
                    titleText.includes("winter") ||
                    titleText.includes("cloth")
                      ? "/images/campaigns/winter-clothing.jpg"
                      : titleText.includes("تعليم") ||
                        titleText.includes("يتيم") ||
                        titleText.includes("أيتام") ||
                        titleText.includes("تأهيل") ||
                        titleText.includes("educat") ||
                        titleText.includes("orphan")
                      ? "/images/campaigns/community-support.jpg"
                      : "/images/campaigns/family-care.jpg");

                  const campaignDesc =
                    (!isAr && proj.description_en?.trim()) ||
                    proj.description?.trim() ||
                    null;

                  return (
                    <article
                      key={proj.id}
                      className={`bg-white rounded-2xl border overflow-hidden shadow-xs transition-all flex flex-col justify-between ${
                        isSelected
                          ? "border-[#102A43] ring-1 ring-[#102A43]"
                          : "border-[#E7E2D8] hover:border-[#C8A45D]"
                      }`}
                    >
                      <div>
                        {/* Real Editorial Campaign Photo */}
                        <div className="h-44 relative overflow-hidden bg-[#102A43]">
                          <img
                            src={coverSrc}
                            alt={proj.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/45 via-transparent to-transparent pointer-events-none" />
                          <span className="absolute top-3 start-3 px-2.5 py-0.5 rounded-full bg-[#102A43]/85 border border-[#C8A45D]/50 text-[#E5D5B0] text-[11px] font-semibold backdrop-blur-xs">
                            {proj.code}
                          </span>
                        </div>

                        <div className="p-5 space-y-4">
                          <div className="space-y-1.5">
                            <h3 className="text-sm font-bold text-[#102A43] leading-snug">
                              {projTitle}
                            </h3>
                            {campaignDesc ? (
                              <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                                {campaignDesc}
                              </p>
                            ) : proj.cost_center_name ? (
                              <p className="text-xs text-zinc-500 leading-relaxed">
                                {tr("البرنامج:", "Program:")} {proj.cost_center_name}
                              </p>
                            ) : null}
                          </div>

                          {/* Progress bar */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="font-bold text-[#102A43]">{pct}%</span>
                              <span className="text-zinc-500">
                                {tr("المتبقي:", "Remaining:")}{" "}
                                <strong className="text-[#8F6B24]">
                                  {remaining.toLocaleString("en-US")} {t("common.sar")}
                                </strong>
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-[#EFECE5] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#C8A45D] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {/* Collected, Beneficiaries & End Date */}
                          <div className="space-y-2 pt-2 border-t border-[#F2EFE8] text-xs tabular-nums">
                            <div className="flex items-center justify-between">
                              <span className="text-zinc-600">
                                {tr("تم جمع:", "Raised:")}{" "}
                                <strong className="text-[#102A43]">
                                  {raised.toLocaleString("en-US")} {t("common.sar")}
                                </strong>
                              </span>
                              <span className="inline-flex items-center gap-1 text-zinc-600 font-medium">
                                <Users className="w-3.5 h-3.5 text-[#8F6B24]" />
                                <span>
                                  {benCount > 0
                                    ? `${benCount.toLocaleString("en-US")} ${tr("مستفيد مستهدف", "target beneficiaries")}`
                                    : `${donationsCount.toLocaleString("en-US")} ${tr("مساهمة", "donations")}`}
                                </span>
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                              <Calendar className="w-3.5 h-3.5 text-[#8F6B24] shrink-0" />
                              <span>
                                {proj.end_date
                                  ? `${tr("موعد الانتهاء:", "Ends:")} ${formatArabicDate(proj.end_date)}`
                                  : tr("موعد الانتهاء: حملة مفتوحة", "End date: Open campaign")}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="px-5 pb-5">
                        <button
                          type="button"
                          onClick={() => scrollToDonation(proj.id)}
                          className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-[#C8A45D] hover:bg-[#B8934B] text-[#102A43]"
                              : "bg-[#102A43] hover:bg-[#1B3A5C] text-white"
                          }`}
                        >
                          {isSelected
                            ? tr("الحملة المختارة — تبرع الآن", "Selected — Donate Now")
                            : tr("تبرع لهذه الحملة", "Donate to Campaign")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* 5. SINGLE DONATION CARD WITH PRE-SUBMISSION SUMMARY */}
          <section
            ref={donationFormRef}
            className="max-w-3xl mx-auto bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs space-y-6"
          >
            {donationReceipt ? (
              <div className="text-center py-8 space-y-5">
                <div className="w-16 h-16 rounded-full bg-[#F5F1E8] text-[#8F6B24] border border-[#E5DEC9] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-[#102A43]">
                  {t("public_portal.donation_success_title")}
                </h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
                  {t("public_portal.donation_success_desc")}
                </p>

                <div className="max-w-sm mx-auto p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E2D8] text-start space-y-2.5 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{t("vouchers.voucher_number")}:</span>
                    <span className="font-bold text-[#102A43]">
                      {donationReceipt.receipt_voucher.voucher_number}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{t("common.amount")}:</span>
                    <span className="font-bold text-[#8F6B24]">
                      {Number(donationReceipt.receipt_voucher.amount).toLocaleString("en-US")}{" "}
                      {t("common.sar")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{t("common.date")}:</span>
                    <span className="text-[#102A43]">
                      {formatArabicDate(donationReceipt.receipt_voucher.voucher_date)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {(isGift || donationReceipt.cart?.is_gift) && (
                    <button
                      type="button"
                      onClick={() => setShowGiftCardModal(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C8A45D] hover:bg-[#B8934B] text-[#102A43] rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{t("public_portal.view_gift_card_btn")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDonationReceipt(null);
                      setIsGift(false);
                      setRecipientName("");
                      setGiftMessage("");
                    }}
                    className="px-6 py-2.5 bg-[#102A43] text-white rounded-xl text-xs font-bold hover:bg-[#1B3A5C] cursor-pointer"
                  >
                    {tr("تبرع جديد", "New Donation")}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleProcessDonation} className="space-y-6">
                <div className="border-b border-[#F1EDE5] pb-4">
                  <h2 className="text-base font-bold text-[#102A43]">
                    {t("public_portal.donate_card_title")}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1">
                    {tr("اختر المجال والمبلغ وراجع الملخص قبل إتمام التبرع.", "Choose a campaign and amount, then review the summary before confirming.")}
                  </p>
                </div>

                {/* Campaign Select */}
                {portalData && portalData.projects.length > 0 && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#102A43]">
                      {tr("الحملة أو المشروع", "Campaign / Project")}
                    </label>
                    <select
                      value={selectedCampaignId ?? ""}
                      onChange={(e) => setSelectedCampaignId(Number(e.target.value) || null)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-xs font-semibold text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                    >
                      {portalData.projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {(!isAr && p.name_en?.trim()) || p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Donation Category */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#102A43]">
                    {tr("تصنيف التبرع", "Donation Category")}
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(["sadaqah", "zakat", "waqf"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setDonationCategory(cat)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          donationCategory === cat
                            ? "border-[#102A43] bg-[#102A43] text-white"
                            : "border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] hover:border-[#C8A45D]"
                        }`}
                      >
                        {categoryLabelMap[cat]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Amount Selection */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-[#102A43]">
                    {t("common.amount")}
                  </label>
                  <div className="grid grid-cols-4 gap-2.5">
                    {["100", "300", "500", "1000"].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDonationAmount(preset)}
                        className={`py-2.5 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer border ${
                          donationAmount === preset
                            ? "bg-[#C8A45D] text-[#102A43] border-[#C8A45D]"
                            : "bg-[#FAF9F6] text-[#102A43] border-[#E2DDD2] hover:border-[#C8A45D]"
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
                      className="w-full h-11 text-sm tabular-nums font-bold px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                    />
                    <span className="absolute end-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">
                      {t("common.sar")}
                    </span>
                  </div>
                </div>

                {/* Donor Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#102A43] mb-1.5">
                      {t("public_portal.donor_name")}
                    </label>
                    <input
                      type="text"
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder={t("common.anonymous_donor")}
                      className="w-full h-11 text-xs px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#102A43] mb-1.5">
                      {t("public_portal.donor_phone")}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      inputMode="numeric"
                      maxLength={10}
                      value={donorPhone}
                      onChange={(e) => setDonorPhone(sanitizeSaudiPhone(e.target.value))}
                      placeholder="05XXXXXXXX"
                      className="w-full h-11 text-xs tabular-nums text-start px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                    />
                  </div>
                </div>

                {/* Gift Donation Option */}
                <div className="p-4 rounded-xl border border-[#E7E2D8] bg-[#FAF9F6] space-y-4">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isGift}
                      onChange={(e) => setIsGift(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#102A43] border-zinc-300"
                    />
                    <div className="flex items-center gap-2">
                      <Gift className="w-4 h-4 text-[#8F6B24]" />
                      <span className="text-xs font-bold text-[#102A43]">
                        {t("public_portal.is_gift_checkbox")}
                      </span>
                    </div>
                  </label>

                  {isGift && (
                    <div className="space-y-4 pt-3 border-t border-[#E7E2D8]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#102A43] mb-1">
                            {t("public_portal.recipient_name")}
                          </label>
                          <input
                            type="text"
                            required={isGift}
                            value={recipientName}
                            onChange={(e) => setRecipientName(e.target.value)}
                            className="w-full h-10 text-xs px-3 rounded-xl border border-[#E2DDD2] bg-white text-[#102A43] focus:outline-none focus:border-[#102A43]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#102A43] mb-1">
                            {t("public_portal.recipient_phone")}
                          </label>
                          <input
                            type="tel"
                            dir="ltr"
                            inputMode="numeric"
                            maxLength={10}
                            placeholder="05XXXXXXXX"
                            value={recipientPhone}
                            onChange={(e) => setRecipientPhone(sanitizeSaudiPhone(e.target.value))}
                            className="w-full h-10 text-xs tabular-nums px-3 rounded-xl border border-[#E2DDD2] bg-white text-[#102A43] focus:outline-none focus:border-[#102A43]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#102A43] mb-1">
                            {t("public_portal.occasion_label")}
                          </label>
                          <select
                            value={occasion}
                            onChange={(e) => setOccasion(e.target.value)}
                            className="w-full h-10 text-xs px-3 rounded-xl border border-[#E2DDD2] bg-white text-[#102A43] focus:outline-none focus:border-[#102A43]"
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
                          <label className="block text-xs font-semibold text-[#102A43] mb-1">
                            {t("public_portal.gift_theme_label")}
                          </label>
                          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                            {[
                              { id: "navy", label: "كحلي", color: "bg-[#102A43]" },
                              { id: "gold", label: "ذهبي", color: "bg-[#C8A45D]" },
                              { id: "slate", label: "رمادي", color: "bg-slate-700" },
                              { id: "bronze", label: "برونزي", color: "bg-[#7C4D1E]" },
                            ].map((th) => (
                              <button
                                key={th.id}
                                type="button"
                                onClick={() => setGiftTheme(th.id as any)}
                                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                                  giftTheme === th.id
                                    ? "border-[#102A43] bg-white text-[#102A43] ring-1 ring-[#102A43]"
                                    : "border-[#E2DDD2] text-zinc-600 hover:bg-white"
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
                        <label className="block text-xs font-semibold text-[#102A43] mb-1">
                          {t("public_portal.gift_message_label")}
                        </label>
                        <textarea
                          rows={2}
                          value={giftMessage}
                          onChange={(e) => setGiftMessage(e.target.value)}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-[#E2DDD2] bg-white text-[#102A43] focus:outline-none focus:border-[#102A43]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Payment Method Selector (Hidden in Test Mode) */}
                {!isTestMode && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#102A43]">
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
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            paymentMethod === method.id
                              ? "border-[#102A43] bg-[#102A43] text-white"
                              : "border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] hover:border-[#C8A45D]"
                          }`}
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{method.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isTestMode && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF6EC] border border-[#E5D5B0] text-xs text-[#6B4E16] font-semibold">
                    <AlertTriangle className="w-4 h-4 text-[#8F6B24] shrink-0 mt-0.5" />
                    <span>
                      {tr("وضع التجربة: لا يتم خصم أي مبالغ مالية حقيقية.", "Test Mode: No live financial charges will be processed.")}
                    </span>
                  </div>
                )}

                {/* PRE-SUBMISSION SUMMARY BOX */}
                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#102A43]">
                    {tr("ملخص التبرع قبل الإتمام", "Donation Summary")}
                  </p>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">{tr("الحملة / المجال:", "Campaign:")}</span>
                      <span className="font-semibold text-[#102A43]">
                        {(!isAr && selectedProject?.name_en?.trim()) ||
                          selectedProject?.name ||
                          tr("تبرع عام", "General Donation")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">{tr("التصنيف:", "Category:")}</span>
                      <span className="font-semibold text-[#102A43]">
                        {categoryLabelMap[donationCategory]}
                      </span>
                    </div>
                    {isGift && recipientName.trim() && (
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500">{tr("إهداء إلى:", "Gift to:")}</span>
                        <span className="font-semibold text-[#8F6B24]">{recipientName}</span>
                      </div>
                    )}
                    <div className="pt-2 mt-2 border-t border-[#E7E2D8] flex items-center justify-between text-sm">
                      <span className="font-bold text-[#102A43]">{tr("الإجمالي:", "Total:")}</span>
                      <span className="font-bold text-[#102A43] tabular-nums">
                        {Number(donationAmount || 0).toLocaleString("en-US")} {t("common.sar")}
                      </span>
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-zinc-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded accent-[#102A43] border-zinc-300"
                  />
                  <span>
                    {isAr ? (
                      <>
                        أوافق على{" "}
                        <a href="/terms" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                          الشروط والأحكام
                        </a>{" "}
                        و
                        <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                          سياسة الخصوصية
                        </a>{" "}
                        للتبرع الإلكتروني.
                      </>
                    ) : (
                      <>
                        I agree to the{" "}
                        <a href="/terms" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                          Terms &amp; Conditions
                        </a>{" "}
                        and{" "}
                        <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                          Privacy Policy
                        </a>
                        .
                      </>
                    )}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submittingDonation}
                  className="w-full py-3.5 bg-[#102A43] hover:bg-[#1B3A5C] text-white rounded-xl text-sm font-bold shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Heart className="w-4 h-4 text-[#C8A45D]" />
                  <span>
                    {submittingDonation
                      ? t("common.loading")
                      : demoMode
                      ? tr("معاينة إتمام التبرع (تجريبي)", "Preview Donation (Demo)")
                      : t("public_portal.confirm_donation")}
                  </span>
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {/* 6. TAB 2: CITIZEN ASSISTANCE APPLICATION (3 NUMBERED STEPS) */}
      {activeTab === "apply" && (
        <section
          ref={aidFormRef}
          className="max-w-3xl mx-auto bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 space-y-6 shadow-xs"
        >
          {aidResult ? (
            <div className="text-center py-8 space-y-5">
              <div className="w-16 h-16 rounded-full bg-[#F5F1E8] text-[#8F6B24] border border-[#E5DEC9] flex items-center justify-center mx-auto">
                <FileCheck2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-[#102A43]">
                {t("public_portal.app_success_title")}
              </h3>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                {t("public_portal.app_success_desc")}
              </p>

              <div className="max-w-sm mx-auto p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E2D8] text-start space-y-2 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("public_portal.request_number")}:</span>
                  <span className="font-bold text-[#102A43]">{aidResult.request_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("public_portal.file_number")}:</span>
                  <span className="font-bold text-[#8F6B24]">{aidResult.file_number}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAidResult(null);
                  setAidStep(1);
                }}
                className="px-6 py-2.5 bg-[#102A43] text-white rounded-xl text-xs font-bold hover:bg-[#1B3A5C] cursor-pointer"
              >
                {tr("تقديم طلب جديد", "Submit Another Request")}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitAidApplication} className="space-y-6 text-xs">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#102A43]">
                  {t("public_portal.apply_card_title")}
                </h2>
                <p className="text-xs text-zinc-500">
                  {tr("أكمل الخطوات الثلاث لتقديم طلب المساعدة للجمعية.", "Complete the 3 short steps to submit your request.")}
                </p>
              </div>

              {/* Numbered Stepper */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {[
                  { n: 1 as const, label: tr("البيانات الأساسية", "Basic Info") },
                  { n: 2 as const, label: tr("الأسرة والدخل", "Family & Income") },
                  { n: 3 as const, label: tr("المساعدة والمراجعة", "Aid & Review") },
                ].map((s) => {
                  const active = aidStep === s.n;
                  const done = aidStep > s.n;
                  return (
                    <button
                      key={s.n}
                      type="button"
                      onClick={() => {
                        if (s.n < aidStep) setAidStep(s.n);
                      }}
                      className={`p-3 rounded-xl border text-start transition-colors flex items-center gap-2.5 ${
                        active
                          ? "border-[#102A43] bg-[#102A43] text-white"
                          : done
                          ? "border-[#C8A45D] bg-[#FAF6EC] text-[#102A43] cursor-pointer"
                          : "border-[#E7E2D8] bg-[#FAF9F6] text-zinc-500"
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                          active
                            ? "bg-[#C8A45D] text-[#102A43]"
                            : done
                            ? "bg-[#102A43] text-white"
                            : "bg-white border border-[#DDD7C9] text-zinc-500"
                        }`}
                      >
                        {s.n}
                      </span>
                      <span className="font-bold truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>

              {aidError && (
                <div className="flex items-start gap-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{aidError}</span>
                </div>
              )}

              {/* STEP 1 */}
              {aidStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.full_name")} <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={aidForm.full_name}
                        onChange={(e) => setAidForm({ ...aidForm, full_name: e.target.value })}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.national_id")} <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={aidForm.national_id}
                        onChange={(e) => setAidForm({ ...aidForm, national_id: e.target.value })}
                        className="w-full h-11 tabular-nums px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#102A43] mb-1.5">
                      {t("public_portal.phone")} <span className="text-rose-600">*</span>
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
                      onChange={(e) =>
                        setAidForm({ ...aidForm, phone: sanitizeSaudiPhone(e.target.value) })
                      }
                      className="w-full h-11 tabular-nums px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                    />
                  </div>
                </div>
              )}

              {/* STEP 2 */}
              {aidStep === 2 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.marital_status")} <span className="text-rose-600">*</span>
                      </label>
                      <select
                        required
                        value={aidForm.marital_status}
                        onChange={(e) =>
                          setAidForm({ ...aidForm, marital_status: e.target.value })
                        }
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      >
                        <option value="">{tr("اختر الحالة الاجتماعية...", "Select marital status...")}</option>
                        <option value="married">{t("beneficiaries.marital_married")}</option>
                        <option value="single">{t("beneficiaries.marital_single")}</option>
                        <option value="widowed">{t("beneficiaries.marital_widowed")}</option>
                        <option value="divorced">{t("beneficiaries.marital_divorced")}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.family_count")} <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={aidForm.family_members_count}
                        onChange={(e) =>
                          setAidForm({
                            ...aidForm,
                            family_members_count: e.target.value,
                          })
                        }
                        className="w-full h-11 tabular-nums px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.monthly_income")} <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={aidForm.monthly_income}
                        onChange={(e) =>
                          setAidForm({ ...aidForm, monthly_income: e.target.value })
                        }
                        className="w-full h-11 tabular-nums px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.monthly_expenses")} <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={aidForm.monthly_expenses}
                        onChange={(e) =>
                          setAidForm({ ...aidForm, monthly_expenses: e.target.value })
                        }
                        className="w-full h-11 tabular-nums px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3 */}
              {aidStep === 3 && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.assistance_category")} <span className="text-rose-600">*</span>
                      </label>
                      <select
                        required
                        value={aidForm.social_status_category}
                        onChange={(e) =>
                          setAidForm({ ...aidForm, social_status_category: e.target.value })
                        }
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      >
                        <option value="">{tr("اختر الفئة...", "Select category...")}</option>
                        <option value="impoverished">{t("beneficiaries.cat_impoverished")}</option>
                        <option value="orphans">{t("beneficiaries.cat_orphans")}</option>
                        <option value="widows">{t("beneficiaries.cat_widows")}</option>
                        <option value="special_needs">{t("beneficiaries.cat_special_needs")}</option>
                        <option value="chronic_illness">{t("beneficiaries.cat_chronic_illness")}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {tr("نوع المساعدة", "Assistance Type")} <span className="text-rose-600">*</span>
                      </label>
                      <select
                        required
                        value={aidForm.assistance_type}
                        onChange={(e) => setAidForm({ ...aidForm, assistance_type: e.target.value })}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      >
                        <option value="">{tr("اختر نوع المساعدة...", "Select assistance type...")}</option>
                        <option value="مساعدة مالية">{tr("مساعدة مالية", "Financial Cash Aid")}</option>
                        <option value="دعم إيجار وسكن">{tr("دعم إيجار وسكن", "Rent & Housing Relief")}</option>
                        <option value="دعم علاجي وطبي">{tr("دعم علاجي وطبي", "Medical Support")}</option>
                        <option value="دعم تعليمي">{tr("دعم تعليمي", "Educational Support")}</option>
                        <option value="سلة غذائية">{tr("سلة غذائية", "Food Basket")}</option>
                        <option value="مساعدة طارئة">{tr("مساعدة طارئة", "Emergency Aid")}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-[#102A43] mb-1.5">
                        {t("public_portal.requested_amount")} <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={aidForm.requested_amount}
                        onChange={(e) =>
                          setAidForm({
                            ...aidForm,
                            requested_amount: e.target.value,
                          })
                        }
                        className="w-full h-11 tabular-nums font-bold px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#102A43] mb-1.5">
                      {t("public_portal.notes_details")}
                    </label>
                    <textarea
                      rows={3}
                      value={aidForm.notes}
                      onChange={(e) => setAidForm({ ...aidForm, notes: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white"
                    />
                  </div>

                  {/* PRE-SUBMISSION SUMMARY FOR AID APPLICATION */}
                  <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-4 space-y-2">
                    <p className="text-xs font-bold text-[#102A43]">
                      {tr("ملخص بيانات الطلب قبل الإرسال", "Application Summary")}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-zinc-500">{tr("الاسم:", "Name:")}</span>
                        <span className="font-semibold text-[#102A43]">{aidForm.full_name || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">{tr("الجوال:", "Phone:")}</span>
                        <span className="font-semibold text-[#102A43] tabular-nums" dir="ltr">{aidForm.phone || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">{tr("أفراد الأسرة:", "Family:")}</span>
                        <span className="font-semibold text-[#102A43] tabular-nums">{aidForm.family_members_count || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">{tr("الدخل / المصروفات:", "Income / Expenses:")}</span>
                        <span className="font-semibold text-[#102A43] tabular-nums">
                          {aidForm.monthly_income || 0} / {aidForm.monthly_expenses || 0} {t("common.sar")}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">{tr("نوع المساعدة:", "Type:")}</span>
                        <span className="font-semibold text-[#102A43]">{aidForm.assistance_type || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">{tr("المبلغ المطلوب:", "Requested:")}</span>
                        <span className="font-bold text-[#8F6B24] tabular-nums">
                          {aidForm.requested_amount ? `${Number(aidForm.requested_amount).toLocaleString("en-US")} ${t("common.sar")}` : "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SENSITIVE DATA PRIVACY CONSENT */}
                  <label className="flex items-start gap-2.5 text-xs text-zinc-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      required
                      checked={aidPrivacyAccepted}
                      onChange={(e) => setAidPrivacyAccepted(e.target.checked)}
                      className="mt-0.5 rounded accent-[#102A43] border-zinc-300"
                    />
                    <span>
                      {isAr ? (
                        <>
                          أوافق على معالجة بيانات الهوية الوطنية والدخل الشهري والحالة الاجتماعية والصحية لغرض دراسة طلب المساعدة وفق{" "}
                          <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                            سياسة الخصوصية
                          </a>
                          . <span className="text-rose-600">*</span>
                        </>
                      ) : (
                        <>
                          I consent to the processing of my National ID, income, social, and health information for evaluating this aid request under the{" "}
                          <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                            Privacy Policy
                          </a>
                          . <span className="text-rose-600">*</span>
                        </>
                      )}
                    </span>
                  </label>
                </div>
              )}

              {/* Stepper Footer Actions */}
              <div className="pt-3 border-t border-[#F1EDE5] flex items-center justify-between gap-3">
                {aidStep > 1 ? (
                  <button
                    type="button"
                    onClick={() => setAidStep((prev) => (prev === 3 ? 2 : 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#E2DDD2] bg-white hover:bg-[#FAF9F6] text-[#102A43] font-bold cursor-pointer"
                  >
                    <PrevStepIcon className="w-4 h-4" />
                    <span>{tr("السابق", "Back")}</span>
                  </button>
                ) : (
                  <span />
                )}

                {aidStep < 3 ? (
                  <button
                    type="button"
                    onClick={handleAidNextStep}
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#1B3A5C] text-white font-bold cursor-pointer"
                  >
                    <span>{tr("التالي", "Next")}</span>
                    <NextStepIcon className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submittingAid}
                    className="px-6 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#1B3A5C] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {submittingAid
                      ? t("common.loading")
                      : demoMode
                      ? tr("معاينة تقديم الطلب (تجريبي)", "Preview Submission (Demo)")
                      : t("public_portal.submit_app_btn")}
                  </button>
                )}
              </div>
            </form>
          )}
        </section>
      )}

      {/* TAB 3: TRANSPARENCY DISCLOSURES & AWQAF */}
      {activeTab === "transparency" && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-[#E7E2D8] shadow-xs space-y-1">
            <h2 className="text-base font-bold text-[#102A43]">
              {t("public_portal.tab_transparency")}
            </h2>
            <p className="text-xs text-zinc-500">
              {portalData?.disclosures.length
                ? t("public_portal.transparency_public_desc")
                : tr(
                    "ملخص الأرقام المنشورة من سجلات الجمعية — لا توجد مستندات إفصاح منشورة بعد.",
                    "Summary of published figures from organization records — no disclosure documents published yet."
                  )}
            </p>
          </div>

          {portalData?.disclosures.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-[#E7E2D8] text-center text-xs text-zinc-500">
              {tr("لا توجد مستندات منشورة بعد.", "No disclosure documents published yet.")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {portalData?.disclosures.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white p-5 rounded-2xl border border-[#E7E2D8] hover:border-[#C8A45D] transition-all space-y-3 shadow-xs flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5F1E8] text-[#8F6B24] border border-[#E5DEC9] tabular-nums">
                        {doc.year}
                      </span>
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        {doc.published_date ? formatArabicDate(doc.published_date.split("T")[0]) : ""}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#102A43] leading-snug">
                      {doc.title}
                    </h3>

                    {doc.description && (
                      <p className="text-xs text-zinc-500 leading-relaxed">
                        {doc.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#F1EDE5] flex items-center justify-between">
                    <span className="text-xs text-zinc-500 font-medium">
                      {isAr
                        ? ({
                            financial_report: "تقرير مالي",
                            governance_policy: "سياسة الحوكمة",
                            annual_report: "تقرير سنوي",
                            financial_audit: "مراجعة مالية",
                            bylaws: "اللائحة الأساسية",
                            board_formation: "تشكيل المجلس",
                            ncnp_license: "شهادة الترخيص",
                          } as Record<string, string>)[doc.document_type] || "مستند"
                        : doc.document_type}
                    </span>
                    <a
                      href={doc.file_url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#102A43] hover:text-[#8F6B24]"
                    >
                      <span>{t("common.view")}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Awqaf List (Inside Transparency Tab) */}
          {portalData && portalData.awqaf.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E7E2D8] p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[#F1EDE5]">
                <Building2 className="w-4 h-4 text-[#8F6B24]" />
                <h3 className="text-sm font-bold text-[#102A43]">
                  {t("donors.tab_awqaf")}
                </h3>
              </div>
              <p className="text-xs text-zinc-500">{t("public_portal.awqaf_public_desc")}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {portalData.awqaf.map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E2D8] space-y-1.5"
                  >
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-[#102A43]">{w.waqf_name}</span>
                      <span className="font-bold text-[#8F6B24] tabular-nums">
                        {Number(w.annual_rental_value).toLocaleString("en-US")} {t("common.sar")}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                      {w.waqf_condition_text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* GIFT CARD MODAL */}
      {showGiftCardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl border border-[#E7E2D8] max-w-xl w-full overflow-hidden p-6 space-y-5">
            <div className="flex items-center justify-between pb-2 border-b border-[#F1EDE5]">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#8F6B24]" />
                <h3 className="text-sm font-bold text-[#102A43]">
                  {t("public_portal.gift_card_modal_title")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGiftCardModal(false)}
                className="text-zinc-400 hover:text-[#102A43] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-8 rounded-2xl bg-gradient-to-br ${themeStyles.bg} text-white border-2 ${themeStyles.border} shadow-md relative overflow-hidden space-y-6 text-center`}
            >
              <div className="space-y-1.5">
                <span className="text-xs text-[#E5D5B0] block">{portalData?.tenant.ngo_name}</span>
                <h2 className="text-xl sm:text-2xl font-bold text-[#E5C67B]">
                  بطاقة إهداء أثر مبارك
                </h2>
                <div className="w-24 h-0.5 bg-gradient-to-r from-transparent via-[#C8A45D] to-transparent mx-auto" />
              </div>

              <div className="space-y-3 py-2">
                <div className="space-y-1">
                  <span className="text-xs text-[#E5D5B0]/85 block">
                    {t("public_portal.gift_card_to")}
                  </span>
                  <div className="text-2xl font-bold text-white">
                    {recipientName || "العزيز الغالي"}
                  </div>
                </div>

                <div className="inline-block px-4 py-1 rounded-full text-xs font-bold bg-white/10 text-[#E5C67B] border border-white/20">
                  بمناسبة: {t(`public_portal.occasion_${occasion}`)}
                </div>

                {giftMessage && (
                  <p className="text-xs text-white/90 leading-relaxed max-w-md mx-auto pt-2 px-4">
                    &ldquo;{giftMessage}&rdquo;
                  </p>
                )}
              </div>

              <div
                className={`p-4 rounded-xl ${themeStyles.innerCard} border text-start flex items-center justify-between text-xs`}
              >
                <div>
                  <span className="text-[#E5D5B0]/80 block">
                    {t("public_portal.gift_card_dedication")}
                  </span>
                  <span className="font-bold text-white text-sm">
                    {donorName || t("common.anonymous_donor")}
                  </span>
                  <span className="block text-white/75 mt-1">
                    المشروع: {selectedProject?.name || "الصدقة الجارية"}
                  </span>
                </div>
                <div className="text-end tabular-nums">
                  <span className="text-[#E5D5B0]/80 block">قيمة التبرع</span>
                  <span className="font-bold text-[#E5C67B] text-base">
                    {Number(donationAmount || 0).toLocaleString("en-US")} {t("common.sar")}
                  </span>
                  <span className="block text-white/70">
                    {donationReceipt?.receipt_voucher?.voucher_number}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-white/10 text-xs text-white/75">
                <div className="flex items-center gap-2 text-start">
                  <QrCode className="w-8 h-8 text-[#E5C67B] shrink-0" />
                  <span className="leading-tight">
                    {t("public_portal.gift_card_barcode_note")}
                    <br />
                    ترخيص رقم: {portalData?.tenant.license_number}
                  </span>
                </div>
                <div className="text-end">
                  <span className="font-semibold text-[#E5C67B] block">منصة يُمنان</span>
                  <span className="text-white/70">إيصال إلكتروني</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#C8A45D] hover:bg-[#B8934B] text-[#102A43] rounded-xl text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t("public_portal.print_gift_card")}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGiftCardModal(false)}
                className="px-4 py-2.5 bg-[#102A43] hover:bg-[#1B3A5C] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. VOLUNTEERING SECTION ONLY ONCE AT THE BOTTOM OF THE MAIN VIEW (NOT REPEATED UNDER OTHER TABS) */}
      {activeTab === "donate" && portalData && portalData.tenant.id > 0 && (
        <PublicVolunteerCard tenantId={portalData.tenant.id} isAr={isAr} />
      )}
    </div>
  );
}
