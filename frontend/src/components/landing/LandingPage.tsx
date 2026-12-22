"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../ui/ToastProvider";
import { BrandLogo } from "../ui/BrandLogo";
import { apiRequest } from "../../lib/api";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  Boxes,
  Building2,
  Car,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Globe,
  HandHeart,
  Heart,
  Landmark,
  Lock,
  Mail,
  Menu,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  X,
  XCircle,
} from "lucide-react";

type PreviewModule = "finance" | "governance" | "beneficiaries" | "awqaf";
type RoleTab = "chairman" | "ceo" | "accountant" | "researcher" | "waqf";

export function LandingPage() {
  const { locale, toggleLocale } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAr = locale === "ar";

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreview, setActivePreview] = useState<PreviewModule>("finance");
  const [activeRoleTab, setActiveRoleTab] = useState<RoleTab>("chairman");
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [requestForm, setRequestForm] = useState({
    orgName: "",
    orgType: "association",
    licenseNumber: "",
    email: "",
    phone: "",
  });
  const [submitted, setSubmitted] = useState(false);

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const DiagArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/public/leads", {
        method: "POST",
        body: JSON.stringify({
          org_type: requestForm.orgType,
          organization_name: requestForm.orgName,
          license_number: requestForm.licenseNumber,
          contact_name: requestForm.orgName,
          phone: requestForm.phone,
          email: requestForm.email,
        }),
      });
      setSubmitted(true);
      showToast(
        isAr
          ? "تم استلام طلب تفعيل المنظمة بنجاح. سيتواصل معك فريق يُمْنان قريباً."
          : "Activation request received. The Yumnan team will contact you shortly.",
        "success"
      );
    } catch {
      showToast(
        isAr ? "تعذر إرسال الطلب حالياً. حاول مرة أخرى." : "Unable to submit request right now.",
        "error"
      );
    }
  };

  const previewTabs: Array<{
    id: PreviewModule;
    labelAr: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "finance", labelAr: "المالية ومراكز التكلفة", labelEn: "Finance & Ledger", icon: Receipt },
    { id: "governance", labelAr: "حوكمة NCNP", labelEn: "NCNP Governance", icon: ShieldCheck },
    { id: "beneficiaries", labelAr: "المستفيدون 360°", labelEn: "Beneficiaries 360°", icon: Users },
    { id: "awqaf", labelAr: "الأوقاف والتبرعات", labelEn: "Awqaf & Donors", icon: Landmark },
  ];

  const moduleClusters = [
    {
      num: "01",
      titleAr: "المالية والرقابة المحاسبية",
      titleEn: "Finance & Accounting Control",
      items: [
        { icon: Receipt, ar: "دليل الحسابات ومراكز التكلفة", en: "Chart of Accounts & Cost Centers", descAr: "دليل موحد غير ربحي مع فصل المقيد وغير المقيد ومراقبة موازنة كل مشروع.", descEn: "Unified NCNP chart separating restricted/unrestricted funds and burn rates." },
        { icon: FileCheck2, ar: "القوائم المالية والقيود الآلية", en: "Financial Statements & Auto-Posting", descAr: "ميزان المراجعة، قائمة الأنشطة، وقائمة المركز المالي بترحيل آلي فوري.", descEn: "Live trial balance, statement of activities, and financial position." },
        { icon: CheckCircle2, ar: "سندات القبض والصرف بـ QR", en: "QR-Verified Official Vouchers", descAr: "سندات رسمية قابلة للطباعة برمز تحقق QR ومصفوفة التواقيع المعتمدة.", descEn: "Printable official vouchers with QR verification and signature blocks." },
      ],
    },
    {
      num: "02",
      titleAr: "الحوكمة والامتثال الوطني (NCNP)",
      titleEn: "NCNP Governance & Compliance",
      items: [
        { icon: ShieldCheck, ar: "مصفوفة الامتثال الوطني", en: "NCNP Compliance Matrix", descAr: "عدّاد جاهزية لحظي لمعايير الالتزام والشفافية والسلامة المالية.", descEn: "Real-time readiness tracker across compliance, transparency, and finance." },
        { icon: Building2, ar: "غرفة اجتماعات المجلس والمحاضر", en: "Board Meetings & Minutes", descAr: "جداول الأعمال، التحقق من النصاب، التصويت الإلكتروني، وقفل المحاضر.", descEn: "Agendas, quorum checks, digital resolution voting, and locked minutes." },
        { icon: Users, ar: "الجمعية العمومية والاشتراكات", en: "General Assembly & Memberships", descAr: "تصنيف العضويات، متابعة الرسوم السنوية، وحصر أهلية التصويت آلياً.", descEn: "Membership tiers, annual fee tracking, and voting eligibility." },
      ],
    },
    {
      num: "03",
      titleAr: "المستفيدون وتنمية الموارد والأوقاف",
      titleEn: "Beneficiaries, Donors & Awqaf",
      items: [
        { icon: Users, ar: "ملف المستفيد 360° ولجنة المساعدات", en: "Beneficiary 360° & SARIE Payouts", descAr: "دراسة الحالة، حساب فجوة خط الفقر، قرار اللجنة، وتصدير مسير سريع SARIE.", descEn: "Family dossiers, poverty-line scoring, approvals, and SARIE payout export." },
        { icon: Heart, ar: "إدارة الداعمين والسلال المتروكة", en: "Donor CRM & Cart Recovery", descAr: "سجل الداعمين، شهادات التبرع المعتمدة، وتذكير السلال المتروكة.", descEn: "Donor statements, tax-ready receipts, and abandoned cart recovery." },
        { icon: Landmark, ar: "إدارة الأوقاف وعقود الإيجار", en: "Awqaf Deeds & Lease Collection", descAr: "حفظ الصكوك، مطابقة شرط الواقف، وجدولة وتحصيل الأقساط الإيجارية.", descEn: "Endowment deeds, Sharia conditions, and automated rent installments." },
        { icon: HandHeart, ar: "العمل التطوعي والعائد الاقتصادي", en: "Volunteering & Economic Impact", descAr: "إدارة الفرص وساعات التطوع واحتساب العائد (35 ر.س/ساعة) وشهادات التطوع.", descEn: "Volunteer hours, national economic impact calculator, and certificates." },
      ],
    },
    {
      num: "04",
      titleAr: "العمليات المساندة والبوابة العامة",
      titleEn: "Operations & Standalone Public Portal",
      items: [
        { icon: UserCog, ar: "الموارد البشرية وحماية الأجور (مدد)", en: "HR, WPS Payroll & Self-Service", descAr: "ملفات الموظفين، الحضور، الإجازات، العهد، وتصدير ملفات رواتب SIF لمدد.", descEn: "Employees, attendance, leaves, custodies, and WPS SIF payroll files." },
        { icon: Boxes, ar: "المستودعات والعينية والجرد الدوري", en: "In-Kind Inventory & Audits", descAr: "أصناف المستودع، حد إعادة الطلب، سندات الصرف العيني، ومحاضر الجرد.", descEn: "Stock levels, reorder alerts, distribution vouchers, and audit reports." },
        { icon: Mail, ar: "الاتصالات الإدارية والحركة والأسطول", en: "Correspondence & Fleet Management", descAr: "أرشفة الصادر والوارد والإحالات، ومتابعة المركبات والرحلات والصيانة.", descEn: "Official letters, referrals, vehicle trips, and maintenance tracking." },
        { icon: Globe, ar: "البوابة العامة وسجل التدقيق الداخلي", en: "Public Portal & Internal Audit Log", descAr: "تبرع مباشر عبر مدى وApple Pay، تقديم طلب إعانة، وسجل رقابة شامل.", descEn: "Online Mada/Apple Pay giving, remote aid forms, and full audit trail." },
      ],
    },
  ];

  const roleDetails: Record<
    RoleTab,
    {
      labelAr: string;
      labelEn: string;
      headlineAr: string;
      headlineEn: string;
      pointsAr: string[];
      pointsEn: string[];
    }
  > = {
    chairman: {
      labelAr: "رئيس مجلس الإدارة",
      labelEn: "Board Chairman",
      headlineAr: "رؤية تنفيذية شاملة وجاهزية دائمة لتقييم المركز الوطني",
      headlineEn: "Executive oversight and continuous NCNP audit readiness",
      pointsAr: [
        "متابعة مؤشر الحوكمة اللحظي ومعرفة أي معيار ناقص قبل موعد التقييم.",
        "اعتماد محاضر اجتماعات المجلس والتصويت الإلكتروني على القرارات من أي مكان.",
        "الاطلاع الفوري على القوائم المالية وسجل التدقيق الداخلي دون انتظار تقارير يدوية.",
      ],
      pointsEn: [
        "Monitor live NCNP governance scores and catch gaps before audits.",
        "Approve board minutes and vote on resolutions electronically from anywhere.",
        "Review real-time financial statements and audit logs without manual reporting.",
      ],
    },
    ceo: {
      labelAr: "المدير التنفيذي",
      labelEn: "Executive Director",
      headlineAr: "قيادة جميع إدارات الجمعية من لوحة واحدة خالية من التشتت",
      headlineEn: "Lead every department from one unified command center",
      pointsAr: [
        "مراقبة التدفق النقدي، معدل صرف المشاريع، وتنبيهات الموازنة قبل حدوث العجز.",
        "توزيع الصلاحيات بدقة لكل موظف (محاسب، باحث، عضو مجلس) مع عزل كامل.",
        "إدارة المراسلات الرسمية، الموارد البشرية، المستودعات، والأسطول من شاشة واحدة.",
      ],
      pointsEn: [
        "Track cashflow, project burn rates, and budget thresholds in real time.",
        "Enforce strict role-based permissions for accountants, researchers, and board members.",
        "Oversee correspondence, HR, inventory, and fleet from a single interface.",
      ],
    },
    accountant: {
      labelAr: "المحاسب المالي",
      labelEn: "Financial Accountant",
      headlineAr: "نهاية الإدخال المكرر والقيود اليدوية غير المتوازنة",
      headlineEn: "End duplicate entry and unbalanced manual ledgers",
      pointsAr: [
        "ترحيل قيود يومية تلقائية فور تحصيل التبرعات أو اعتماد أوامر الصرف.",
        "منع ترحيل أي قيد غير متوازن مع فصل تلقائي بين الأصول المقيدة وغير المقيدة.",
        "إصدار ميزان المراجعة وقائمة الأنشطة والمركز المالي وسندات QR بنقرة واحدة.",
      ],
      pointsEn: [
        "Auto-post journal entries upon donation receipts and approved payouts.",
        "Strict debit/credit balance enforcement with restricted fund separation.",
        "Generate trial balance, activity statements, and QR vouchers instantly.",
      ],
    },
    researcher: {
      labelAr: "الباحث الاجتماعي",
      labelEn: "Social Researcher",
      headlineAr: "ملف موحد للأسرة وقرار أسرع للجنة المساعدات",
      headlineEn: "Unified family dossier and faster aid committee turnaround",
      pointsAr: [
        "استعراض بيانات الأسرة والتابعين والدخل ومعادلة خط الفقر في شاشة 360° واحدة.",
        "استقبال طلبات الإعانة القادمة مباشرة من البوابة العامة للجمعية.",
        "رفع التوصية للجنة المساعدات وتحويل الحالات المعتمدة لمسير الصرف البنكي سريع.",
      ],
      pointsEn: [
        "View family members, income, and poverty-line calculations in one 360° screen.",
        "Receive citizen aid requests submitted directly through the public portal.",
        "Forward verified cases to the aid committee and SARIE banking payout batch.",
      ],
    },
    waqf: {
      labelAr: "ناظر الوقف",
      labelEn: "Waqf Superintendent",
      headlineAr: "حفظ الأصول الوقفية وتحصيل الريع ومطابقة شرط الواقف",
      headlineEn: "Preserve endowment assets, collect rent, and honor Sharia conditions",
      pointsAr: [
        "توثيق صكوك الأوقاف ونصوص شروط الواقفين وربط كل وقف بمصارفه المحددة.",
        "إدارة عقود الإيجار التجارية والسكنية وجدولة الأقساط والتنبيه بالمتأخرات.",
        "متابعة العائد السنوي للوقف وصرف الريع في مصارفه بشفافية محاسبية كاملة.",
      ],
      pointsEn: [
        "Store endowment deeds, Sharia conditions, and designated beneficiary channels.",
        "Manage commercial/residential leases, installments, and overdue alerts.",
        "Track annual yields and disbursements with full accounting transparency.",
      ],
    },
  };

  const faqs = [
    {
      qAr: "هل توجد باقات مقيدة أم تحصل الجمعية على كامل الوحدات؟",
      qEn: "Are features split into restrictive tiers?",
      aAr: "لا توجد باقات مقيدة في يُمْنان. بمجرد تفعيل اشتراك الجمعية أو الوقف، تُفتح جميع الوحدات الـ 14 كاملة بدون قيود على الميزات.",
      aEn: "No artificial feature gates. Once activated, your organization unlocks all 14 operational modules in full.",
    },
    {
      qAr: "كيف تضمن المنصة سرية وعزل بيانات كل جمعية؟",
      qEn: "How is each organization's data isolated?",
      aAr: "تعتمد يُمْنان معمارية عزل صارم على مستوى صفوف قاعدة البيانات (Row-Level Tenant Isolation) مع صلاحيات أدوار مفروضة على مستوى الخادم وتشفير كامل للجلسات.",
      aEn: "Yumnan enforces strict row-level multi-tenancy, backend RBAC middleware, and encrypted Sanctum sessions.",
    },
    {
      qAr: "هل المحاسبة والقوائم المالية متوافقة مع معايير القطاع غير الربحي؟",
      qEn: "Is accounting compliant with non-profit standards?",
      aAr: "نعم، تأتي المنصة بدليل حسابات غير ربحي جاهز يفصل بين صافي الأصول المقيدة وغير المقيدة ومراكز التكلفة، وتصدر قائمة الأنشطة والمركز المالي وميزان المراجعة.",
      aEn: "Yes. It includes a pre-built non-profit chart of accounts with restricted/unrestricted net assets and NCNP financial statements.",
    },
    {
      qAr: "هل تدعم المنصة الصرف البنكي السريع (SARIE) ونظام حماية الأجور (مدد)؟",
      qEn: "Does Yumnan support SARIE payouts and WPS (Mudad)?",
      aAr: "نعم، تدعم تصدير مسيرات الصرف الجماعي للمساعدات بصيغ متوافقة مع البنوك السعودية، وتصدير ملفات رواتب الموظفين بصيغة SIF المتوافقة مع منصة مدد.",
      aEn: "Yes, both SARIE aid payout batches and Mudad WPS SIF payroll exports are built in.",
    },
    {
      qAr: "كم يستغرق تفعيل جمعيتنا أو وقفنا على يُمْنان؟",
      qEn: "How fast can we launch on Yumnan?",
      aAr: "يتم إنشاء المساحة السحابية وتهيئة الدليل المحاسبي والبوابة العامة خلال يوم عمل واحد فقط بعد اعتماد طلب التفعيل.",
      aEn: "Your isolated workspace, chart of accounts, and public portal are provisioned within one business day.",
    },
  ];

  const currentRole = roleDetails[activeRoleTab];

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#0F172A] flex flex-col overflow-x-clip">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-zinc-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center shrink-0">
            <BrandLogo variant="wordmark" size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-zinc-600">
            <a href="#solutions" className="hover:text-[#1A365D] transition-colors">
              {isAr ? "الجمعيات والأوقاف" : "Solutions"}
            </a>
            <a href="#modules" className="hover:text-[#1A365D] transition-colors">
              {isAr ? "الوحدات الـ 14" : "All 14 Modules"}
            </a>
            <a href="#roles" className="hover:text-[#1A365D] transition-colors">
              {isAr ? "الأدوار الوظيفية" : "By Role"}
            </a>
            <a href="#faq" className="hover:text-[#1A365D] transition-colors">
              {isAr ? "الأسئلة الشائعة" : "FAQ"}
            </a>
            <Link
              href="/ngo/yumnan-demo"
              className="px-3 py-1.5 rounded-full bg-emerald-50 text-[#059669] hover:bg-emerald-100 transition-colors font-bold"
            >
              {isAr ? "البوابة النموذجية" : "Live Portal"}
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={toggleLocale}
              className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 px-2 py-1 transition-colors cursor-pointer"
            >
              {isAr ? "EN" : "AR"}
            </button>
            <span className="h-4 w-px bg-zinc-200" />
            <Link
              href={user ? "/dashboard" : "/login"}
              className="text-xs font-bold text-[#1A365D] hover:text-[#059669] transition-colors px-2 py-1"
            >
              {user
                ? isAr
                  ? "لوحة التحكم"
                  : "Dashboard"
                : isAr
                ? "تسجيل الدخول"
                : "Sign In"}
            </Link>
            <a
              href="#request"
              className="inline-flex items-center gap-2 ps-4 pe-1.5 py-1.5 rounded-full bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-bold shadow-xs transition-all"
            >
              <span>{isAr ? "فعّل منظمتك" : "Activate Now"}</span>
              <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                <DiagArrow className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700"
            >
              {isAr ? "EN" : "AR"}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2 rounded-lg border border-zinc-200 bg-white text-zinc-700"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-semibold text-zinc-700">
              <a href="#solutions" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                {isAr ? "الجمعيات والأوقاف" : "Solutions"}
              </a>
              <a href="#modules" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                {isAr ? "الوحدات الـ 14" : "All 14 Modules"}
              </a>
              <a href="#roles" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                {isAr ? "الأدوار الوظيفية" : "By Role"}
              </a>
              <Link href="/ngo/yumnan-demo" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[#059669]">
                {isAr ? "البوابة النموذجية" : "Live Portal"}
              </Link>
            </div>
            <div className="pt-2 border-t border-zinc-100 flex flex-col gap-2">
              <Link
                href={user ? "/dashboard" : "/login"}
                className="w-full py-2.5 text-center rounded-full border border-zinc-200 text-xs font-bold text-[#1A365D]"
              >
                {user ? (isAr ? "لوحة التحكم" : "Dashboard") : isAr ? "تسجيل الدخول" : "Sign In"}
              </Link>
              <a
                href="#request"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 text-center rounded-full bg-[#1A365D] text-white text-xs font-bold"
              >
                {isAr ? "فعّل منظمتك" : "Activate Now"}
              </a>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 1. Hero Section */}
        <section className="relative pt-14 pb-12 sm:pt-20 sm:pb-16 bg-gradient-to-b from-[#F1F5FA] via-[#F7F9FC] to-[#F7F9FC]">
          <div className="pointer-events-none hidden xl:block absolute inset-0 max-w-7xl mx-auto">
            <div className="absolute top-16 start-8 bg-white rounded-2xl border border-zinc-200/80 shadow-lg shadow-slate-900/5 px-3.5 py-2.5 flex items-center gap-2 -rotate-3">
              <ShieldCheck className="w-4 h-4 text-[#059669]" />
              <span className="text-[11px] font-bold text-[#1A365D]">NCNP</span>
            </div>
            <div className="absolute top-44 start-14 bg-white rounded-2xl border border-zinc-200/80 shadow-lg shadow-slate-900/5 px-3.5 py-2.5 flex items-center gap-2 rotate-2">
              <Receipt className="w-4 h-4 text-[#1A365D]" />
              <span className="text-[11px] font-bold text-zinc-700">SARIE</span>
            </div>
            <div className="absolute top-20 end-10 bg-white rounded-2xl border border-zinc-200/80 shadow-lg shadow-slate-900/5 px-3.5 py-2.5 flex items-center gap-2 rotate-3">
              <Landmark className="w-4 h-4 text-[#059669]" />
              <span className="text-[11px] font-bold text-[#1A365D]">{isAr ? "الأوقاف" : "Awqaf"}</span>
            </div>
            <div className="absolute top-48 end-16 bg-white rounded-2xl border border-zinc-200/80 shadow-lg shadow-slate-900/5 px-3.5 py-2.5 flex items-center gap-2 -rotate-2">
              <UserCog className="w-4 h-4 text-[#1A365D]" />
              <span className="text-[11px] font-bold text-zinc-700">WPS • مدد</span>
            </div>
          </div>

          <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-black text-[#0F172A] leading-[1.18]">
              {isAr ? (
                <>
                  النظام السحابي المتكامل لإدارة{" "}
                  <span className="inline-block px-4 py-0.5 rounded-2xl bg-emerald-100/85 text-[#059669]">
                    الجمعيات والأوقاف
                  </span>
                </>
              ) : (
                <>
                  The Complete Cloud System for{" "}
                  <span className="inline-block px-4 py-0.5 rounded-2xl bg-emerald-100/85 text-[#059669]">
                    Non-Profits & Awqaf
                  </span>
                </>
              )}
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-zinc-600 max-w-2xl mx-auto leading-relaxed">
              {isAr
                ? "14 وحدة تشغيلية مترابطة — المحاسبة غير الربحية، حوكمة المركز الوطني NCNP، المستفيدون ولجان المساعدات، إدارة الأوقاف وعقودها، الموارد البشرية (مدد)، والبوابة العامة للتبرع — في منصة واحدة."
                : "14 integrated modules — non-profit accounting, NCNP governance, beneficiary aid committees, Awqaf lease management, WPS payroll, and public giving portals — unified in one platform."}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <a
                href="#request"
                className="inline-flex items-center gap-3 ps-6 pe-2 py-2 rounded-full bg-[#1A365D] hover:bg-[#122645] text-white text-sm font-bold shadow-lg shadow-[#1A365D]/20 transition-all"
              >
                <span>{isAr ? "اطلب تفعيل جمعيتك أو وقفك" : "Activate Your Organization"}</span>
                <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                  <DiagArrow className="w-4 h-4" />
                </span>
              </a>

              <Link
                href="/ngo/yumnan-demo"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#059669] hover:text-[#047857] underline underline-offset-4 decoration-emerald-300 hover:decoration-[#059669] transition-colors"
              >
                <span>{isAr ? "استعرض البوابة النموذجية مباشرة" : "Explore Live Public Portal"}</span>
                <ArrowIcon className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 2. Cinema-Scale Interactive Workspace Preview */}
        <section id="preview" className="pb-16 sm:pb-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto rounded-3xl bg-[#0F172A] p-2 sm:p-3.5 shadow-2xl shadow-slate-900/15 border border-slate-800">
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px] rounded-2xl overflow-hidden">
              <div className="lg:col-span-3 bg-[#0F172A] text-white p-4 sm:p-5 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  <div className="flex items-center gap-2.5 px-2">
                    <div className="w-8 h-8 rounded-lg bg-[#059669] text-white flex items-center justify-center font-black text-sm">
                      ي
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {isAr ? "جمعية يُمْنان النموذجية" : "Yumnan Model NGO"}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">NCNP-1024</div>
                    </div>
                  </div>

                  <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                    {previewTabs.map((tab) => {
                      const Icon = tab.icon;
                      const active = activePreview === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActivePreview(tab.id)}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                            active
                              ? "bg-white/12 text-white border border-white/10"
                              : "text-slate-400 hover:text-white hover:bg-white/5"
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${active ? "text-emerald-400" : "text-slate-400"}`} />
                          <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="hidden lg:flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/6 border border-white/10">
                  <div className="w-7 h-7 rounded-lg bg-[#1A365D] text-white flex items-center justify-center text-xs font-bold">
                    أ
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {isAr ? "أحمد الشهري" : "Ahmed Al-Shehri"}
                    </div>
                    <div className="text-[10px] text-emerald-400">
                      {isAr ? "المدير التنفيذي" : "Executive Director"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-9 bg-white p-5 sm:p-8 flex flex-col justify-between gap-6">
                {activePreview === "finance" && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                      <div>
                        <h3 className="text-lg font-bold text-zinc-900">
                          {isAr ? "الإدارة المالية ومراكز التكلفة" : "Finance & Cost Centers"}
                        </h3>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {isAr ? "ترحيل قيود يومية تلقائي ومراقبة لحظية للموازنات المعتمدة" : "Automated journal posting and live project budget monitoring"}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                        {isAr ? "ميزان متوازن 100%" : "100% Balanced Ledger"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-zinc-200/70">
                        <div className="text-xs text-zinc-500">{isAr ? "إجمالي التبرعات المحصلة" : "Total Donations"}</div>
                        <div className="text-2xl font-black text-zinc-900 mt-1.5 tabular-nums">1,485,000 <span className="text-xs font-medium text-zinc-500">{isAr ? "ر.س" : "SAR"}</span></div>
                        <div className="text-[11px] font-semibold text-emerald-700 mt-1">+18.4%</div>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-zinc-200/70">
                        <div className="text-xs text-zinc-500">{isAr ? "الأصول المقيدة (زكاة ومشاريع)" : "Restricted Assets"}</div>
                        <div className="text-2xl font-black text-[#1A365D] mt-1.5 tabular-nums">920,400 <span className="text-xs font-medium text-zinc-500">{isAr ? "ر.س" : "SAR"}</span></div>
                        <div className="text-[11px] font-medium text-zinc-500 mt-1">{isAr ? "3 مراكز تكلفة نشطة" : "3 active cost centers"}</div>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-zinc-200/70">
                        <div className="text-xs text-zinc-500">{isAr ? "السيولة المتاحة بالبنوك" : "Available Cash"}</div>
                        <div className="text-2xl font-black text-zinc-900 mt-1.5 tabular-nums">615,200 <span className="text-xs font-medium text-zinc-500">{isAr ? "ر.س" : "SAR"}</span></div>
                        <div className="text-[11px] font-semibold text-emerald-700 mt-1">{isAr ? "جاهزية الصرف الفوري" : "Ready for payout"}</div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {[
                        { name: isAr ? "برنامج كفالة الأيتام الشامل" : "Orphan Comprehensive Care", pct: 74 },
                        { name: isAr ? "كسوة الشتاء والإغاثة الأسرية" : "Winter Relief Support", pct: 52 },
                        { name: isAr ? "الإدارة العامة والحوكمة المؤسسية" : "General Administration", pct: 31 },
                      ].map((row) => (
                        <div key={row.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 border-b border-zinc-100 last:border-0">
                          <span className="text-xs font-bold text-zinc-800">{row.name}</span>
                          <div className="flex items-center gap-3 sm:w-64">
                            <div className="flex-1 h-2 rounded-full bg-zinc-100 overflow-hidden">
                              <div className="h-full rounded-full bg-[#059669]" style={{ width: `${row.pct}%` }} />
                            </div>
                            <span className="text-xs font-mono font-semibold text-zinc-600 w-10 text-end">{row.pct}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activePreview === "governance" && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                      <div>
                        <h3 className="text-lg font-bold text-zinc-900">{isAr ? "مصفوفة حوكمة المركز الوطني (NCNP)" : "NCNP Governance Matrix"}</h3>
                        <p className="text-xs text-zinc-500 mt-0.5">{isAr ? "قياس لحظي لمعايير الامتثال والشفافية والسلامة المالية" : "Real-time scoring across compliance, transparency, and financial safety"}</p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">{isAr ? "الجاهزية: 94%" : "Readiness: 94%"}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[
                        { label: isAr ? "الامتثال والالتزام" : "Compliance", score: "96%" },
                        { label: isAr ? "الشفافية والإفصاح" : "Transparency", score: "92%" },
                        { label: isAr ? "السلامة المالية" : "Financial Safety", score: "94%" },
                      ].map((item) => (
                        <div key={item.label} className="p-5 rounded-2xl bg-[#F8FAFC] border border-zinc-200/70">
                          <div className="text-xs text-zinc-500">{item.label}</div>
                          <div className="text-3xl font-black text-[#059669] mt-2 tabular-nums">{item.score}</div>
                        </div>
                      ))}
                    </div>
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-bold text-emerald-950">{isAr ? "اجتماع مجلس الإدارة الدوري — النصاب مكتمل (7/7)" : "Quarterly Board Session — Quorum Met (7/7)"}</div>
                        <div className="text-[11px] text-emerald-800 mt-0.5">{isAr ? "تم اعتماد المحضر والتصويت الرقمي وأرشفته تلقائياً" : "Minutes digitally signed and archived automatically"}</div>
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    </div>
                  </div>
                )}

                {activePreview === "beneficiaries" && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                      <div>
                        <h3 className="text-lg font-bold text-zinc-900">{isAr ? "ملف المستفيد الموحد ولجنة المساعدات" : "Beneficiaries 360° & Aid Committee"}</h3>
                        <p className="text-xs text-zinc-500 mt-0.5">{isAr ? "دراسة الحالة، قرار اللجنة بنقرة واحدة، وتصدير مسير الصرف البنكي سريع" : "Case study, one-click committee approval, and SARIE payout export"}</p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#1A365D]/10 text-[#1A365D] text-xs font-bold">SARIE Payout Ready</span>
                    </div>
                    <div className="divide-y divide-zinc-100">
                      {[
                        { code: "BEN-1042", type: isAr ? "دعم إيجار سكني عاجل" : "Urgent Housing Rent", status: isAr ? "معتمد للصرف" : "Approved", amount: "4,000" },
                        { code: "BEN-1048", type: isAr ? "كفالة أسرة أيتام شهرية" : "Monthly Orphan Support", status: isAr ? "معتمد للصرف" : "Approved", amount: "3,500" },
                        { code: "BEN-1051", type: isAr ? "سلة غذائية وعلاجية" : "Food & Medical Aid", status: isAr ? "دراسة الباحث" : "Social Review", amount: "1,800" },
                      ].map((row) => (
                        <div key={row.code} className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-[#1A365D] bg-zinc-100 px-2.5 py-1 rounded-lg">{row.code}</span>
                            <span className="font-semibold text-zinc-800">{row.type}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{row.status}</span>
                            <span className="font-mono font-bold text-zinc-900">{row.amount} {isAr ? "ر.س" : "SAR"}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activePreview === "awqaf" && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                      <div>
                        <h3 className="text-lg font-bold text-zinc-900">{isAr ? "إدارة الأوقاف وعلاقات المانحين" : "Awqaf & Donor Stewardship"}</h3>
                        <p className="text-xs text-zinc-500 mt-0.5">{isAr ? "متابعة عقود الإيجار الوقفية وتحصيل الأقساط ومطابقة شرط الواقف" : "Endowment lease management, installment collection, and Sharia compliance"}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { name: isAr ? "وقف برج البركة التجاري" : "Al-Barakah Commercial Waqf", deed: "DEED-440192", income: "420,000", note: isAr ? "تحصيل الأقساط 100% • مطابق لشرط الواقف" : "100% Collected • Compliant" },
                        { name: isAr ? "وقف مجمع الإحسان السكني" : "Al-Ihsan Residential Waqf", deed: "DEED-882104", income: "280,000", note: isAr ? "ريع مخصص لرعاية الأيتام والعلاج" : "Allocated to Orphan & Medical Care" },
                      ].map((w) => (
                        <div key={w.deed} className="p-5 rounded-2xl bg-[#F8FAFC] border border-zinc-200/70 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-zinc-900">{w.name}</span>
                            <span className="text-[10px] font-mono text-zinc-500">{w.deed}</span>
                          </div>
                          <div className="text-2xl font-black text-[#1A365D] tabular-nums">
                            {w.income} <span className="text-xs font-medium text-zinc-500">{isAr ? "ر.س / سنوياً" : "SAR / yr"}</span>
                          </div>
                          <div className="text-xs font-semibold text-emerald-700">{w.note}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Saudi Ecosystem Trust Strip */}
        <section className="py-10 border-y border-zinc-200/80 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
            <p className="text-xs font-semibold text-zinc-500">
              {isAr ? "توافق كامل مع معايير ومنظومة القطاع غير الربحي والبنوك السعودية" : "Built for full alignment with Saudi non-profit & banking standards"}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-sm sm:text-base font-black text-zinc-400">
              <span className="hover:text-[#1A365D] transition-colors">NCNP • المركز الوطني</span>
              <span className="hover:text-[#1A365D] transition-colors">SARIE • سريع</span>
              <span className="hover:text-[#1A365D] transition-colors">WPS • مدد</span>
              <span className="hover:text-[#1A365D] transition-colors">Mada • مدى</span>
              <span className="hover:text-[#1A365D] transition-colors">Apple Pay</span>
            </div>
          </div>
        </section>

        {/* 4. Before vs After Comparison (Why Organizations Switch to Yumnan) */}
        <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-black text-[#0F172A]">
              {isAr ? "لماذا تنتقل الجمعيات والأوقاف إلى يُمْنان؟" : "Why Associations & Awqaf Switch to Yumnan"}
            </h2>
            <p className="text-sm text-zinc-600 mt-2">
              {isAr ? "وداعاً لتجزئة الإجراء الواحد على عدة شاشات وتكرار الإدخال المحاسبي." : "Eliminate fragmented screens, duplicate ledger entries, and last-minute audit stress."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Before */}
            <div className="bg-white rounded-3xl border border-zinc-200 p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
                <h3 className="text-base font-bold text-zinc-700">
                  {isAr ? "الأنظمة التقليدية والملفات المتفرقة" : "Legacy Systems & Spreadsheets"}
                </h3>
                <span className="text-xs font-semibold text-rose-600 bg-rose-50 px-3 py-1 rounded-full">
                  {isAr ? "قبل يُمْنان" : "Before"}
                </span>
              </div>
              <ul className="space-y-3.5 text-sm text-zinc-600">
                {[
                  isAr ? "تشتت الإجراء الواحد بين 5–6 شاشات مستقلة (إنشاء، اعتماد، صرف، أرشيف)." : "Single workflows split across 5–6 separate screens.",
                  isAr ? "إدخال قيود يومية يدوياً بعد كل تبرع أو مساعدة مما يضاعف الأخطاء." : "Manual double-entry accounting after every donation or payout.",
                  isAr ? "استنفار مفاجئ قبل تقييم المركز الوطني (NCNP) لجمع المحاضر والوثائق." : "Last-minute panic assembling documents before NCNP audits.",
                  isAr ? "متابعة عقود وأقساط الأوقاف عبر جداول إكسل منفصلة عن المحاسبة." : "Tracking Waqf leases and rent in disconnected spreadsheets.",
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* After */}
            <div className="bg-white rounded-3xl border-2 border-[#059669]/30 shadow-md shadow-emerald-900/5 p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-emerald-100">
                <h3 className="text-base font-bold text-[#1A365D]">
                  {isAr ? "منصة يُمْنان السحابية المتكاملة" : "Yumnan Unified Cloud"}
                </h3>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  {isAr ? "مع يُمْنان" : "With Yumnan"}
                </span>
              </div>
              <ul className="space-y-3.5 text-sm text-zinc-800 font-medium">
                {[
                  isAr ? "شاشة واحدة متعددة الحالات تختصر الإجراء من دقائق إلى نقرة واحدة." : "Unified multi-state workspaces cut operational time dramatically.",
                  isAr ? "محرك قيود آلي يربط التبرع والمساعدة والوقف مباشرة بدليل الحسابات." : "Auto-posting ledger connects donations, aid, and Waqf automatically.",
                  isAr ? "مصفوفة NCNP لحظية تنبّهك بالمتطلبات الناقصة طوال العام." : "Always-on NCNP compliance tracker with proactive alerts.",
                  isAr ? "بوابة عامة مستقلة للتبرع الإلكتروني وتحصيل الأوقاف مع سندات QR فورية." : "Standalone public giving portal & automated Waqf installment collection.",
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 5. Dedicated Solutions: الجمعيات الأهلية vs. الأوقاف */}
        <section id="solutions" className="pb-20 sm:pb-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-black text-[#0F172A]">
              {isAr ? "حلول مصممة للجمعيات الأهلية وللأوقاف" : "Purpose-Built for Associations & Endowments"}
            </h2>
            <p className="text-sm text-zinc-600 mt-2">
              {isAr ? "سواء كنت تدير جمعية خيرية أو كياناً وقفياً، تغطي يُمْنان دورة عملك بالكامل." : "Whether operating a non-profit association or a Waqf endowment, Yumnan covers your entire lifecycle."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Associations Card */}
            <div className="bg-white rounded-3xl border border-zinc-200 p-7 sm:p-9 space-y-5 hover:border-[#1A365D]/40 transition-colors">
              <div className="w-12 h-12 rounded-2xl bg-[#1A365D] text-white flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-[#0F172A]">
                  {isAr ? "للجمعيات الأهلية والمؤسسات الخيرية" : "For Non-Profit Associations"}
                </h3>
                <p className="text-sm text-zinc-600 mt-1.5 leading-relaxed">
                  {isAr ? "من تسجيل المستفيد واعتماد اللجنة حتى الصرف البنكي السريع والتقارير التنظيمية." : "From beneficiary intake and committee approval to SARIE payouts and regulatory reporting."}
                </p>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-semibold text-zinc-700">
                {[
                  isAr ? "ملف المستفيد 360° وخط الفقر" : "Beneficiary 360° & eligibility",
                  isAr ? "لجنة المساعدات ومسير سريع SARIE" : "Aid committee & SARIE export",
                  isAr ? "حوكمة NCNP والجمعية العمومية" : "NCNP & General Assembly",
                  isAr ? "التطوع والعائد الاقتصادي (35 ر.س)" : "Volunteering economic impact",
                  isAr ? "المستودعات والتبرعات العينية" : "In-kind warehouse & audits",
                  isAr ? "بوابة تبرع عامة بمدى وApple Pay" : "Public Mada & Apple Pay portal",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Awqaf Card */}
            <div className="bg-white rounded-3xl border border-zinc-200 p-7 sm:p-9 space-y-5 hover:border-[#059669]/50 transition-colors">
              <div className="w-12 h-12 rounded-2xl bg-[#059669] text-white flex items-center justify-center">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-[#0F172A]">
                  {isAr ? "للأوقاف والكيانات الوقفية والنظّار" : "For Awqaf & Endowment Entities"}
                </h3>
                <p className="text-sm text-zinc-600 mt-1.5 leading-relaxed">
                  {isAr ? "إدارة دقيقة للأصول الوقفية، عقود الإيجار، تحصيل الأقساط، وصرف الريع وفق شرط الواقف." : "Precision asset stewardship, lease collection, and Sharia-compliant yield distribution."}
                </p>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs font-semibold text-zinc-700">
                {[
                  isAr ? "سجل صكوك الأوقاف والأصول" : "Endowment deeds & asset registry",
                  isAr ? "توثيق ومطابقة شرط الواقف" : "Sharia condition compliance",
                  isAr ? "عقود الإيجار وجدولة الأقساط" : "Lease & installment schedules",
                  isAr ? "ربط الريع بمراكز التكلفة والمصارف" : "Yield-to-cost-center allocation",
                  isAr ? "قوائم مالية مستقلة للأصول المقيدة" : "Restricted asset financial reports",
                  isAr ? "محاضر مجلس النظارة والتدقيق" : "Trustees board minutes & audit",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 6. Complete 14-Module Platform Map (Dark Obsidian Band) */}
        <section id="modules" className="bg-[#0B1220] text-white py-20 sm:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            <div className="max-w-3xl space-y-3">
              <h2 className="text-3xl sm:text-4xl font-black leading-[1.2]">
                {isAr ? (
                  <>
                    منظومة كاملة من <span className="text-emerald-400">14 وحدة تشغيلية</span>
                  </>
                ) : (
                  <>
                    Complete Suite of <span className="text-emerald-400">14 Integrated Modules</span>
                  </>
                )}
              </h2>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                {isAr
                  ? "كل ما تحتاجه الجمعية أو الوقف في نظام واحد مترابط — تُفتح كافة الوحدات فور التفعيل دون باقات مقيدة."
                  : "Everything your association or endowment needs in one unified system — all modules included upon activation."}
              </p>
            </div>

            <div className="space-y-10">
              {moduleClusters.map((cluster) => (
                <div key={cluster.num} className="space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                    <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/15 px-2.5 py-1 rounded-lg">
                      {cluster.num}
                    </span>
                    <h3 className="text-lg font-bold text-white">
                      {isAr ? cluster.titleAr : cluster.titleEn}
                    </h3>
                  </div>

                  <div className={`grid grid-cols-1 md:grid-cols-2 ${cluster.items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"} gap-4`}>
                    {cluster.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.en}
                          className="rounded-2xl bg-white/5 border border-white/10 hover:border-emerald-400/40 p-5 space-y-2.5 transition-colors"
                        >
                          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                            <Icon className="w-4 h-4" />
                          </div>
                          <h4 className="text-sm font-bold text-white">
                            {isAr ? item.ar : item.en}
                          </h4>
                          <p className="text-xs text-slate-300/90 leading-relaxed">
                            {isAr ? item.descAr : item.descEn}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Role-Based Value Switcher */}
        <section id="roles" className="py-16 sm:py-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-[#0F172A]">
              {isAr ? "كيف تخدم يُمْنان كل فرد في فريقك؟" : "Designed for Every Role in Your Team"}
            </h2>
            <p className="text-sm text-zinc-600">
              {isAr ? "اختر الدور الوظيفي لترى ما تقدمه المنصة له منذ اليوم الأول." : "Select a role to see its dedicated workspace and daily value."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
            {(Object.keys(roleDetails) as RoleTab[]).map((rk) => {
              const active = activeRoleTab === rk;
              return (
                <button
                  key={rk}
                  type="button"
                  onClick={() => setActiveRoleTab(rk)}
                  className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? "bg-[#1A365D] text-white shadow-sm"
                      : "bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  {isAr ? roleDetails[rk].labelAr : roleDetails[rk].labelEn}
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-sm p-6 sm:p-10 space-y-6">
            <h3 className="text-lg sm:text-xl font-black text-[#1A365D]">
              {isAr ? currentRole.headlineAr : currentRole.headlineEn}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(isAr ? currentRole.pointsAr : currentRole.pointsEn).map((pt) => (
                <div key={pt} className="p-4 rounded-2xl bg-[#F8FAFC] border border-zinc-200/70 flex items-start gap-2.5 text-xs sm:text-sm text-zinc-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8. FAQ Accordion */}
        <section id="faq" className="pb-16 sm:pb-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-black text-[#0F172A]">
              {isAr ? "الأسئلة الشائعة" : "Frequently Asked Questions"}
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.qEn} className="bg-white rounded-2xl border border-zinc-200/80 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-start cursor-pointer hover:bg-zinc-50 transition-colors"
                  >
                    <span className="text-sm font-bold text-zinc-900">
                      {isAr ? faq.qAr : faq.qEn}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-zinc-600 leading-relaxed border-t border-zinc-100 pt-3">
                      {isAr ? faq.aAr : faq.aEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 9. Activation Request Form */}
        <section id="request" className="pb-20 sm:pb-24 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-sm p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-2xl sm:text-3xl font-black text-[#0F172A]">
                {isAr ? "فعّل جمعيتك أو وقفك الآن" : "Activate Your Organization"}
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {isAr
                  ? "تفعيل مباشر بكامل الوحدات الـ 14 بدون باقات مقيدة. أرسل بيانات المنظمة وسنجهّز مساحتك السحابية خلال يوم عمل."
                  : "Full access to all 14 modules with no artificial tiers. Submit your organization details to launch within one business day."}
              </p>
              <div className="pt-2 space-y-2 text-xs text-zinc-600">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>{isAr ? "عزل بيانات تام وصلاحيات دقيقة لكل دور" : "Strict tenant isolation & backend RBAC"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>{isAr ? "دليل حسابات غير ربحي مهيأ مسبقاً" : "Pre-configured non-profit Chart of Accounts"}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              {submitted ? (
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <h3 className="text-base font-bold text-emerald-900">
                    {isAr ? "تم استلام طلبك بنجاح" : "Request Received"}
                  </h3>
                  <p className="text-xs text-emerald-800">
                    {isAr
                      ? "سيتواصل معك فريق التفعيل خلال يوم عمل واحد."
                      : "Our onboarding team will contact you within one business day."}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleRequestSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      {isAr ? "نوع المنظمة" : "Organization Type"}
                    </label>
                    <select
                      value={requestForm.orgType}
                      onChange={(e) => setRequestForm({ ...requestForm, orgType: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs text-zinc-900 bg-white focus:outline-none focus:border-[#059669]"
                    >
                      <option value="association">{isAr ? "جمعية أهلية" : "Non-Profit Association"}</option>
                      <option value="waqf">{isAr ? "وقف / كيان وقفي" : "Waqf / Endowment"}</option>
                      <option value="foundation">{isAr ? "مؤسسة أهلية مانحة" : "Private Foundation"}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      {isAr ? "رقم الترخيص / الصك" : "License / Deed Number"}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={requestForm.licenseNumber}
                      onChange={(e) => setRequestForm({ ...requestForm, licenseNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono text-start text-zinc-900 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      {isAr ? "اسم الجمعية أو الوقف" : "Organization Name"}
                    </label>
                    <input
                      type="text"
                      required
                      value={requestForm.orgName}
                      onChange={(e) => setRequestForm({ ...requestForm, orgName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      {isAr ? "رقم الجوال" : "Mobile Number"}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      value={requestForm.phone}
                      onChange={(e) => setRequestForm({ ...requestForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono text-start text-zinc-900 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      {isAr ? "البريد الإلكتروني الرسمي" : "Official Email"}
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      required
                      value={requestForm.email}
                      onChange={(e) => setRequestForm({ ...requestForm, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono text-start text-zinc-900 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-3 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      {isAr ? "إرسال طلب التفعيل" : "Submit Activation Request"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-zinc-200/80 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <Link href="/" className="flex items-center shrink-0">
              <BrandLogo variant="wordmark" size="sm" />
            </Link>
            <div className="flex items-center gap-5 font-medium">
              <Link href="/login" className="hover:text-[#1A365D]">
                {isAr ? "تسجيل الدخول" : "Sign In"}
              </Link>
              <Link href="/ngo/yumnan-demo" className="hover:text-[#1A365D]">
                {isAr ? "البوابة النموذجية" : "Live Portal"}
              </Link>
            </div>
            <div>© 2026 Yumnan</div>
          </div>
          <div className="pt-4 border-t border-zinc-100 text-center text-xs font-medium text-zinc-500">
            {isAr
              ? "إحدى مبادرات شركة فلك القوت (الرقم الموحد: 7055666817)"
              : "An initiative by Falak Al-Qoot Company (Unified No.: 7055666817)"}
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Contact Button */}
      <a
        href={`https://wa.me/966510018156?text=${encodeURIComponent(
          isAr
            ? "السلام عليكم، أتواصل معكم عبر منصة يمنان للاستفسار عن تفعيل المنصة لجمعيتنا/وقفنا."
            : "Hello, I am reaching out from Yumnan Platform to inquire about activating the platform for our organization."
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={isAr ? "تواصل عبر واتساب" : "Contact via WhatsApp"}
        className="fixed bottom-5 end-5 z-50 inline-flex items-center gap-2.5 bg-[#128C7E] hover:bg-[#075E54] text-white rounded-full p-3.5 sm:px-5 sm:py-3 shadow-lg shadow-emerald-950/20 hover:shadow-xl transition-all duration-200 hover:-translate-y-0.5"
      >
        <svg
          viewBox="0 0 32 32"
          fill="currentColor"
          className="w-5 h-5 shrink-0"
          aria-hidden="true"
        >
          <path d="M16.002 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 29l6.77-1.77a12.74 12.74 0 0 0 6.13 1.57h.01c7.07 0 12.8-5.73 12.8-12.8s-5.73-12.8-12.81-12.8zm7.47 18.08c-.31.88-1.82 1.68-2.53 1.79-.65.1-1.47.14-2.37-.15-.55-.18-1.26-.41-2.16-.8-3.8-1.64-6.28-5.48-6.47-5.74-.19-.25-1.54-2.05-1.54-3.91 0-1.86.98-2.78 1.32-3.16.35-.38.76-.48 1.01-.48.25 0 .51.01.73.02.23.01.55-.09.86.66.31.76 1.07 2.62 1.16 2.81.1.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.57.66-.19.19-.39.4-.17.78.22.38.99 1.63 2.13 2.64 1.47 1.31 2.7 1.72 3.08 1.91.38.19.6.16.82-.1.22-.25.95-1.1 1.2-1.48.25-.38.5-.31.85-.19.35.13 2.21 1.04 2.59 1.23.38.19.63.28.72.44.1.16.1.92-.21 1.8z" />
        </svg>
        <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">
          {isAr ? "تواصل عبر واتساب" : "WhatsApp Us"}
        </span>
      </a>
    </div>
  );
}
