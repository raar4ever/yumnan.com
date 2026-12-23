"use client";

import React, { useEffect, useRef, useState } from "react";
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
  CheckCircle2,
  ChevronDown,
  Clock,
  Database,
  FileCheck2,
  Globe,
  HandHeart,
  Heart,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Menu,
  Phone,
  Receipt,
  RefreshCw,
  Server,
  ShieldCheck,
  UserCog,
  Users,
  X,
  XCircle,
} from "lucide-react";

type PreviewModule = "finance" | "governance" | "beneficiaries" | "awqaf";
type RoleTab = "chairman" | "ceo" | "accountant" | "researcher" | "waqf";
type SectionId = "solutions" | "modules" | "roles" | "faq";

function trackEvent(eventName: string, params: Record<string, string | number | boolean> = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event: eventName, ...params });
}

export function LandingPage() {
  const { locale, toggleLocale } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAr = locale === "ar";

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId | "">("");
  const [activePreview, setActivePreview] = useState<PreviewModule>("finance");
  const [activeRoleTab, setActiveRoleTab] = useState<RoleTab>("chairman");
  const [openClusterMobile, setOpenClusterMobile] = useState<number>(0);
  const [openFaq, setOpenFaq] = useState<number>(0);

  // Form State
  const [requestForm, setRequestForm] = useState({
    orgType: "association",
    orgName: "",
    contactName: "",
    phone: "",
    email: "",
    licenseNumber: "",
    teamSize: "",
    website: "", // Honeypot
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formStarted, setFormStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const orgNameRef = useRef<HTMLInputElement>(null);
  const contactNameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const DiagArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  // Scroll-spy for header navigation
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    const ids: SectionId[] = ["solutions", "modules", "roles", "faq"];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id as SectionId);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.3, 0.6] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const markFormStarted = () => {
    if (!formStarted) {
      setFormStarted(true);
      trackEvent("form_start", { form_id: "activation_request" });
    }
  };

  const validateField = (name: string, value: string): string => {
    const v = value.trim();
    if (name === "orgName" && v.length < 3) {
      return isAr ? "يرجى إدخال اسم الجمعية أو الوقف (3 أحرف على الأقل)." : "Please enter your organization name.";
    }
    if (name === "contactName" && v.length < 2) {
      return isAr ? "يرجى إدخال اسم مسؤول التواصل." : "Please enter the contact person's name.";
    }
    if (name === "phone") {
      const digits = v.replace(/[^\d]/g, "");
      if (digits.length < 9 || digits.length > 15) {
        return isAr ? "يرجى إدخال رقم جوال صحيح مثل 05XXXXXXXX." : "Please enter a valid mobile number.";
      }
    }
    if (name === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        return isAr ? "يرجى إدخال بريد إلكتروني صحيح." : "Please enter a valid email address.";
      }
    }
    return "";
  };

  const handleFieldChange = (name: keyof typeof requestForm, value: string) => {
    markFormStarted();
    setRequestForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError("");

    const errors: Record<string, string> = {};
    (["orgName", "contactName", "phone", "email"] as const).forEach((field) => {
      const err = validateField(field, requestForm[field]);
      if (err) errors[field] = err;
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      trackEvent("form_validation_error", {
        fields: Object.keys(errors).join(","),
      });
      if (errors.orgName) orgNameRef.current?.focus();
      else if (errors.contactName) contactNameRef.current?.focus();
      else if (errors.phone) phoneRef.current?.focus();
      else if (errors.email) emailRef.current?.focus();
      return;
    }

    const params =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const utmSource = params?.get("utm_source") || params?.get("utm_campaign") || null;

    const notesParts: string[] = [];
    if (requestForm.teamSize) {
      notesParts.push(`حجم الفريق التقريبي: ${requestForm.teamSize}`);
    }

    try {
      setSubmitting(true);
      const res = await apiRequest("/public/leads", {
        method: "POST",
        body: JSON.stringify({
          org_type: requestForm.orgType,
          organization_name: requestForm.orgName.trim(),
          license_number: requestForm.licenseNumber.trim() || null,
          contact_name: requestForm.contactName.trim(),
          phone: requestForm.phone.trim(),
          email: requestForm.email.trim(),
          notes: notesParts.join(" | ") || null,
          utm_source: utmSource,
          website: requestForm.website,
        }),
      });
      if (res && res.success === false) {
        throw new Error(res.message || "Request failed");
      }
      setSubmitted(true);
      trackEvent("form_submit_success", {
        org_type: requestForm.orgType,
        has_license: Boolean(requestForm.licenseNumber.trim()),
        team_size: requestForm.teamSize || "unspecified",
      });
      showToast(
        isAr
          ? "تم استلام طلب التواصل بنجاح. سنتواصل معك خلال يوم عمل واحد."
          : "Request received. Our team will contact you within one business day.",
        "success"
      );
    } catch {
      const msg = isAr
        ? "تعذر إرسال الطلب حالياً. يمكنك إعادة المحاولة أو التواصل معنا مباشرة عبر واتساب أو البريد info@yumnan.com."
        : "Unable to submit right now. Please retry or contact us via WhatsApp or info@yumnan.com.";
      setSubmitError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const previewTabs: Array<{
    id: PreviewModule;
    labelAr: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "finance", labelAr: "المالية ومراكز التكلفة", labelEn: "Finance & Ledger", icon: Receipt },
    { id: "governance", labelAr: "الحوكمة والامتثال", labelEn: "Governance", icon: ShieldCheck },
    { id: "beneficiaries", labelAr: "المستفيدون والمساعدات", labelEn: "Beneficiaries", icon: Users },
    { id: "awqaf", labelAr: "الأوقاف والتبرعات", labelEn: "Awqaf & Donors", icon: Landmark },
  ];

  const handleTabKeyDown = <T extends string>(
    e: React.KeyboardEvent,
    list: T[],
    current: T,
    onChange: (next: T) => void
  ) => {
    const idx = list.indexOf(current);
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const dir = e.key === "ArrowLeft" ? (isAr ? 1 : -1) : isAr ? -1 : 1;
      const next = list[(idx + dir + list.length) % list.length];
      onChange(next);
    }
  };

  const moduleClusters = [
    {
      num: "01",
      countAr: "3 وحدات",
      countEn: "3 Modules",
      titleAr: "المالية والرقابة المحاسبية",
      titleEn: "Finance & Accounting Control",
      outcomeAr: "النتيجة العملية: ينتهي ترحيل القيود يدوياً ومراجعة ملفات Excel المتفرقة؛ كل تبرع أو صرف يُرحّل تلقائياً إلى دليل الحسابات.",
      outcomeEn: "Outcome: Eliminate manual journal posting and scattered spreadsheets with automated double-entry posting.",
      items: [
        {
          icon: Receipt,
          ar: "دليل الحسابات ومراكز التكلفة",
          en: "Chart of Accounts & Cost Centers",
          descAr: "دليل محاسبي مهيأ للقطاع غير الربحي يفصل الأصول المقيدة عن غير المقيدة ويراقب موازنة كل مشروع.",
          descEn: "Non-profit chart separating restricted/unrestricted net assets and project budgets.",
        },
        {
          icon: FileCheck2,
          ar: "القوائم المالية والقيود الآلية",
          en: "Financial Statements & Auto-Posting",
          descAr: "ميزان المراجعة، قائمة الأنشطة، وقائمة المركز المالي تُحدّث لحظياً مع منع ترحيل أي قيد غير متوازن.",
          descEn: "Live trial balance, statement of activities, and financial position with balance validation.",
        },
        {
          icon: CheckCircle2,
          ar: "سندات القبض والصرف بـ QR",
          en: "QR-Verified Official Vouchers",
          descAr: "سندات رسمية جاهزة للطباعة والتوثيق تحمل رمز تحقق QR ومصفوفة التواقيع المعتمدة.",
          descEn: "Printable official vouchers with QR verification codes and signature blocks.",
        },
      ],
    },
    {
      num: "02",
      countAr: "3 وحدات",
      countEn: "3 Modules",
      titleAr: "الحوكمة والامتثال والجمعية العمومية",
      titleEn: "Governance & General Assembly",
      outcomeAr: "النتيجة العملية: لا حاجة لجمع المحاضر والوثائق في اللحظة الأخيرة قبل تقييم المركز الوطني لتنمية القطاع غير الربحي (NCNP).",
      outcomeEn: "Outcome: Stay audit-ready year-round instead of scrambling to assemble board records.",
      items: [
        {
          icon: ShieldCheck,
          ar: "مصفوفة متابعة الحوكمة",
          en: "Governance Readiness Matrix",
          descAr: "متابعة مستمرة لمتطلبات الالتزام والشفافية والسلامة المالية مع توثيق الشواهد لكل معيار.",
          descEn: "Continuous tracking of compliance, transparency, and financial safety evidence.",
        },
        {
          icon: Building2,
          ar: "اجتماعات مجلس الإدارة والمحاضر",
          en: "Board Meetings & Minutes",
          descAr: "إدارة جداول الأعمال، التحقق من النصاب، التصويت الإلكتروني على القرارات، وحفظ المحاضر المقفلة.",
          descEn: "Agendas, quorum checks, digital voting, and locked official minutes.",
        },
        {
          icon: Users,
          ar: "الجمعية العمومية والعضويات",
          en: "General Assembly & Memberships",
          descAr: "سجل الأعضاء، تصنيف العضويات، متابعة الرسوم السنوية، وحصر أهلية التصويت آلياً.",
          descEn: "Member registry, membership tiers, annual fees, and voting eligibility.",
        },
      ],
    },
    {
      num: "03",
      countAr: "4 وحدات",
      countEn: "4 Modules",
      titleAr: "المستفيدون وتنمية الموارد والأوقاف",
      titleEn: "Beneficiaries, Donors & Awqaf",
      outcomeAr: "النتيجة العملية: مسار واحد واضح من استقبال حالة الأسرة أو صك الوقف حتى الاعتماد والصرف البنكي الموثّق.",
      outcomeEn: "Outcome: One connected workflow from family intake or Waqf deed to documented disbursement.",
      items: [
        {
          icon: Users,
          ar: "ملف المستفيد ولجنة المساعدات",
          en: "Beneficiary Dossier & Aid Committee",
          descAr: "دراسة الحالة، حساب خط الفقر، قرار اللجنة، وتصدير مسير الصرف البنكي بصيغ نظام المدفوعات الفورية (سريع / SARIE).",
          descEn: "Family dossiers, eligibility scoring, approvals, and SARIE bank batch export.",
        },
        {
          icon: Heart,
          ar: "إدارة الداعمين والسلال المتروكة",
          en: "Donor CRM & Cart Recovery",
          descAr: "سجل الداعمين، شهادات التبرع الرسمية، وتذكير تلقائي للسلال غير المكتملة لرفع التحصيل.",
          descEn: "Donor records, verified donation certificates, and abandoned cart follow-up.",
        },
        {
          icon: Landmark,
          ar: "إدارة الأوقاف وعقود الإيجار",
          en: "Awqaf Deeds & Lease Collection",
          descAr: "حفظ الصكوك ونص شرط الواقف، جدولة الأقساط الإيجارية، وربط الريع بمصارفه المحددة.",
          descEn: "Endowment deeds, Sharia conditions, rent installments, and yield allocation.",
        },
        {
          icon: HandHeart,
          ar: "العمل التطوعي والعائد الاقتصادي",
          en: "Volunteering & Economic Impact",
          descAr: "تنظيم الفرص التطوعية، احتساب الساعات والعائد الاقتصادي، وإصدار شهادات المتطوعين.",
          descEn: "Volunteer opportunities, logged hours, economic impact, and certificates.",
        },
      ],
    },
    {
      num: "04",
      countAr: "4 وحدات",
      countEn: "4 Modules",
      titleAr: "العمليات المساندة والبوابة العامة",
      titleEn: "Operations & Public Portal",
      outcomeAr: "النتيجة العملية: يرتبط الموظف والمستودع والمركبة والخطاب الرسمي بالنظام المالي والرقابي بدلاً من بقائها معزولة في ملفات متفرقة.",
      outcomeEn: "Outcome: Connect HR, warehouse, fleet, and correspondence directly to finance and audit controls.",
      items: [
        {
          icon: UserCog,
          ar: "الموارد البشرية والرواتب (مدد / WPS)",
          en: "HR & WPS Payroll",
          descAr: "ملفات الموظفين، الحضور والإجازات، العهد، وتصدير ملفات الرواتب المتوافقة مع نظام حماية الأجور (مدد).",
          descEn: "Employee records, attendance, leaves, custodies, and WPS SIF payroll export.",
        },
        {
          icon: Boxes,
          ar: "المستودعات والتبرعات العينية",
          en: "In-Kind Warehouse & Audits",
          descAr: "متابعة الأصناف، تنبيهات حد إعادة الطلب، سندات الصرف العيني، ومحاضر الجرد الدوري.",
          descEn: "Stock tracking, reorder alerts, distribution vouchers, and audit logs.",
        },
        {
          icon: Mail,
          ar: "الاتصالات الإدارية والأسطول",
          en: "Correspondence & Fleet",
          descAr: "أرشفة الصادر والوارد والإحالات، ومتابعة المركبات والرحلات والصيانة الدورية.",
          descEn: "Official letters, internal referrals, vehicle trips, and maintenance.",
        },
        {
          icon: Globe,
          ar: "البوابة العامة وسجل التدقيق",
          en: "Public Portal & Audit Log",
          descAr: "بوابة مستقلة للجمعية للتبرع الإلكتروني وتقديم طلبات الإعانة، مع سجل تدقيق داخلي لكل حركة.",
          descEn: "Standalone giving & aid application portal backed by a full internal audit trail.",
        },
      ],
    },
  ];

  const roleDetails: Record<
    RoleTab,
    {
      labelAr: string;
      labelEn: string;
      problemAr: string;
      problemEn: string;
      headlineAr: string;
      headlineEn: string;
      pointsAr: string[];
      pointsEn: string[];
      snapshotTitleAr: string;
      snapshotTitleEn: string;
      snapshotItemsAr: Array<{ label: string; value: string }>;
      snapshotItemsEn: Array<{ label: string; value: string }>;
    }
  > = {
    chairman: {
      labelAr: "رئيس مجلس الإدارة",
      labelEn: "Board Chairman",
      problemAr: "صعوبة الاطمئنان المستمر على جاهزية الحوكمة والوضع المالي دون انتظار تقارير يدوية متأخرة.",
      problemEn: "Waiting for delayed manual reports to verify governance readiness and financial status.",
      headlineAr: "رؤية تنفيذية واضحة وجاهزية مستمرة لاجتماعات المجلس",
      headlineEn: "Clear executive oversight and continuous board readiness",
      pointsAr: [
        "متابعة مؤشر الحوكمة اللحظي ومعرفة أي متطلب ناقص قبل موعد التقييم.",
        "اعتماد محاضر اجتماعات المجلس والتصويت الإلكتروني على القرارات من أي مكان.",
        "الاطلاع الفوري على القوائم المالية وسجل التدقيق الداخلي بصلاحية قراءة آمنة.",
      ],
      pointsEn: [
        "Track governance readiness continuously and spot missing items early.",
        "Approve board minutes and vote on resolutions securely from anywhere.",
        "Review live financial statements and audit trails with read-only board access.",
      ],
      snapshotTitleAr: "ملخص لوحة المجلس (بيانات نموذجية)",
      snapshotTitleEn: "Board Snapshot (Sample Data)",
      snapshotItemsAr: [
        { label: "جاهزية شواهد الحوكمة", value: "94%" },
        { label: "محاضر الاجتماعات المقفلة", value: "4 / 4" },
        { label: "توازن ميزان المراجعة", value: "متوازن" },
      ],
      snapshotItemsEn: [
        { label: "Governance Evidence", value: "94%" },
        { label: "Signed Board Minutes", value: "4 / 4" },
        { label: "Trial Balance", value: "Balanced" },
      ],
    },
    ceo: {
      labelAr: "المدير التنفيذي",
      labelEn: "Executive Director",
      problemAr: "تشتت متابعة الإدارات اليومية بين جداول منفصلة وتكرار المتابعة اليدوية مع كل قسم.",
      problemEn: "Managing daily departments across disconnected files and manual status follow-ups.",
      headlineAr: "قيادة إدارات الجمعية من شاشة واحدة منظّمة",
      headlineEn: "Lead every department from one organized workspace",
      pointsAr: [
        "مراقبة التدفق النقدي ومعدل صرف المشاريع وتنبيهات الموازنة قبل حدوث العجز.",
        "توزيع الصلاحيات بدقة لكل موظف (محاسب، باحث، عضو مجلس) مع فصل واضح للمهام.",
        "إدارة المراسلات الرسمية والموارد البشرية والمستودعات والأسطول من مكان واحد.",
      ],
      pointsEn: [
        "Monitor cashflow, project burn rates, and budget alerts proactively.",
        "Assign strict role-based permissions across finance, research, and operations.",
        "Coordinate correspondence, HR, warehouse, and fleet without switching tools.",
      ],
      snapshotTitleAr: "لوحة القيادة التنفيذية (بيانات نموذجية)",
      snapshotTitleEn: "Executive Snapshot (Sample Data)",
      snapshotItemsAr: [
        { label: "المشاريع النشطة", value: "6 مشاريع" },
        { label: "طلبات بانتظار الاعتماد", value: "3 طلبات" },
        { label: "التنبيهات المالية", value: "لا يوجد عجز" },
      ],
      snapshotItemsEn: [
        { label: "Active Projects", value: "6 Projects" },
        { label: "Pending Approvals", value: "3 Requests" },
        { label: "Budget Alerts", value: "On Track" },
      ],
    },
    accountant: {
      labelAr: "المحاسب المالي",
      labelEn: "Financial Accountant",
      problemAr: "إعادة إدخال القيود يدوياً بعد كل تبرع أو أمر صرف مما يستهلك الوقت ويرفع احتمالية الخطأ.",
      problemEn: "Re-entering journal lines manually after every donation or payout.",
      headlineAr: "ترحيل آلي للقيود وفصل دقيق للأموال المقيدة",
      headlineEn: "Automated journal posting and strict restricted-fund separation",
      pointsAr: [
        "ترحيل قيود يومية تلقائية فور تحصيل التبرعات أو اعتماد أوامر الصرف.",
        "منع ترحيل أي قيد غير متوازن مع فصل تلقائي بين صافي الأصول المقيدة وغير المقيدة.",
        "إصدار ميزان المراجعة وقائمة الأنشطة والمركز المالي وسندات QR بنقرة واحدة.",
      ],
      pointsEn: [
        "Auto-post journal entries upon confirmed donations and approved payouts.",
        "Enforce balanced debits/credits with restricted net-asset separation.",
        "Generate trial balance, activity statements, and QR vouchers instantly.",
      ],
      snapshotTitleAr: "الرقابة المحاسبية (بيانات نموذجية)",
      snapshotTitleEn: "Accounting Control (Sample Data)",
      snapshotItemsAr: [
        { label: "القيود غير المتوازنة", value: "0 (محظورة)" },
        { label: "فصل الزكاة والمقيد", value: "مفعّل آلياً" },
        { label: "القوائم المالية", value: "جاهزة للطباعة" },
      ],
      snapshotItemsEn: [
        { label: "Unbalanced Entries", value: "0 (Blocked)" },
        { label: "Restricted Funds", value: "Auto-Split" },
        { label: "Financial Reports", value: "Print-Ready" },
      ],
    },
    researcher: {
      labelAr: "الباحث الاجتماعي",
      labelEn: "Social Researcher",
      problemAr: "تناثر بيانات الأسرة والتابعين ومرفقات الحالة بين ملفات ورقية ومحادثات متفرقة.",
      problemEn: "Scattered family records and attachments across paper folders and messages.",
      headlineAr: "ملف موحد للأسرة وقرار أسرع للجنة المساعدات",
      headlineEn: "Unified family dossier and faster aid committee decisions",
      pointsAr: [
        "استعراض بيانات الأسرة والتابعين والدخل ومعادلة خط الفقر في شاشة واحدة.",
        "استقبال طلبات الإعانة القادمة مباشرة من البوابة العامة للجمعية.",
        "رفع التوصية للجنة المساعدات وتجهيز الحالات المعتمدة للصرف البنكي السريع.",
      ],
      pointsEn: [
        "Review family members, income, and poverty-line scoring in one view.",
        "Receive aid applications directly from your organization's public portal.",
        "Submit committee recommendations and prepare approved SARIE payout batches.",
      ],
      snapshotTitleAr: "مسار دراسة الحالة (بيانات نموذجية)",
      snapshotTitleEn: "Case Review Flow (Sample Data)",
      snapshotItemsAr: [
        { label: "حالات قيد الدراسة", value: "12 أسرة" },
        { label: "معتمد للصرف البنكي", value: "8 حالات" },
        { label: "حساب فجوة الدخل", value: "تلقائي" },
      ],
      snapshotItemsEn: [
        { label: "Under Review", value: "12 Families" },
        { label: "Approved for Payout", value: "8 Cases" },
        { label: "Income Gap Scoring", value: "Automatic" },
      ],
    },
    waqf: {
      labelAr: "ناظر الوقف",
      labelEn: "Waqf Superintendent",
      problemAr: "متابعة عقود الإيجار وتحصيل الأقساط ومطابقة شرط الواقف عبر جداول منفصلة عن الحسابات.",
      problemEn: "Tracking leases, rent installments, and Sharia conditions in disconnected spreadsheets.",
      headlineAr: "حفظ الأصول الوقفية وتحصيل الريع وفق شرط الواقف",
      headlineEn: "Preserve endowment assets and honor Sharia conditions transparently",
      pointsAr: [
        "توثيق صكوك الأوقاف ونصوص شروط الواقفين وربط كل وقف بمصارفه المحددة.",
        "إدارة عقود الإيجار وجدولة الأقساط والتنبيه بالاستحقاقات والمتأخرات.",
        "متابعة العائد السنوي وصرف الريع بشفافية محاسبية وتقارير جاهزة لمجلس النظارة.",
      ],
      pointsEn: [
        "Archive endowment deeds, Sharia conditions, and designated channels.",
        "Manage leases, installment schedules, and overdue rent notifications.",
        "Track annual yields and disbursements with board-ready transparency.",
      ],
      snapshotTitleAr: "ملخص الأصول الوقفية (بيانات نموذجية)",
      snapshotTitleEn: "Awqaf Overview (Sample Data)",
      snapshotItemsAr: [
        { label: "نسبة تحصيل الأقساط", value: "98%" },
        { label: "مطابقة شرط الواقف", value: "موثّقة" },
        { label: "الربط بمراكز التكلفة", value: "تلقائي" },
      ],
      snapshotItemsEn: [
        { label: "Rent Collection", value: "98%" },
        { label: "Sharia Condition", value: "Verified" },
        { label: "Cost Center Link", value: "Automatic" },
      ],
    },
  };

  const faqs = [
    {
      qAr: "كيف يُحدد سعر التفعيل والاشتراك؟",
      qEn: "How is pricing determined?",
      aAr: "لا نعرض أسعاراً أو باقات موحدة؛ لأن احتياج كل جمعية أو وقف يختلف حسب حجم التشغيل وعدد المستخدمين واحتياجات نقل البيانات والتدريب والدعم. بعد إرسال طلبك يتواصل معك فريقنا لفهم احتياجك والاتفاق على السعر المناسب، وإرسال الطلب لا يلزمك بأي التزام مالي.",
      aEn: "We do not publish rigid tiers because every organization's needs differ by team size, migration, training, and support. After you submit your request, our team discusses your requirements and agrees on custom pricing with zero obligation.",
    },
    {
      qAr: "كيف تضمن المنصة سرية وعزل بيانات كل جمعية أو وقف؟",
      qEn: "How is each organization's data isolated and secured?",
      aAr: "لكل جمعية أو وقف مساحة سحابية مستقلة ومعزولة تماماً عن بقية المنظمات، بحيث لا يمكن لأي جهة الاطلاع على بيانات جهة أخرى. كما يُطبّق نظام صلاحيات دقيق لكل دور وظيفي، مع تشفير كامل للاتصال عبر HTTPS ونسخ احتياطي دوري للبيانات.",
      aEn: "Every organization operates in a logically isolated workspace with strict server-enforced role permissions, HTTPS encryption, and scheduled backups.",
    },
    {
      qAr: "هل تساعدون في نقل البيانات من ملفات Excel أو نظام سابق؟",
      qEn: "Do you help migrate data from Excel or a previous system?",
      aAr: "نعم، نناقش خلال مكالمة التفعيل حجم البيانات الحالية لديكم (مثل دليل الحسابات، قوائم المستفيدين، الداعمين، أو الأصول الوقفية) ونتفق على خطة الترحيل والتدريب المناسبة قبل الإطلاق.",
      aEn: "Yes. During the onboarding call we review your existing spreadsheets or legacy records and agree on a structured migration and training plan.",
    },
    {
      qAr: "هل تشمل المنصة جميع الوحدات الـ 14 أم تُقفل بعض المزايا؟",
      qEn: "Are all 14 modules included upon activation?",
      aAr: "نعم، عند تفعيل منظمتك تُتاح جميع الوحدات الـ 14 المترابطة (المالية، الحوكمة، المستفيدون، الأوقاف، الموارد البشرية، المستودعات، والبوابة العامة) وفق الصلاحيات التي يحددها مدير الجمعية لفريقه.",
      aEn: "Yes, all 14 integrated operational modules are available upon activation according to the role permissions set by your administrator.",
    },
    {
      qAr: "كم يستغرق الرد على الطلب وتجهيز المساحة السحابية؟",
      qEn: "How fast do you respond and provision the workspace?",
      aAr: "يتواصل معك فريقنا خلال يوم عمل واحد من استلام الطلب، وبعد الاتفاق على نطاق التفعيل يتم تجهيز المساحة السحابية ودليل الحسابات المبدئي والبوابة العامة لمنظمتك.",
      aEn: "Our team responds within one business day, and provisions your workspace, initial chart of accounts, and public portal immediately upon agreement.",
    },
  ];

  const currentRole = roleDetails[activeRoleTab];
  const navLinks: Array<{ id: SectionId; ar: string; en: string }> = [
    { id: "solutions", ar: "الجمعيات والأوقاف", en: "Solutions" },
    { id: "modules", ar: "المنظومات الـ 14", en: "14 Modules" },
    { id: "roles", ar: "الأدوار الوظيفية", en: "By Role" },
    { id: "faq", ar: "الأسئلة الشائعة", en: "FAQ" },
  ];

  const focusRing =
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col overflow-x-clip">
      {/* Skip to Main Content (Accessibility) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-brand focus:text-white focus:text-sm focus:font-bold"
      >
        {isAr ? "تجاوز إلى المحتوى الرئيسي" : "Skip to main content"}
      </a>

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-lg border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link href="/" className={`flex items-center shrink-0 rounded-lg ${focusRing}`}>
            <BrandLogo variant="wordmark" size="md" />
          </Link>

          <nav
            aria-label={isAr ? "التنقل الرئيسي" : "Primary navigation"}
            className="hidden lg:flex items-center gap-5 text-sm font-semibold text-ink-soft"
          >
            {navLinks.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={isActive ? "location" : undefined}
                  className={`px-2 py-1.5 rounded-lg transition-colors ${focusRing} ${
                    isActive
                      ? "text-brand font-bold bg-brand/8"
                      : "text-ink-soft hover:text-brand"
                  }`}
                >
                  {isAr ? item.ar : item.en}
                </a>
              );
            })}
            <Link
              href="/ngo/yumnan-demo"
              onClick={() => trackEvent("demo_portal_click", { location: "header" })}
              className={`px-2 py-1.5 rounded-lg text-ink-soft hover:text-brand transition-colors ${focusRing}`}
            >
              {isAr ? "البوابة النموذجية" : "Demo Portal"}
            </Link>
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={toggleLocale}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-ink-soft hover:text-ink hover:bg-surface-muted transition-colors ${focusRing}`}
              aria-label={isAr ? "التبديل إلى الإنجليزية" : "Switch to Arabic"}
            >
              {isAr ? "EN" : "AR"}
            </button>
            <span className="h-4 w-px bg-line" aria-hidden="true" />
            <Link
              href={user ? "/dashboard" : "/login"}
              className={`min-h-[40px] inline-flex items-center px-2.5 py-1.5 rounded-lg text-sm font-bold text-brand hover:text-brand-hover transition-colors ${focusRing}`}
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
              onClick={() => trackEvent("cta_click", { cta_location: "header" })}
              className={`min-h-[44px] inline-flex items-center gap-2 ps-4 pe-2 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-sm font-bold shadow-xs transition-colors ${focusRing}`}
            >
              <span>{isAr ? "اطلب التفعيل" : "Request Activation"}</span>
              <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center" aria-hidden="true">
                <DiagArrow className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>

          {/* Mobile Clean Header: Primary CTA + Accessible Hamburger (>=44px) */}
          <div className="flex md:hidden items-center gap-2">
            <a
              href="#request"
              onClick={() => trackEvent("cta_click", { cta_location: "mobile_header" })}
              className={`min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold transition-colors ${focusRing}`}
            >
              {isAr ? "اطلب التفعيل" : "Activate"}
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-line bg-white text-ink hover:bg-surface-muted transition-colors ${focusRing}`}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={
                mobileMenuOpen
                  ? isAr
                    ? "إغلاق قائمة التنقل"
                    : "Close navigation menu"
                  : isAr
                  ? "فتح قائمة التنقل"
                  : "Open navigation menu"
              }
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div id="mobile-nav-drawer" className="md:hidden border-t border-line bg-white px-4 py-4 space-y-3 shadow-lg">
            <nav aria-label={isAr ? "قائمة الجوال" : "Mobile navigation"} className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {navLinks.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-[44px] flex items-center px-3 rounded-xl hover:bg-surface-muted ${focusRing}`}
                >
                  {isAr ? item.ar : item.en}
                </a>
              ))}
              <Link
                href="/ngo/yumnan-demo"
                onClick={() => {
                  setMobileMenuOpen(false);
                  trackEvent("demo_portal_click", { location: "mobile_menu" });
                }}
                className={`min-h-[44px] flex items-center px-3 rounded-xl text-brand hover:bg-surface-muted ${focusRing}`}
              >
                {isAr ? "استعراض البوابة النموذجية" : "Explore Demo Portal"}
              </Link>
            </nav>

            <div className="pt-3 border-t border-line flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Link
                  href={user ? "/dashboard" : "/login"}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex-1 min-h-[44px] inline-flex items-center justify-center rounded-xl border border-line text-sm font-bold text-brand ${focusRing}`}
                >
                  {user ? (isAr ? "لوحة التحكم" : "Dashboard") : isAr ? "تسجيل الدخول" : "Sign In"}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    toggleLocale();
                    setMobileMenuOpen(false);
                  }}
                  className={`min-w-[64px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-line bg-surface-muted text-xs font-bold text-ink-soft ${focusRing}`}
                >
                  {isAr ? "EN" : "AR"}
                </button>
              </div>
              <a
                href="#request"
                onClick={() => {
                  setMobileMenuOpen(false);
                  trackEvent("cta_click", { cta_location: "mobile_menu" });
                }}
                className={`w-full min-h-[48px] inline-flex items-center justify-center rounded-full bg-brand hover:bg-brand-hover text-white text-sm font-bold ${focusRing}`}
              >
                {isAr ? "اطلب تفعيل جمعيتك أو وقفك" : "Activate Your Organization"}
              </a>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {/* 1. Hero Section (Clean, Direct, Zero Clutter) */}
        <section className="relative pt-10 pb-10 sm:pt-16 sm:pb-14 bg-gradient-to-b from-[#EFF4FA] via-canvas to-canvas">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-5 sm:space-y-6">
            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black text-ink leading-[1.22]">
              {isAr ? (
                <>
                  {"النظام السحابي المتكامل لإدارة "}
                  <span className="inline-block px-3.5 py-0.5 rounded-2xl bg-brand/10 text-brand">
                    الجمعيات والأوقاف
                  </span>
                </>
              ) : (
                <>
                  {"The Complete Cloud System for "}
                  <span className="inline-block px-3.5 py-0.5 rounded-2xl bg-brand/10 text-brand">
                    Non-Profits &amp; Awqaf
                  </span>
                </>
              )}
            </h1>

            <p className="text-base sm:text-lg text-ink-soft max-w-2xl mx-auto leading-relaxed">
              {isAr
                ? "14 وحدة مترابطة تدير المحاسبة والحوكمة والمستفيدين والأوقاف من مكان واحد، دون إدخال مكرر أو ملفات متفرقة."
                : "14 connected modules to manage accounting, governance, beneficiaries, and Awqaf in one place — without duplicate entry or scattered spreadsheets."}
            </p>

            {/* Primary & Secondary CTA */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <a
                href="#request"
                onClick={() => trackEvent("cta_click", { cta_location: "hero" })}
                className={`w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-3 ps-6 pe-2.5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-sm sm:text-base font-bold shadow-md shadow-brand/15 transition-colors ${focusRing}`}
              >
                <span>{isAr ? "اطلب تفعيل جمعيتك أو وقفك" : "Activate Your Organization"}</span>
                <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center" aria-hidden="true">
                  <DiagArrow className="w-4 h-4" />
                </span>
              </a>

              <Link
                href="/ngo/yumnan-demo"
                onClick={() => trackEvent("demo_portal_click", { location: "hero" })}
                className={`w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-line-strong bg-white hover:bg-surface-muted text-sm font-bold text-brand transition-colors ${focusRing}`}
              >
                <span>{isAr ? "استعرض البوابة النموذجية" : "Explore Demo Portal"}</span>
                <ArrowIcon className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            {/* Pricing & No-Obligation Reassurance Line */}
            <p className="text-xs sm:text-sm text-ink-muted font-medium">
              {isAr
                ? "السعر يُحدد بعد التواصل وفهم احتياج منظمتك، وإرسال الطلب لا يلزمك بأي اتفاق."
                : "Pricing is agreed upon after discussing your organization's needs. Submitting a request carries zero obligation."}
            </p>

            {/* Verifiable Technical Trust Indicators */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs sm:text-sm font-semibold text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <Database className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                {isAr ? "عزل بيانات مستقل لكل منظمة" : "Isolated data per organization"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                {isAr ? "صلاحيات أدوار محمية على الخادم" : "Server-enforced role permissions"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Server className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                {isAr ? "نسخ احتياطي دوري وتشفير HTTPS" : "Scheduled backups & HTTPS encryption"}
              </span>
            </div>
          </div>
        </section>

        {/* 2. Honest Institutional Trust & Proof Strip (Right Below Hero) */}
        <section aria-label={isAr ? "مؤشرات الموثوقية والتشغيل" : "Institutional trust indicators"} className="py-6 border-y border-line bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-sm font-bold text-brand">
                {isAr
                  ? "مصممة لمتطلبات الجمعيات الأهلية والأوقاف في المملكة العربية السعودية"
                  : "Engineered for Saudi Non-Profit Associations & Awqaf requirements"}
              </p>
              <span className="text-xs font-semibold text-ink-muted">
                {isAr
                  ? "إحدى مبادرات شركة فلك القوت — الرقم الموحد: 7055666817"
                  : "An initiative by Falak Al-Qoot Company — Unified No.: 7055666817"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-canvas border border-line flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-ink">
                    {isAr ? "مهيأة لمعايير القطاع غير الربحي" : "Aligned with Non-Profit Standards"}
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                    {isAr
                      ? "دليل حسابات غير ربحي جاهز ومتابعة شواهد المركز الوطني (NCNP)."
                      : "Pre-built non-profit chart of accounts & NCNP compliance tracking."}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-canvas border border-line flex items-start gap-3">
                <Receipt className="w-5 h-5 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-ink">
                    {isAr ? "تدعم صيغ الصرف والرواتب المحلية" : "Local Banking & Payroll Exports"}
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                    {isAr
                      ? "تصدير مسيرات المساعدات لنظام سريع (SARIE) وملفات رواتب مدد (WPS)."
                      : "Export SARIE aid payout batches and Mudad WPS payroll files."}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-canvas border border-line flex items-start gap-3">
                <Clock className="w-5 h-5 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-ink">
                    {isAr ? "تواصل مباشر خلال يوم عمل" : "Direct Response in 1 Business Day"}
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                    {isAr
                      ? "جلسة تعريفية لفهم احتياج منظمتك وتحديد التفعيل الأنسب دون التزام مسبق."
                      : "Discovery call to tailor your activation with zero upfront obligation."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Interactive Workspace Preview (Clearly Labeled as Sample Data) */}
        <section id="preview" className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-ink">
                  {isAr ? "نظرة سريعة على بيئة العمل داخل المنصة" : "Inside the Yumnan Workspace"}
                </h2>
                <p className="text-sm text-ink-muted mt-1">
                  {isAr
                    ? "تنقّل بين الأقسام التالية لمعاينة شكل الشاشات التشغيلية الفعلية."
                    : "Switch between modules below to preview the real operational interface."}
                </p>
              </div>
              <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning-soft text-warning border border-amber-200 text-xs font-bold">
                {isAr ? "بيانات نموذجية للعرض التوضيحي فقط" : "Sample Data for Preview Only"}
              </span>
            </div>

            <div className="rounded-3xl bg-night p-2 sm:p-3.5 shadow-xl border border-slate-800">
              <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden">
                {/* Preview Sidebar / Mobile Horizontal Scroll Tablist */}
                <div className="lg:col-span-3 bg-night text-white p-3.5 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="text-sm font-bold text-white truncate">
                        {isAr ? "جمعية نموذجية (عرض)" : "Model Association"}
                      </div>
                      <span className="text-2xs font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md shrink-0">
                        {isAr ? "نموذجي" : "Demo"}
                      </span>
                    </div>

                    <div
                      role="tablist"
                      aria-label={isAr ? "أقسام معاينة المنصة" : "Platform preview modules"}
                      className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1.5 lg:pb-0 snap-x"
                    >
                      {previewTabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = activePreview === tab.id;
                        return (
                          <button
                            key={tab.id}
                            id={`preview-tab-${tab.id}`}
                            role="tab"
                            type="button"
                            aria-selected={active}
                            aria-controls={`preview-panel-${tab.id}`}
                            tabIndex={active ? 0 : -1}
                            onKeyDown={(e) =>
                              handleTabKeyDown(
                                e,
                                previewTabs.map((t) => t.id),
                                activePreview,
                                (next) => {
                                  setActivePreview(next);
                                  trackEvent("preview_tab_change", { tab: next });
                                }
                              )
                            }
                            onClick={() => {
                              setActivePreview(tab.id);
                              trackEvent("preview_tab_change", { tab: tab.id });
                            }}
                            className={`snap-start min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                              active
                                ? "bg-white/15 text-white border border-white/15"
                                : "text-slate-300 hover:text-white hover:bg-white/5"
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Preview Content Panel */}
                <div
                  id={`preview-panel-${activePreview}`}
                  role="tabpanel"
                  aria-labelledby={`preview-tab-${activePreview}`}
                  className="lg:col-span-9 bg-white p-5 sm:p-8 flex flex-col justify-between gap-6"
                >
                  {activePreview === "finance" && (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
                        <div>
                          <h3 className="text-lg font-bold text-ink">
                            {isAr ? "الإدارة المالية ومراكز التكلفة" : "Finance & Cost Centers"}
                          </h3>
                          <p className="text-sm text-ink-muted mt-0.5">
                            {isAr
                              ? "ترحيل قيود يومية تلقائي ومراقبة لحظية للموازنات (أرقام افتراضية للتوضيح)"
                              : "Automated journal posting and live budget tracking (illustrative figures)"}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-success-soft text-success text-xs font-bold border border-emerald-200">
                          {isAr ? "ميزان متوازن" : "Balanced Ledger"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl bg-canvas border border-line">
                          <div className="text-xs font-semibold text-ink-muted">{isAr ? "التبرعات المحصلة" : "Collected Donations"}</div>
                          <div className="text-2xl font-black text-ink mt-1.5 tabular-nums">
                            1,485,000 <span className="text-xs font-semibold text-ink-muted">{isAr ? "ر.س" : "SAR"}</span>
                          </div>
                        </div>
                        <div className="p-4 rounded-2xl bg-canvas border border-line">
                          <div className="text-xs font-semibold text-ink-muted">{isAr ? "الأصول المقيدة" : "Restricted Assets"}</div>
                          <div className="text-2xl font-black text-brand mt-1.5 tabular-nums">
                            920,400 <span className="text-xs font-semibold text-ink-muted">{isAr ? "ر.س" : "SAR"}</span>
                          </div>
                        </div>
                        <div className="p-4 rounded-2xl bg-canvas border border-line">
                          <div className="text-xs font-semibold text-ink-muted">{isAr ? "السيولة المتاحة" : "Available Cash"}</div>
                          <div className="text-2xl font-black text-ink mt-1.5 tabular-nums">
                            615,200 <span className="text-xs font-semibold text-ink-muted">{isAr ? "ر.س" : "SAR"}</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {[
                          { name: isAr ? "برنامج كفالة الأيتام الشامل" : "Orphan Comprehensive Care", pct: 74 },
                          { name: isAr ? "كسوة الشتاء والإغاثة الأسرية" : "Winter Relief Support", pct: 52 },
                        ].map((row) => (
                          <div key={row.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 border-b border-line last:border-0">
                            <span className="text-sm font-bold text-ink">{row.name}</span>
                            <div className="flex items-center gap-3 sm:w-64">
                              <div className="flex-1 h-2.5 rounded-full bg-surface-muted overflow-hidden">
                                <div className="h-full rounded-full bg-accent" style={{ width: `${row.pct}%` }} />
                              </div>
                              <span className="text-xs font-mono font-bold text-ink-soft w-10 text-end">{row.pct}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreview === "governance" && (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
                        <div>
                          <h3 className="text-lg font-bold text-ink">{isAr ? "مصفوفة الحوكمة والامتثال" : "Governance & Compliance Matrix"}</h3>
                          <p className="text-sm text-ink-muted mt-0.5">{isAr ? "متابعة شواهد الالتزام والشفافية والسلامة المالية (أرقام افتراضية)" : "Track compliance, transparency, and financial safety evidence (illustrative)"}</p>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-success-soft text-success text-xs font-bold border border-emerald-200">{isAr ? "نموذج جاهزية: 94%" : "Sample Readiness: 94%"}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {[
                          { label: isAr ? "الامتثال والالتزام" : "Compliance", score: "96%" },
                          { label: isAr ? "الشفافية والإفصاح" : "Transparency", score: "92%" },
                          { label: isAr ? "السلامة المالية" : "Financial Safety", score: "94%" },
                        ].map((item) => (
                          <div key={item.label} className="p-5 rounded-2xl bg-canvas border border-line">
                            <div className="text-xs font-semibold text-ink-muted">{item.label}</div>
                            <div className="text-3xl font-black text-brand mt-2 tabular-nums">{item.score}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreview === "beneficiaries" && (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
                        <div>
                          <h3 className="text-lg font-bold text-ink">{isAr ? "ملف المستفيد ولجنة المساعدات" : "Beneficiaries & Aid Committee"}</h3>
                          <p className="text-sm text-ink-muted mt-0.5">{isAr ? "دراسة الحالة، قرار اللجنة، وتصدير مسير الصرف البنكي (بيانات نموذجية)" : "Case study, committee decision, and bank batch export (sample data)"}</p>
                        </div>
                      </div>
                      <div className="divide-y divide-line">
                        {[
                          { code: "BEN-1042", type: isAr ? "دعم إيجار سكني عاجل" : "Urgent Housing Rent", status: isAr ? "معتمد للصرف" : "Approved", amount: "4,000" },
                          { code: "BEN-1048", type: isAr ? "كفالة أسرة أيتام شهرية" : "Monthly Orphan Support", status: isAr ? "معتمد للصرف" : "Approved", amount: "3,500" },
                        ].map((row) => (
                          <div key={row.code} className="py-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-xs font-bold text-brand bg-surface-muted px-2.5 py-1 rounded-lg">{row.code}</span>
                              <span className="font-semibold text-ink">{row.type}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="px-2.5 py-1 rounded-full bg-success-soft text-success text-xs font-bold">{row.status}</span>
                              <span className="font-mono font-bold text-ink">{row.amount} {isAr ? "ر.س" : "SAR"}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreview === "awqaf" && (
                    <div className="space-y-6">
                      <div className="pb-4 border-b border-line">
                        <h3 className="text-lg font-bold text-ink">{isAr ? "إدارة الأوقاف وعقود الإيجار" : "Awqaf & Lease Stewardship"}</h3>
                        <p className="text-sm text-ink-muted mt-0.5">{isAr ? "توثيق الصكوك وتحصيل الأقساط ومطابقة شرط الواقف (بيانات نموذجية)" : "Deed registry, rent installments, and Sharia compliance (sample data)"}</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {[
                          { name: isAr ? "وقف تجاري (نموذج)" : "Commercial Waqf (Sample)", deed: "DEED-440192", income: "420,000", note: isAr ? "تحصيل الأقساط منتظم • مطابق لشرط الواقف" : "On-time collection • Compliant" },
                          { name: isAr ? "وقف سكني (نموذج)" : "Residential Waqf (Sample)", deed: "DEED-882104", income: "280,000", note: isAr ? "ريع مخصص لرعاية الأيتام والعلاج" : "Allocated to Orphan & Medical Care" },
                        ].map((w) => (
                          <div key={w.deed} className="p-5 rounded-2xl bg-canvas border border-line space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-ink">{w.name}</span>
                              <span className="text-xs font-mono text-ink-muted">{w.deed}</span>
                            </div>
                            <div className="text-2xl font-black text-brand tabular-nums">
                              {w.income} <span className="text-xs font-semibold text-ink-muted">{isAr ? "ر.س / سنوياً" : "SAR / yr"}</span>
                            </div>
                            <div className="text-xs font-semibold text-success">{w.note}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Before vs After Comparison */}
        <section className="py-14 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-8">
            <h2 className="text-2xl sm:text-3xl font-black text-ink">
              {isAr ? "لماذا تنتقل الجمعيات والأوقاف إلى يمنان؟" : "Why Organizations Move to Yumnan"}
            </h2>
            <p className="text-sm sm:text-base text-ink-soft mt-2">
              {isAr
                ? "الفرق العملي بين العمل بالملفات المتفرقة والعمل داخل منظومة مترابطة."
                : "The operational difference between scattered spreadsheets and one connected system."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-line p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-line">
                <h3 className="text-base font-bold text-ink-soft">
                  {isAr ? "الأنظمة التقليدية والملفات المتفرقة" : "Legacy Tools & Spreadsheets"}
                </h3>
                <span className="text-xs font-bold text-danger bg-danger-soft px-3 py-1 rounded-full">
                  {isAr ? "قبل يمنان" : "Before"}
                </span>
              </div>
              <ul className="space-y-3.5 text-sm text-ink-soft leading-relaxed">
                {[
                  isAr ? "تشتت الإجراء الواحد بين عدة شاشات ومستندات منفصلة." : "Single workflows split across multiple disconnected files.",
                  isAr ? "إعادة إدخال القيود المحاسبية يدوياً بعد كل تبرع أو مساعدة." : "Manual accounting re-entry after every donation or payout.",
                  isAr ? "ضغط مفاجئ قبل تقييم الحوكمة لجمع المحاضر والوثائق." : "Last-minute rush assembling governance records.",
                  isAr ? "متابعة عقود وأقساط الأوقاف بعيداً عن الحسابات الرسمية." : "Tracking Waqf leases outside the accounting ledger.",
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 text-danger shrink-0 mt-1" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-3xl border-2 border-accent/35 shadow-sm p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-emerald-100">
                <h3 className="text-base font-bold text-brand">
                  {isAr ? "منصة يمنان السحابية المترابطة" : "Yumnan Unified Cloud"}
                </h3>
                <span className="text-xs font-bold text-success bg-success-soft px-3 py-1 rounded-full border border-emerald-200">
                  {isAr ? "مع يمنان" : "With Yumnan"}
                </span>
              </div>
              <ul className="space-y-3.5 text-sm text-ink font-medium leading-relaxed">
                {[
                  isAr ? "مسار واحد متصل من الطلب والاعتماد حتى الصرف والأرشفة." : "One continuous flow from request and approval to payout.",
                  isAr ? "ترحيل محاسبي آلي يربط التبرع والمساعدة والوقف بدليل الحسابات." : "Auto-posting ledger linking donations, aid, and Awqaf.",
                  isAr ? "شواهد حوكمة ومحاضر مجالس محفوظة وجاهزة طوال العام." : "Audit-ready governance evidence and signed minutes all year.",
                  isAr ? "بوابة مستقلة للجمعية وتحصيل منظم لعقود الأوقاف بسندات QR." : "Standalone public portal & structured Waqf rent collection.",
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-1" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 5. Dedicated Solutions: الجمعيات الأهلية vs. الأوقاف */}
        <section id="solutions" className="scroll-mt-20 pb-16 sm:pb-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-8">
            <h2 className="text-2xl sm:text-3xl font-black text-ink">
              {isAr ? "حلول مصممة للجمعيات الأهلية وللأوقاف" : "Purpose-Built for Associations & Awqaf"}
            </h2>
            <p className="text-sm sm:text-base text-ink-soft mt-2">
              {isAr
                ? "اختر المسار الذي يطابق طبيعة عمل منظمتك."
                : "Tailored workflows for both charitable associations and endowment entities."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-line p-6 sm:p-8 space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-brand text-white flex items-center justify-center" aria-hidden="true">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-ink">
                  {isAr ? "للجمعيات الأهلية والمؤسسات الخيرية" : "For Non-Profit Associations"}
                </h3>
                <p className="text-sm text-ink-soft mt-1.5 leading-relaxed">
                  {isAr
                    ? "تغطية كاملة لدورة عمل الجمعية من استقبال المستفيد حتى الصرف البنكي والتقارير التنظيمية."
                    : "End-to-end coverage from beneficiary intake to bank payouts and regulatory reporting."}
                </p>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-sm font-medium text-ink-soft">
                {[
                  isAr ? "ملف المستفيد وحساب خط الفقر" : "Beneficiary dossier & scoring",
                  isAr ? "لجنة المساعدات ومسير سريع" : "Aid committee & SARIE export",
                  isAr ? "شواهد الحوكمة والجمعية العمومية" : "Governance & General Assembly",
                  isAr ? "العمل التطوعي والعائد الاقتصادي" : "Volunteering economic impact",
                  isAr ? "المستودعات والتبرعات العينية" : "In-kind warehouse & audits",
                  isAr ? "بوابة تبرع مستقلة للجمعية" : "Standalone giving portal",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-3xl border border-line p-6 sm:p-8 space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-accent text-white flex items-center justify-center" aria-hidden="true">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-ink">
                  {isAr ? "للأوقاف والكيانات الوقفية والنظّار" : "For Awqaf & Endowment Entities"}
                </h3>
                <p className="text-sm text-ink-soft mt-1.5 leading-relaxed">
                  {isAr
                    ? "حفظ دقيق للأصول الوقفية، متابعة عقود الإيجار وتحصيل الأقساط، وصرف الريع وفق شرط الواقف."
                    : "Precision asset stewardship, lease collection, and Sharia-compliant yield distribution."}
                </p>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-sm font-medium text-ink-soft">
                {[
                  isAr ? "سجل صكوك الأوقاف والأصول" : "Endowment deeds & assets",
                  isAr ? "توثيق ومطابقة شرط الواقف" : "Sharia condition compliance",
                  isAr ? "عقود الإيجار وجدولة الأقساط" : "Leases & rent installments",
                  isAr ? "ربط الريع بمراكز التكلفة" : "Yield-to-cost-center mapping",
                  isAr ? "قوائم مالية للأصول المقيدة" : "Restricted asset statements",
                  isAr ? "محاضر مجلس النظارة والتدقيق" : "Trustees minutes & audit log",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 6. Complete 14-Module Platform Map (4 Clusters = 14 Modules, Mobile Accordion) */}
        <section id="modules" className="scroll-mt-20 bg-night text-white py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
            <div className="max-w-3xl space-y-3">
              <h2 className="text-2xl sm:text-4xl font-black leading-[1.22]">
                {isAr ? (
                  <>
                    4 منظومات رئيسية تضم <span className="text-sky-200">14 وحدة تشغيلية</span>
                  </>
                ) : (
                  <>
                    4 Core Pillars Encompassing <span className="text-sky-200">14 Operational Modules</span>
                  </>
                )}
              </h2>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                {isAr
                  ? "تُصمّم تجربة التفعيل حسب احتياج منظمتك، مع ترابط مباشر بين جميع الوحدات دون تكرار إدخال البيانات."
                  : "All 14 modules connect seamlessly so your team enters data once and uses it everywhere."}
              </p>
            </div>

            <div className="space-y-4 sm:space-y-10">
              {moduleClusters.map((cluster, idx) => {
                const mobileOpen = openClusterMobile === idx;
                return (
                  <div
                    key={cluster.num}
                    className="rounded-2xl sm:rounded-none border border-white/10 sm:border-0 bg-white/[0.03] sm:bg-transparent overflow-hidden"
                  >
                    {/* Header (interactive accordion on mobile, static section header on sm+) */}
                    <button
                      type="button"
                      onClick={() => setOpenClusterMobile(mobileOpen ? -1 : idx)}
                      aria-expanded={mobileOpen}
                      className="w-full sm:pointer-events-none p-4 sm:p-0 sm:pb-3 sm:border-b sm:border-white/15 flex items-center justify-between gap-3 text-start focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono font-bold text-sky-200 bg-white/10 px-2.5 py-1 rounded-lg">
                          {cluster.num}
                        </span>
                        <div>
                          <h3 className="text-base sm:text-lg font-bold text-white">
                            {isAr ? cluster.titleAr : cluster.titleEn}
                          </h3>
                          <span className="text-xs text-slate-300 sm:hidden">
                            {isAr ? cluster.countAr : cluster.countEn}
                          </span>
                        </div>
                      </div>
                      <span className="hidden sm:inline-block text-xs font-semibold text-sky-200">
                        {isAr ? cluster.countAr : cluster.countEn}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-slate-300 sm:hidden transition-transform ${
                          mobileOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <div className={`${mobileOpen ? "block" : "hidden"} sm:block px-4 pb-4 sm:px-0 sm:pb-0 sm:pt-4 space-y-4`}>
                      <p className="text-xs sm:text-sm text-emerald-200 font-medium leading-relaxed">
                        {isAr ? cluster.outcomeAr : cluster.outcomeEn}
                      </p>

                      <div className={`grid grid-cols-1 md:grid-cols-2 ${cluster.items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"} gap-4`}>
                        {cluster.items.map((item) => {
                          const Icon = item.icon;
                          return (
                            <div
                              key={item.en}
                              className="rounded-2xl bg-white/[0.06] border border-white/12 p-5 space-y-2.5"
                            >
                              <div className="w-9 h-9 rounded-xl bg-white/12 text-white flex items-center justify-center" aria-hidden="true">
                                <Icon className="w-4 h-4" />
                              </div>
                              <h4 className="text-sm sm:text-base font-bold text-white">
                                {isAr ? item.ar : item.en}
                              </h4>
                              <p className="text-sm text-slate-200 leading-relaxed">
                                {isAr ? item.descAr : item.descEn}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. Role-Based Value Switcher (With Visual Snapshot + Problem + 3 Outcomes) */}
        <section id="roles" className="scroll-mt-20 py-14 sm:py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-ink">
              {isAr ? "كيف تخدم يمنان كل دور في فريقك؟" : "Tailored for Every Role in Your Team"}
            </h2>
            <p className="text-sm sm:text-base text-ink-soft">
              {isAr
                ? "اختر الدور الوظيفي لاستعراض المشكلة التي يعالجها النظام والنتائج اليومية."
                : "Select a role to see the specific problem solved and daily outcomes."}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={isAr ? "الأدوار الوظيفية" : "Team roles"}
            className="flex items-center sm:justify-center gap-2 overflow-x-auto pb-2 mb-6 snap-x"
          >
            {(Object.keys(roleDetails) as RoleTab[]).map((rk) => {
              const active = activeRoleTab === rk;
              return (
                <button
                  key={rk}
                  id={`role-tab-${rk}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls={`role-panel-${rk}`}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) =>
                    handleTabKeyDown(
                      e,
                      Object.keys(roleDetails) as RoleTab[],
                      activeRoleTab,
                      (next) => {
                        setActiveRoleTab(next);
                        trackEvent("role_tab_change", { role: next });
                      }
                    )
                  }
                  onClick={() => {
                    setActiveRoleTab(rk);
                    trackEvent("role_tab_change", { role: rk });
                  }}
                  className={`snap-start min-h-[44px] px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${focusRing} ${
                    active
                      ? "bg-brand text-white shadow-xs"
                      : "bg-white border border-line text-ink-soft hover:bg-surface-muted"
                  }`}
                >
                  {isAr ? roleDetails[rk].labelAr : roleDetails[rk].labelEn}
                </button>
              );
            })}
          </div>

          <div
            id={`role-panel-${activeRoleTab}`}
            role="tabpanel"
            aria-labelledby={`role-tab-${activeRoleTab}`}
            className="bg-white rounded-3xl border border-line shadow-xs p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-7 space-y-5">
              <div className="p-3.5 rounded-2xl bg-danger-soft/70 border border-rose-200/70 text-xs sm:text-sm text-ink-soft">
                <span className="font-bold text-danger">{isAr ? "التحدي الشائع: " : "Common challenge: "}</span>
                {isAr ? currentRole.problemAr : currentRole.problemEn}
              </div>

              <h3 className="text-lg sm:text-xl font-black text-brand">
                {isAr ? currentRole.headlineAr : currentRole.headlineEn}
              </h3>

              <ul className="space-y-3">
                {(isAr ? currentRole.pointsAr : currentRole.pointsEn).map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-sm text-ink-soft leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-1" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-1">
                <a
                  href="#request"
                  onClick={() => trackEvent("cta_click", { cta_location: `role_${activeRoleTab}` })}
                  className={`min-h-[44px] inline-flex items-center gap-2 text-sm font-bold text-brand hover:text-brand-hover underline underline-offset-4 ${focusRing}`}
                >
                  <span>{isAr ? "تواصل معنا لمناقشة احتياج فريقك" : "Discuss your team's workflow"}</span>
                  <ArrowIcon className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Visual Role Snapshot Card */}
            <div className="lg:col-span-5 rounded-2xl bg-canvas border border-line p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                <span className="text-xs font-bold text-brand">
                  {isAr ? currentRole.snapshotTitleAr : currentRole.snapshotTitleEn}
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-accent" aria-hidden="true" />
              </div>
              <div className="space-y-3">
                {(isAr ? currentRole.snapshotItemsAr : currentRole.snapshotItemsEn).map((item) => (
                  <div key={item.label} className="p-3.5 rounded-xl bg-white border border-line flex items-center justify-between gap-3">
                    <span className="text-xs sm:text-sm font-medium text-ink-soft">{item.label}</span>
                    <span className="text-sm font-black text-brand font-mono">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 8. FAQ Accordion (Accessible ARIA) */}
        <section id="faq" className="scroll-mt-20 pb-14 sm:pb-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-black text-ink">
              {isAr ? "الأسئلة الشائعة" : "Frequently Asked Questions"}
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              const panelId = `faq-panel-${idx}`;
              const btnId = `faq-btn-${idx}`;
              return (
                <div key={faq.qEn} className="bg-white rounded-2xl border border-line overflow-hidden">
                  <h3>
                    <button
                      id={btnId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => {
                        const next = isOpen ? -1 : idx;
                        setOpenFaq(next);
                        if (next !== -1) trackEvent("faq_toggle", { question_index: idx });
                      }}
                      className={`w-full min-h-[52px] px-5 py-4 flex items-center justify-between gap-4 text-start hover:bg-surface-muted transition-colors ${focusRing}`}
                    >
                      <span className="text-sm sm:text-base font-bold text-ink">
                        {isAr ? faq.qAr : faq.qEn}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-ink-muted shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>
                  {isOpen && (
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      className="px-5 pb-5 text-sm text-ink-soft leading-relaxed border-t border-line pt-3.5"
                    >
                      {isAr ? faq.aAr : faq.aEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 9. Activation Request Form (Zero-Friction, No Prices, 3-Step Clarity, Honeypot, Accessible) */}
        <section id="request" className="scroll-mt-20 pb-14 sm:pb-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-3xl border border-line shadow-sm p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Info & 3-Step Process */}
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-2.5">
                <h2 className="text-2xl sm:text-3xl font-black text-ink">
                  {isAr ? "تواصل معنا لطلب تفعيل منظمتك" : "Request Activation for Your Organization"}
                </h2>
                <p className="text-sm text-ink-soft leading-relaxed">
                  {isAr
                    ? "السعر يُحدد بعد التواصل وفهم احتياج منظمتك، وإرسال الطلب لا يلزمك بأي اتفاق."
                    : "Pricing is tailored after understanding your needs, and sending a request carries zero obligation."}
                </p>
              </div>

              {/* Standalone Response Time Promise */}
              <div className="p-4 rounded-2xl bg-success-soft border border-emerald-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent text-white flex items-center justify-center shrink-0" aria-hidden="true">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-success">
                    {isAr ? "نتواصل معك خلال يوم عمل واحد" : "Response within 1 business day"}
                  </div>
                  <div className="text-xs text-ink-soft">
                    {isAr ? "عبر فريق التفعيل المباشر في المملكة" : "Directly from our onboarding team"}
                  </div>
                </div>
              </div>

              {/* 3 Clear Post-Submission Steps */}
              <div className="space-y-3 pt-1">
                <div className="text-xs font-bold text-ink-muted">
                  {isAr ? "ماذا يحدث بعد إرسال الطلب؟" : "What happens next?"}
                </div>
                <ol className="space-y-2.5 text-sm text-ink-soft">
                  {[
                    isAr ? "استلام الطلب ومراجعة بيانات منظمتك." : "We receive and review your request.",
                    isAr ? "التواصل معك لفهم الاحتياج والاتفاق على السعر المناسب." : "Discovery call to align on scope and pricing.",
                    isAr ? "تجهيز المساحة السحابية وتدريب الفريق بعد الاتفاق." : "Provision your cloud workspace after agreement.",
                  ].map((step, i) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-brand/10 text-brand text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Factors Affecting Agreement (No Numbers) */}
              <p className="text-xs text-ink-muted leading-relaxed pt-2 border-t border-line">
                {isAr
                  ? "يُراعى عند الاتفاق: حجم المنظمة، عدد المستخدمين، احتياجات نقل البيانات، ومستوى التدريب والدعم المطلوب."
                  : "Agreement factors include organization size, user count, data migration needs, and training/support scope."}
              </p>
            </div>

            {/* Form Column */}
            <div className="lg:col-span-7">
              {submitted ? (
                <div role="status" className="p-6 sm:p-8 rounded-2xl bg-success-soft border border-emerald-200 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-success mx-auto" aria-hidden="true" />
                  <h3 className="text-lg font-black text-ink">
                    {isAr ? "تم استلام طلبك بنجاح" : "Your Request Has Been Received"}
                  </h3>
                  <p className="text-sm text-ink-soft max-w-md mx-auto leading-relaxed">
                    {isAr
                      ? "سيتواصل معك فريق يمنان خلال يوم عمل واحد لفهم احتياج منظمتك ومناقشة خطة التفعيل المناسبة."
                      : "Our team will reach out within one business day to discuss your organization's needs."}
                  </p>
                  <div className="pt-2">
                    <Link
                      href="/ngo/yumnan-demo"
                      className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand hover:bg-brand-hover text-white text-sm font-bold ${focusRing}`}
                    >
                      <span>{isAr ? "استعرض البوابة النموذجية الآن" : "Explore Demo Portal"}</span>
                      <ArrowIcon className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRequestSubmit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Honeypot anti-spam field */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="lead-website">Website</label>
                    <input
                      id="lead-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={requestForm.website}
                      onChange={(e) => setRequestForm((prev) => ({ ...prev, website: e.target.value }))}
                    />
                  </div>

                  {submitError && (
                    <div role="alert" className="sm:col-span-2 p-3.5 rounded-xl bg-danger-soft border border-rose-200 text-sm text-danger font-semibold">
                      {submitError}
                    </div>
                  )}

                  <div>
                    <label htmlFor="lead-org-type" className="block text-sm font-semibold text-ink mb-1.5">
                      {isAr ? "نوع المنظمة" : "Organization Type"}{" "}
                      <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <select
                      id="lead-org-type"
                      value={requestForm.orgType}
                      onChange={(e) => handleFieldChange("orgType", e.target.value)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-line-strong text-base sm:text-sm text-ink bg-white ${focusRing}`}
                    >
                      <option value="association">{isAr ? "جمعية أهلية" : "Non-Profit Association"}</option>
                      <option value="waqf">{isAr ? "وقف / كيان وقفي" : "Waqf / Endowment"}</option>
                      <option value="foundation">{isAr ? "مؤسسة أهلية مانحة" : "Private Foundation"}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lead-team-size" className="block text-sm font-semibold text-ink mb-1.5">
                      {isAr ? "حجم الفريق التقريبي" : "Estimated Team Size"}{" "}
                      <span className="text-xs font-normal text-ink-muted">({isAr ? "اختياري" : "Optional"})</span>
                    </label>
                    <select
                      id="lead-team-size"
                      value={requestForm.teamSize}
                      onChange={(e) => handleFieldChange("teamSize", e.target.value)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-line-strong text-base sm:text-sm text-ink bg-white ${focusRing}`}
                    >
                      <option value="">{isAr ? "اختر العدد التقريبي" : "Select range"}</option>
                      <option value="1-10">{isAr ? "1 – 10 مستخدمين" : "1 – 10 users"}</option>
                      <option value="11-30">{isAr ? "11 – 30 مستخدماً" : "11 – 30 users"}</option>
                      <option value="31-100">{isAr ? "31 – 100 مستخدم" : "31 – 100 users"}</option>
                      <option value="100+">{isAr ? "أكثر من 100 مستخدم" : "100+ users"}</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="lead-org-name" className="block text-sm font-semibold text-ink mb-1.5">
                      {isAr ? "اسم الجمعية أو الوقف" : "Organization Name"}{" "}
                      <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={orgNameRef}
                      id="lead-org-name"
                      type="text"
                      required
                      autoComplete="organization"
                      aria-invalid={Boolean(fieldErrors.orgName)}
                      aria-describedby={fieldErrors.orgName ? "err-org-name" : undefined}
                      value={requestForm.orgName}
                      onChange={(e) => handleFieldChange("orgName", e.target.value)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm text-ink bg-white ${
                        fieldErrors.orgName ? "border-danger" : "border-line-strong"
                      } ${focusRing}`}
                    />
                    {fieldErrors.orgName && (
                      <p id="err-org-name" role="alert" className="text-xs text-danger font-semibold mt-1">
                        {fieldErrors.orgName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="lead-contact-name" className="block text-sm font-semibold text-ink mb-1.5">
                      {isAr ? "اسم مسؤول التواصل" : "Contact Person"}{" "}
                      <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={contactNameRef}
                      id="lead-contact-name"
                      type="text"
                      required
                      autoComplete="name"
                      aria-invalid={Boolean(fieldErrors.contactName)}
                      aria-describedby={fieldErrors.contactName ? "err-contact-name" : undefined}
                      value={requestForm.contactName}
                      onChange={(e) => handleFieldChange("contactName", e.target.value)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm text-ink bg-white ${
                        fieldErrors.contactName ? "border-danger" : "border-line-strong"
                      } ${focusRing}`}
                    />
                    {fieldErrors.contactName && (
                      <p id="err-contact-name" role="alert" className="text-xs text-danger font-semibold mt-1">
                        {fieldErrors.contactName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="lead-license" className="block text-sm font-semibold text-ink mb-1.5">
                      {isAr ? "رقم الترخيص أو الصك" : "License / Deed Number"}{" "}
                      <span className="text-xs font-normal text-ink-muted">({isAr ? "اختياري" : "Optional"})</span>
                    </label>
                    <input
                      id="lead-license"
                      type="text"
                      dir="ltr"
                      aria-describedby="hint-license"
                      value={requestForm.licenseNumber}
                      onChange={(e) => handleFieldChange("licenseNumber", e.target.value)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-line-strong text-base sm:text-sm font-mono text-start text-ink bg-white ${focusRing}`}
                    />
                    <p id="hint-license" className="text-xs text-ink-muted mt-1">
                      {isAr ? "يساعدنا في التحضير السريع قبل التواصل." : "Helps us prepare before reaching out."}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="lead-phone" className="block text-sm font-semibold text-ink mb-1.5">
                      {isAr ? "رقم الجوال" : "Mobile Number"}{" "}
                      <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={phoneRef}
                      id="lead-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      pattern="05[0-9]{8}"
                      dir="ltr"
                      required
                      autoComplete="tel"
                      placeholder="05XXXXXXXX"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? "err-phone" : "hint-phone"}
                      value={requestForm.phone}
                      onChange={(e) =>
                        handleFieldChange(
                          "phone",
                          e.target.value
                            .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
                            .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
                            .replace(/\D/g, "")
                            .slice(0, 10)
                        )
                      }
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm font-mono text-start text-ink bg-white ${
                        fieldErrors.phone ? "border-danger" : "border-line-strong"
                      } ${focusRing}`}
                    />
                    {fieldErrors.phone ? (
                      <p id="err-phone" role="alert" className="text-xs text-danger font-semibold mt-1">
                        {fieldErrors.phone}
                      </p>
                    ) : (
                      <p id="hint-phone" className="text-xs text-ink-muted mt-1">
                        {isAr ? "مثال: 05XXXXXXXX" : "Format: 05XXXXXXXX"}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="lead-email" className="block text-sm font-semibold text-ink mb-1.5">
                      {isAr ? "البريد الإلكتروني الرسمي" : "Official Email"}{" "}
                      <span className="text-danger" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={emailRef}
                      id="lead-email"
                      type="email"
                      inputMode="email"
                      dir="ltr"
                      required
                      autoComplete="email"
                      placeholder="name@org.sa"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? "err-email" : undefined}
                      value={requestForm.email}
                      onChange={(e) => handleFieldChange("email", e.target.value)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-base sm:text-sm font-mono text-start text-ink bg-white ${
                        fieldErrors.email ? "border-danger" : "border-line-strong"
                      } ${focusRing}`}
                    />
                    {fieldErrors.email && (
                      <p id="err-email" role="alert" className="text-xs text-danger font-semibold mt-1">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2 space-y-3 pt-1">
                    <p className="text-xs text-ink-muted leading-relaxed">
                      {isAr ? (
                        <>
                          بإرسال الطلب فإنك توافق على استخدام بياناتك للتواصل بخصوص تفعيل المنصة وفق{" "}
                          <Link href="/privacy" className="font-bold text-brand underline hover:text-brand-hover">
                            سياسة الخصوصية
                          </Link>
                          .
                        </>
                      ) : (
                        <>
                          By submitting, you agree to our{" "}
                          <Link href="/privacy" className="font-bold text-brand underline hover:text-brand-hover">
                            Privacy Policy
                          </Link>
                          .
                        </>
                      )}
                    </p>

                    <button
                      type="submit"
                      disabled={submitting}
                      className={`w-full min-h-[48px] py-3 rounded-full bg-brand hover:bg-brand-hover text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 ${focusRing}`}
                    >
                      {submitting && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
                      <span>
                        {submitting
                          ? isAr
                            ? "جاري إرسال الطلب..."
                            : "Submitting..."
                          : isAr
                          ? "اطلب تفعيل جمعيتك أو وقفك"
                          : "Submit Activation Request"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Legal & Trust Footer (Extra bottom padding so WhatsApp button never overlaps links) */}
      <footer className="bg-white border-t border-line pt-10 pb-24 sm:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-5 space-y-3">
              <Link href="/" className={`inline-flex items-center rounded-lg ${focusRing}`}>
                <BrandLogo variant="wordmark" size="sm" />
              </Link>
              <p className="text-sm text-ink-soft leading-relaxed max-w-sm">
                {isAr
                  ? "نظام التشغيل السحابي المتكامل لإدارة الجمعيات الأهلية والأوقاف في المملكة العربية السعودية."
                  : "Unified cloud operating system for non-profit associations and Awqaf in Saudi Arabia."}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <div className="text-xs font-bold text-ink">{isAr ? "روابط سريعة" : "Quick Links"}</div>
              <ul className="space-y-2 text-sm text-ink-soft">
                <li>
                  <Link href="/login" className={`hover:text-brand transition-colors ${focusRing}`}>
                    {isAr ? "تسجيل الدخول" : "Sign In"}
                  </Link>
                </li>
                <li>
                  <Link href="/ngo/yumnan-demo" className={`hover:text-brand transition-colors ${focusRing}`}>
                    {isAr ? "البوابة النموذجية" : "Demo Portal"}
                  </Link>
                </li>
                <li>
                  <a href="#request" className={`hover:text-brand transition-colors ${focusRing}`}>
                    {isAr ? "تواصل معنا" : "Contact Us"}
                  </a>
                </li>
                <li>
                  <Link href="/privacy" className={`hover:text-brand transition-colors ${focusRing}`}>
                    {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className={`hover:text-brand transition-colors ${focusRing}`}>
                    {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <div className="text-xs font-bold text-ink">{isAr ? "التواصل الرسمي" : "Official Contact"}</div>
              <ul className="space-y-2 text-sm text-ink-soft">
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                  <a href="mailto:info@yumnan.com" dir="ltr" className={`font-mono hover:text-brand ${focusRing}`}>
                    info@yumnan.com
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                  <a
                    href="https://wa.me/966510018156"
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className={`font-mono hover:text-brand ${focusRing}`}
                  >
                    +966 51 001 8156
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                  <span>{isAr ? "المملكة العربية السعودية" : "Kingdom of Saudi Arabia"}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-5 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-medium text-ink-muted">
            <div>
              {isAr
                ? "إحدى مبادرات شركة فلك القوت (الرقم الموحد: 7055666817)"
                : "An initiative by Falak Al-Qoot Company (Unified No.: 7055666817)"}
            </div>
            <div>© 2026 Yumnan</div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Contact Button (Safe-Area Aware & Non-Obstructing) */}
      <a
        href={`https://wa.me/966510018156?text=${encodeURIComponent(
          isAr
            ? "السلام عليكم، أتواصل معكم عبر منصة يمنان للاستفسار عن تفعيل المنصة لجمعيتنا/وقفنا."
            : "Hello, I am reaching out from Yumnan Platform to inquire about activating the platform for our organization."
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("whatsapp_click", { location: "floating_button" })}
        aria-label={isAr ? "تواصل عبر واتساب" : "Contact via WhatsApp"}
        style={{ bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
        className={`fixed end-4 sm:end-5 z-40 min-w-[48px] min-h-[48px] inline-flex items-center justify-center gap-2.5 bg-[#128C7E] hover:bg-[#075E54] text-white rounded-full p-3.5 sm:px-5 sm:py-3 shadow-lg shadow-emerald-950/20 transition-colors ${focusRing}`}
      >
        <svg viewBox="0 0 32 32" fill="currentColor" className="w-5 h-5 shrink-0" aria-hidden="true">
          <path d="M16.002 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 29l6.77-1.77a12.74 12.74 0 0 0 6.13 1.57h.01c7.07 0 12.8-5.73 12.8-12.8s-5.73-12.8-12.81-12.8zm7.47 18.08c-.31.88-1.82 1.68-2.53 1.79-.65.1-1.47.14-2.37-.15-.55-.18-1.26-.41-2.16-.8-3.8-1.64-6.28-5.48-6.47-5.74-.19-.25-1.54-2.05-1.54-3.91 0-1.86.98-2.78 1.32-3.16.35-.38.76-.48 1.01-.48.25 0 .51.01.73.02.23.01.55-.09.86.66.31.76 1.07 2.62 1.16 2.81.1.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.57.66-.19.19-.39.4-.17.78.22.38.99 1.63 2.13 2.64 1.47 1.31 2.7 1.72 3.08 1.91.38.19.6.16.82-.1.22-.25.95-1.1 1.2-1.48.25-.38.5-.31.85-.19.35.13 2.21 1.04 2.59 1.23.38.19.63.28.72.44.1.16.1.92-.21 1.8z" />
        </svg>
        <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">
          {isAr ? "تواصل عبر واتساب" : "WhatsApp Us"}
        </span>
      </a>
    </div>
  );
}
