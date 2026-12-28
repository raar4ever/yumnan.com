"use client";

import React, { useCallback, useEffect, useState } from "react";
import { QrCodeImage } from "../ui/QrCodeImage";
import { OrgLogo } from "../ui/OrgLogo";
import { BarcodeSvg } from "../ui/BarcodeSvg";
import { CitySelect } from "../ui/CitySelect";
import { PhoneInput } from "../ui/PhoneInput";
import { LocationPinPicker } from "../ui/LocationPinPicker";
import { SignaturePad } from "../ui/SignaturePad";
import { DocumentUploadBox } from "../ui/DocumentUploadBox";
import {
  type DependentRow,
  getExpectedDependentsCount,
  getNationalIdMeta,
  normalizeDigits,
  syncDependentRows,
  validateDependentsMatch,
  validateDependentsMatchAll,
  validateNationalIdByNationality,
} from "../../lib/beneficiaryValidation";
import { COUNTRIES_AR } from "../../lib/countries";
import {
  formatRiyadhDateTime,
  formatRiyadhGregorian,
  formatRiyadhHijri,
} from "../../lib/formatDate";
import {
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Home,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  Printer,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
} from "lucide-react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://api.yumnan.com/api/v1";

interface NgoInfo {
  id: number;
  slug: string;
  ngo_name: string;
  license_number: string;
  portal_bio: string | null;
  portal_logo_url: string | null;
  national_address: string | null;
  location_map_url?: string | null;
  working_hours: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  contact_whatsapp: string | null;
  beneficiary_registration_open: boolean;
  portal_url: string;
  is_test_mode?: boolean;
}

const STATUS_META: Record<string, { label: string; tone: string }> = {
  pending_verification: { label: "قيد التحقق", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  active: { label: "مفعّل", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  rejected: { label: "مرفوض", tone: "bg-rose-50 text-rose-800 border-rose-200" },
  missing_documents: { label: "ناقص مستندات", tone: "bg-amber-50 text-amber-900 border-amber-300" },
  suspended: { label: "موقوف", tone: "bg-zinc-100 text-zinc-700 border-zinc-300" },
};

const AID_TYPE_LABELS: Record<string, string> = {
  financial_cash: "مساعدة مالية",
  rent_relief: "دعم إيجار وسكن",
  medical_support: "دعم علاجي",
  educational: "دعم تعليمي",
  food_basket: "سلة غذائية",
  emergency: "مساعدة طارئة",
};

const AID_STATUS_LABELS: Record<string, string> = {
  committee_review: "قيد دراسة اللجنة",
  under_study: "قيد البحث الاجتماعي",
  approved: "معتمد",
  rejected: "مرفوض",
  disbursed: "تم الصرف",
};

function fmtDate(val?: string | null): string {
  return val ? formatRiyadhGregorian(val, "short") : "—";
}

function fmtDateTime(val?: string | null): string {
  return formatRiyadhDateTime(val, "ar-SA");
}

export function BeneficiaryPortalApp({ slug }: { slug: string }) {
  const tokenKey = `yumnan_ben_token_${slug}`;
  const [ngo, setNgo] = useState<NgoInfo | null>(null);
  const [loadingNgo, setLoadingNgo] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [token, setToken] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);

  // Public entry tab
  const [entryMode, setEntryMode] = useState<"register" | "login" | "track" | "aid">("login");
  const [dashTab, setDashTab] = useState<"home" | "aid" | "card" | "entitlements" | "account">("home");

  // Shared OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpDeliveryInfo, setOtpDeliveryInfo] = useState<{
    status: string;
    recipient?: string;
    error?: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Forms
  const draftKey = `yumnan_ben_reg_draft_${slug}`;
  const [loginForm, setLoginForm] = useState({ national_id: "", email: "" });
  const [trackResult, setTrackResult] = useState<any | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [pinConfirmed, setPinConfirmed] = useState(false);
  const [applicantNameTouched, setApplicantNameTouched] = useState(false);
  const [touchedDepIndices, setTouchedDepIndices] = useState<Record<number, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string[]>([]);

  const EMPTY_REG_FORM = {
    full_name: "",
    national_id: "",
    email: "",
    birth_date: "",
    nationality: "المملكة العربية السعودية",
    is_social_security_registered: "" as "" | "yes" | "no",
    phone: "",
    secondary_phone: "",
    city: "",
    district: "",
    street: "",
    building_number: "",
    nearby_landmark: "",
    location_lat: null as number | null,
    location_lng: null as number | null,
    housing_type: "",
    housing_other_details: "",
    marital_status: "",
    sons_count: 0,
    daughters_count: 0,
    monthly_income: "",
    monthly_rent_amount: "",
    monthly_expenses: "",
    social_status_category: "impoverished",
    requested_aid_type: "",
    requested_aid_other_details: "",
    iban: "",
    bank_name: "",
    declaration_accepted: false,
    applicant_name: "",
    applicant_signature: "",
  };

  const [regForm, setRegForm] = useState(EMPTY_REG_FORM);
  const [regDocs, setRegDocs] = useState<{
    national_id: File[];
    lease_contract: File[];
    medical_report: File[];
    other: File[];
  }>({
    national_id: [],
    lease_contract: [],
    medical_report: [],
    other: [],
  });
  const [regDependents, setRegDependents] = useState<DependentRow[]>([]);
  const [regDepDocs, setRegDepDocs] = useState<Record<number, File | null>>({});

  // Restore saved draft from localStorage once on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.regForm) {
          setRegForm((prev) => ({ ...prev, ...parsed.regForm, applicant_signature: "" }));
          if (Array.isArray(parsed.regDependents)) setRegDependents(parsed.regDependents);
          setDraftRestored(true);
        }
      }
    } catch {
      // ignore corrupted draft
    }
  }, [draftKey]);

  // Auto-save draft whenever form or dependents change
  useEffect(() => {
    if (typeof window === "undefined" || entryMode !== "register") return;
    const hasAnyValue = Boolean(regForm.full_name || regForm.national_id || regForm.email || regForm.phone);
    if (!hasAnyValue) return;
    try {
      const { applicant_signature: _sig, ...safeForm } = regForm;
      localStorage.setItem(draftKey, JSON.stringify({ regForm: safeForm, regDependents }));
    } catch {
      // ignore quota
    }
  }, [regForm, regDependents, draftKey, entryMode]);

  // Auto-sync family member rows whenever marital_status, sons_count, or daughters_count changes
  // (including removing spouse row when marital_status is reset back to empty "اختر…")
  useEffect(() => {
    setRegDependents((prev) =>
      syncDependentRows(prev, regForm.marital_status, regForm.sons_count, regForm.daughters_count)
    );
  }, [regForm.marital_status, regForm.sons_count, regForm.daughters_count]);

  const idMeta = getNationalIdMeta(regForm.nationality);
  const liveIdCheck = regForm.national_id
    ? validateNationalIdByNationality(regForm.national_id, regForm.nationality)
    : { valid: true, normalized: "", error: null };

  const expectedDependents = getExpectedDependentsCount(
    regForm.marital_status,
    regForm.sons_count,
    regForm.daughters_count
  );

  const computedFamilyTotal = Math.max(
    1,
    1 + expectedDependents,
    regDependents.length + 1
  );

  // 6-section progress calculation (updates live as each section is completed)
  const regSectionsProgress = [
    Boolean(
      regForm.full_name.trim() &&
        liveIdCheck.valid &&
        regForm.national_id &&
        regForm.birth_date &&
        regForm.email.trim() &&
        regForm.phone.length === 10 &&
        regForm.is_social_security_registered
    ),
    Boolean(
      regForm.marital_status &&
        validateDependentsMatchAll(regDependents, regForm.marital_status, regForm.sons_count, regForm.daughters_count).length === 0
    ),
    Boolean(regForm.city && regForm.district.trim() && regForm.street.trim()),
    Boolean(regForm.housing_type && regForm.monthly_income !== "" && regForm.requested_aid_type),
    Boolean(regDocs.national_id.length > 0 && (regForm.housing_type !== "rented" || regDocs.lease_contract.length > 0)),
    Boolean(regForm.declaration_accepted && (regForm.applicant_name.trim() || regForm.full_name.trim()) && regForm.applicant_signature),
  ];
  const completedSectionsCount = regSectionsProgress.filter(Boolean).length;

  const todayGregorian = formatRiyadhGregorian(new Date(), "long");
  const todayHijri = formatRiyadhHijri(new Date(), "long");

  // Dashboard inner forms
  const [aidForm, setAidForm] = useState({
    aid_type: "financial_cash",
    requested_amount: "",
    notes: "",
  });
  const [docLabel, setDocLabel] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [profileReq, setProfileReq] = useState({
    phone: "",
    city: "",
    housing_type: "",
    monthly_income: "",
    iban: "",
    reason: "",
  });

  const apiCall = useCallback(
    async (path: string, options: RequestInit = {}, authToken?: string | null) => {
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (!(options.body instanceof FormData)) {
        headers["Content-Type"] = "application/json";
      }
      const activeTok = authToken !== undefined ? authToken : token;
      if (activeTok) {
        headers["X-Beneficiary-Token"] = activeTok;
      }
      const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "تعذّر إتمام الطلب.");
      }
      return json;
    },
    [token]
  );

  // Load NGO public info
  useEffect(() => {
    let active = true;
    setLoadingNgo(true);
    fetch(`${API_BASE}/public/ngo/${encodeURIComponent(slug)}/beneficiary`, {
      headers: { Accept: "application/json" },
    })
      .then(async (r) => {
        if (!r.ok) {
          if (active) setNotFound(true);
          return;
        }
        const json = await r.json();
        if (active && json?.data) setNgo(json.data);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoadingNgo(false);
      });

    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(tokenKey);
      if (saved) setToken(saved);
    }
    return () => {
      active = false;
    };
  }, [slug, tokenKey]);

  const loadDashboard = useCallback(
    async (tok?: string | null) => {
      const activeTok = tok ?? token;
      if (!activeTok) return;
      setLoadingDash(true);
      try {
        const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/me`, {}, activeTok);
        if (res?.data) setDashboard(res.data);
      } catch {
        if (typeof window !== "undefined") localStorage.removeItem(tokenKey);
        setToken(null);
        setDashboard(null);
      } finally {
        setLoadingDash(false);
      }
    },
    [apiCall, slug, token, tokenKey]
  );

  useEffect(() => {
    if (token) {
      void loadDashboard(token);
    }
  }, [token, loadDashboard]);

  const resetMessages = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setInterval(() => {
      setOtpCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [otpCooldown]);

  const handleRequestOtp = async (purpose: "register" | "login" | "track", email: string, nationalId?: string, phone?: string) => {
    resetMessages();
    if (!email.trim()) {
      setErrorMsg("يرجى إدخال البريد الإلكتروني أولاً.");
      return;
    }
    if (otpCooldown > 0) {
      setErrorMsg(`يرجى الانتظار ${otpCooldown} ثانية قبل إعادة إرسال الرمز.`);
      return;
    }
    setBusy(true);
    try {
      const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/otp/request`, {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          phone: phone?.trim() || null,
          national_id: nationalId?.trim() || null,
          purpose,
        }),
      });
      setOtpSent(true);
      setOtpCooldown(Number(res?.cooldown_seconds) || 60);
      setOtpDeliveryInfo({
        status: res?.delivery_status || "sent",
        recipient: res?.recipient_email_masked,
        error: res?.delivery_error || null,
      });
      setSuccessMsg(res?.message || "تم إرسال رمز التحقق إلى بريدك الإلكتروني (صالح لمدة 10 دقائق).");
    } catch (e: unknown) {
      setOtpDeliveryInfo({
        status: "failed",
        error: e instanceof Error ? e.message : "تعذّر إرسال رمز التحقق عبر البريد الإلكتروني.",
      });
      setErrorMsg(e instanceof Error ? e.message : "تعذّر إرسال رمز التحقق عبر البريد الإلكتروني.");
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const errs: Record<string, string> = {};
    const summary: string[] = [];
    const addErr = (key: string, msg: string) => {
      errs[key] = msg;
      summary.push(msg);
    };

    if (!regForm.full_name.trim()) addErr("full_name", "يرجى إدخال الاسم الكامل.");
    const idCheck = validateNationalIdByNationality(regForm.national_id, regForm.nationality);
    if (!idCheck.valid && idCheck.error) addErr("national_id", idCheck.error);
    if (!regForm.birth_date) addErr("birth_date", "يرجى إدخال تاريخ الميلاد.");
    if (!regForm.email.trim()) addErr("email", "يرجى إدخال البريد الإلكتروني.");
    if (otpCode.trim().length !== 6) addErr("otp_code", "يرجى إرسال رمز التحقق للبريد الإلكتروني وإدخال الرمز المكوّن من 6 أرقام.");
    if (!regForm.is_social_security_registered) addErr("is_social_security_registered", "يرجى تحديد حالة التسجيل في الضمان الاجتماعي.");
    if (!/^05\d{8}$/.test(regForm.phone)) addErr("phone", "رقم الجوال الأساسي يجب أن يبدأ بـ 05 ويتكون من 10 أرقام.");
    if (!regForm.marital_status) addErr("marital_status", "يرجى اختيار الحالة الاجتماعية.");
    const depErrs = validateDependentsMatchAll(regDependents, regForm.marital_status, regForm.sons_count, regForm.daughters_count);
    if (depErrs.length > 0) {
      errs.dependents = depErrs[0];
      depErrs.forEach((m) => summary.push(m));
    }
    if (!regForm.city) addErr("city", "يرجى اختيار المدينة.");
    if (!regForm.district.trim()) addErr("district", "يرجى إدخال الحي.");
    if (!regForm.street.trim()) addErr("street", "يرجى إدخال الشارع.");
    if (!regForm.housing_type) addErr("housing_type", "يرجى اختيار نوع السكن.");
    if (regForm.monthly_income === "") addErr("monthly_income", "يرجى إدخال الدخل الشهري (أو 0 إن لم يوجد).");
    if (!regForm.requested_aid_type) addErr("requested_aid_type", "يرجى اختيار نوع المساعدة المطلوبة.");
    if (regDocs.national_id.length === 0) addErr("doc_national_id", "يرجى إرفاق صورة الهوية الوطنية أو الإقامة (مستند إلزامي).");
    if (!regForm.declaration_accepted) addErr("declaration_accepted", "يرجى الموافقة على الإقرار الإلزامي بصحة البيانات.");
    if (!regForm.applicant_signature) addErr("applicant_signature", "يرجى التوقيع الإلكتروني قبل إرسال الطلب.");

    setFieldErrors(errs);
    setErrorSummary(summary);
    if (summary.length > 0) {
      setErrorMsg("يرجى استكمال الحقول المطلوبة الموضحة أدناه قبل إرسال الطلب.");
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("full_name", regForm.full_name.trim());
      fd.append("national_id", idCheck.normalized);
      fd.append("email", regForm.email.trim());
      if (regForm.birth_date) fd.append("birth_date", regForm.birth_date);
      if (regForm.nationality) fd.append("nationality", regForm.nationality);
      fd.append("is_social_security_registered", regForm.is_social_security_registered === "yes" ? "1" : "0");
      fd.append("phone", regForm.phone);
      if (regForm.secondary_phone.trim()) fd.append("secondary_phone", regForm.secondary_phone.trim());
      if (regForm.city) fd.append("city", regForm.city);
      if (regForm.district.trim()) fd.append("district", regForm.district.trim());
      if (regForm.street.trim()) fd.append("street", regForm.street.trim());
      if (regForm.building_number.trim()) fd.append("building_number", regForm.building_number.trim());
      if (regForm.nearby_landmark.trim()) fd.append("nearby_landmark", regForm.nearby_landmark.trim());
      if (regForm.location_lat !== null && regForm.location_lng !== null) {
        fd.append("location_lat", String(regForm.location_lat));
        fd.append("location_lng", String(regForm.location_lng));
      }
      fd.append("housing_type", regForm.housing_type);
      if (regForm.housing_type === "other" && regForm.housing_other_details.trim()) {
        fd.append("housing_other_details", regForm.housing_other_details.trim());
      }
      fd.append("marital_status", regForm.marital_status);
      fd.append("sons_count", String(Number(regForm.sons_count) || 0));
      fd.append("daughters_count", String(Number(regForm.daughters_count) || 0));
      fd.append("family_members_count", String(computedFamilyTotal));
      fd.append("monthly_income", String(Number(regForm.monthly_income) || 0));
      fd.append("monthly_rent_amount", String(Number(regForm.monthly_rent_amount) || 0));
      fd.append("monthly_expenses", String(Number(regForm.monthly_expenses) || Number(regForm.monthly_rent_amount) || 0));
      fd.append("social_status_category", regForm.social_status_category);
      fd.append("requested_aid_type", regForm.requested_aid_type);
      if (regForm.requested_aid_type === "other" && regForm.requested_aid_other_details.trim()) {
        fd.append("requested_aid_other_details", regForm.requested_aid_other_details.trim());
      }
      if (regForm.iban.trim()) fd.append("iban", regForm.iban.trim());
      if (regForm.bank_name.trim()) fd.append("bank_name", regForm.bank_name.trim());
      fd.append("declaration_accepted", "1");
      fd.append("applicant_name", regForm.applicant_name.trim() || regForm.full_name.trim());
      fd.append("applicant_signature", regForm.applicant_signature);
      fd.append("otp_code", otpCode.trim());
      fd.append("enforce_dependents_match", "1");
      const validDeps = regDependents.filter((d) => d.full_name.trim() !== "");
      if (validDeps.length > 0) {
        fd.append("dependents", JSON.stringify(validDeps));
      }
      regDependents.forEach((d, idx) => {
        if (d.full_name.trim() !== "" && regDepDocs[idx]) {
          fd.append(`dependent_id_docs[${idx}]`, regDepDocs[idx] as File);
        }
      });
      regDocs.national_id.forEach((f) => fd.append("doc_national_id[]", f));
      regDocs.lease_contract.forEach((f) => fd.append("doc_lease_contract[]", f));
      regDocs.medical_report.forEach((f) => fd.append("doc_medical_report[]", f));
      regDocs.other.forEach((f) => fd.append("doc_other[]", f));

      const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/register`, {
        method: "POST",
        body: fd,
      });
      if (res?.data?.token) {
        localStorage.removeItem(draftKey);
        localStorage.setItem(tokenKey, res.data.token);
        setToken(res.data.token);
        setSuccessMsg(res.message);
      }
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "تعذّر إتمام التسجيل.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/login`, {
        method: "POST",
        body: JSON.stringify({ ...loginForm, otp_code: otpCode.trim() }),
      });
      if (res?.data?.token) {
        localStorage.setItem(tokenKey, res.data.token);
        setToken(res.data.token);
        if (entryMode === "aid") setDashTab("aid");
      }
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "تعذّر تسجيل الدخول.");
    } finally {
      setBusy(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/track`, {
        method: "POST",
        body: JSON.stringify({ ...loginForm, otp_code: otpCode.trim() }),
      });
      if (res?.data) {
        setTrackResult(res.data);
      }
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "تعذّر جلب حالة الملف.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/logout`, { method: "POST" });
    } catch {
      // ignore
    }
    localStorage.removeItem(tokenKey);
    setToken(null);
    setDashboard(null);
    setOtpSent(false);
    setOtpCode("");
    setOtpDeliveryInfo(null);
  };

  const handleSubmitAid = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/aid-requests`, {
        method: "POST",
        body: JSON.stringify({
          aid_type: aidForm.aid_type,
          requested_amount: Number(aidForm.requested_amount),
          notes: aidForm.notes,
        }),
      });
      setSuccessMsg(res.message);
      setAidForm({ aid_type: "financial_cash", requested_amount: "", notes: "" });
      await loadDashboard();
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "تعذّر إرسال طلب المساعدة.");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile || !docLabel.trim()) return;
    resetMessages();
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("document_label", docLabel.trim());
      fd.append("file", docFile);
      const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/documents`, {
        method: "POST",
        body: fd,
      });
      setSuccessMsg(res.message);
      setDocLabel("");
      setDocFile(null);
      await loadDashboard();
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "تعذّر رفع المستند.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitProfileReq = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const changes: Record<string, string | number> = {};
    if (profileReq.phone.trim()) changes.phone = profileReq.phone.trim();
    if (profileReq.city.trim()) changes.city = profileReq.city.trim();
    if (profileReq.housing_type.trim()) changes.housing_type = profileReq.housing_type.trim();
    if (profileReq.monthly_income.trim()) changes.monthly_income = Number(profileReq.monthly_income);
    if (profileReq.iban.trim()) changes.iban = profileReq.iban.trim();
    if (Object.keys(changes).length === 0) {
      setErrorMsg("يرجى تعبئة حقل واحد على الأقل لطلب التعديل.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/profile-requests`, {
        method: "POST",
        body: JSON.stringify({ changes, reason: profileReq.reason }),
      });
      setSuccessMsg(res.message);
      setProfileReq({ phone: "", city: "", housing_type: "", monthly_income: "", iban: "", reason: "" });
      await loadDashboard();
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "تعذّر إرسال طلب التعديل.");
    } finally {
      setBusy(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await apiCall(`/public/ngo/${encodeURIComponent(slug)}/beneficiary/notifications/read`, { method: "POST" });
      await loadDashboard();
    } catch {
      // ignore
    }
  };

  if (loadingNgo) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <p className="text-sm text-ink-muted">جاري تحميل بوابة المستفيدين...</p>
      </div>
    );
  }

  if (notFound || !ngo) {
    return (
      <div dir="rtl" className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface rounded-card border border-line p-8 text-center space-y-3">
          <Building2 className="w-8 h-8 text-ink-muted mx-auto" />
          <h1 className="text-lg font-semibold text-ink">الصفحة غير موجودة</h1>
          <p className="text-sm text-ink-muted">تحقق من الرابط أو تواصل مع الجمعية</p>
          <div className="pt-2">
            <a
              href="/"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-control bg-brand text-brand-fg text-xs font-semibold hover:opacity-95"
            >
              العودة للرئيسية
            </a>
          </div>
        </div>
      </div>
    );
  }

  const profile = dashboard?.profile;
  const stMeta = profile ? STATUS_META[profile.status] || STATUS_META.pending_verification : null;

  return (
    <div dir="rtl" className="min-h-screen bg-canvas text-ink pb-24">
      {/* NGO Branded Top Header */}
      <header className="bg-surface border-b border-line print:hidden">
        <div className="max-w-3xl mx-auto px-4 py-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <OrgLogo
                logoUrl={ngo.portal_logo_url}
                name={ngo.ngo_name}
                size="md"
                className="w-12 h-12 rounded-control"
              />
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-semibold text-ink truncate">{ngo.ngo_name}</h1>
                <p className="text-xs text-ink-muted font-mono">
                  ترخيص رقم: <bdi dir="ltr">{ngo.license_number}</bdi>
                </p>
              </div>
            </div>
            {profile && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control border border-line bg-surface-muted hover:bg-line/50 text-xs font-medium text-ink-soft shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            )}
          </div>

          <p className="text-xs text-ink-soft leading-relaxed">
            {ngo.portal_bio || `البوابة الرقمية الرسمية لخدمة مستفيدي ${ngo.ngo_name}`}
          </p>

          {(ngo.national_address || ngo.location_map_url || ngo.working_hours || ngo.contact_phone || ngo.contact_email || ngo.contact_whatsapp) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted pt-2 border-t border-line/70">
            {ngo.national_address && (
              <span className="inline-flex items-center gap-1 text-ink-soft">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-brand" />
                <span>{ngo.national_address}</span>
              </span>
            )}
            {(ngo.location_map_url || ngo.national_address) && (
              <a
                href={
                  ngo.location_map_url ||
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ngo.national_address || ngo.ngo_name)}`
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-brand font-medium hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>الموقع على الخريطة</span>
              </a>
            )}
            {ngo.working_hours && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{ngo.working_hours}</span>
              </span>
            )}
            {ngo.contact_phone && (
              <a href={`tel:${ngo.contact_phone}`} className="inline-flex items-center gap-1 hover:text-brand">
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <bdi dir="ltr">{ngo.contact_phone}</bdi>
              </a>
            )}
            {ngo.contact_email && (
              <a href={`mailto:${ngo.contact_email}`} className="inline-flex items-center gap-1 hover:text-brand">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <bdi dir="ltr">{ngo.contact_email}</bdi>
              </a>
            )}
            {ngo.contact_whatsapp && (
              <a
                href={`https://wa.me/${ngo.contact_whatsapp.replace(/\D+/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-success font-medium hover:underline"
              >
                <span>واتساب التواصل</span>
              </a>
            )}
          </div>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        {errorMsg && (
          <div className="p-3.5 rounded-control bg-danger-soft border border-danger/25 text-danger text-xs font-medium flex items-start gap-2 print:hidden">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-control bg-success-soft border border-success/25 text-success text-xs font-medium flex items-start gap-2 print:hidden">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* PUBLIC ENTRY (NOT LOGGED IN) */}
        {!profile ? (
          <div className="space-y-4">
            {/* 4 Primary Action Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: "register", label: "تسجيل مستفيد جديد", icon: UserPlus },
                { id: "login", label: "دخول المستفيد", icon: User },
                { id: "track", label: "متابعة حالة ملفي", icon: ShieldCheck },
                { id: "aid", label: "طلب مساعدة", icon: Send },
              ].map((btn) => {
                const Icon = btn.icon;
                const active = entryMode === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => {
                      setEntryMode(btn.id as any);
                      setOtpSent(false);
                      setOtpCode("");
                      setOtpDeliveryInfo(null);
                      setTrackResult(null);
                      resetMessages();
                    }}
                    className={`p-3 rounded-card border text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition-colors ${
                      active
                        ? "bg-brand text-brand-fg border-brand"
                        : "bg-surface text-ink-soft border-line hover:bg-surface-muted"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>

            {/* REGISTER FORM */}
            {entryMode === "register" && (
              <div className="bg-surface rounded-card border border-line p-5 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-ink">تسجيل مستفيد جديد</h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    يصل طلبك مباشرة إلى {ngo.ngo_name} بحالة «قيد التحقق»
                  </p>
                </div>

                {!ngo.beneficiary_registration_open ? (
                  <div className="p-4 rounded-control bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                    التسجيل للمستفيدين الجدد مغلق حالياً من قِبل الجهة.
                  </div>
                ) : (
                  <form noValidate onSubmit={handleRegister} className="space-y-5 text-xs">
                    {/* Draft Auto-Save Notice & Progress Bar */}
                    <div className="p-3.5 rounded-control bg-surface-muted/80 border border-line space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          تقدم تعبئة الطلب: {completedSectionsCount} من 6 أقسام
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-ink-muted">
                            {draftRestored ? "تم استعادة مسودتك تلقائياً" : "يُحفظ التقدم تلقائياً كمسودة"}
                          </span>
                          {(regForm.full_name || regForm.national_id || regForm.email) && (
                            <button
                              type="button"
                              onClick={() => {
                                localStorage.removeItem(draftKey);
                                setRegForm(EMPTY_REG_FORM);
                                setRegDependents([]);
                                setRegDocs({ national_id: [], lease_contract: [], medical_report: [], other: [] });
                                setOtpSent(false);
                                setOtpCode("");
                                setOtpDeliveryInfo(null);
                                setErrorMsg(null);
                                setSuccessMsg(null);
                                setFieldErrors({});
                                setErrorSummary([]);
                                setTouchedDepIndices({});
                                setApplicantNameTouched(false);
                                setPinConfirmed(false);
                                setDraftRestored(false);
                              }}
                              className="text-[11px] font-semibold text-danger hover:underline cursor-pointer"
                            >
                              مسح المسودة
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-line overflow-hidden">
                        <div
                          className="h-full bg-brand rounded-full transition-all duration-300"
                          style={{ width: `${Math.round((completedSectionsCount / 6) * 100)}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px]">
                        {[
                          "1. الشخصية",
                          "2. الأسرة",
                          "3. العنوان",
                          "4. الدخل",
                          "5. المستندات",
                          "6. التوقيع",
                        ].map((stepLabel, i) => (
                          <div
                            key={stepLabel}
                            className={`px-2 py-1 rounded text-center font-semibold border ${
                              regSectionsProgress[i]
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-surface border-line text-ink-muted"
                            }`}
                          >
                            {stepLabel}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Error Summary Banner on Submit Attempt */}
                    {errorSummary.length > 0 && (
                      <div className="p-3.5 rounded-control bg-rose-50 border border-rose-200 text-rose-900 space-y-1.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>يرجى تصحيح الأخطاء التالية ({errorSummary.length}):</span>
                        </p>
                        <ul className="list-disc ps-5 space-y-0.5 text-[11px]">
                          {errorSummary.map((msg, i) => (
                            <li key={i}>{msg}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Automatic Application Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-control bg-surface-muted border border-line">
                      <div>
                        <span className="text-[11px] text-ink-muted block">رقم الطلب</span>
                        <span className="font-mono font-semibold text-brand">يُصدر تلقائياً عند الإرسال</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-muted block">تاريخ التقديم (هجري)</span>
                        <span className="font-semibold text-ink">{todayHijri}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-muted block">تاريخ التقديم (ميلادي)</span>
                        <span className="font-semibold text-ink">{todayGregorian}</span>
                      </div>
                    </div>

                    {/* SECTION 1: Personal Info & Early Email OTP Verification */}
                    <div className="p-4 rounded-control border border-line bg-surface space-y-3.5">
                      <h3 className="text-sm font-bold text-ink pb-2 border-b border-line">
                        1. البيانات الشخصية والتحقق من البريد الإلكتروني
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">الاسم الكامل *</label>
                          <input
                            required
                            value={regForm.full_name}
                            onChange={(e) => {
                              const nextName = e.target.value;
                              setRegForm((prev) => ({
                                ...prev,
                                full_name: nextName,
                                applicant_name: applicantNameTouched ? prev.applicant_name : nextName,
                              }));
                            }}
                            className={`w-full px-3 py-2 rounded-control border bg-surface ${fieldErrors.full_name ? "border-danger" : "border-line"}`}
                          />
                          {fieldErrors.full_name && <p className="text-[11px] text-danger mt-1">{fieldErrors.full_name}</p>}
                        </div>

                        <div>
                          <label className="block font-medium text-ink-soft mb-1">الجنسية *</label>
                          <select
                            required
                            value={regForm.nationality}
                            onChange={(e) => setRegForm({ ...regForm, nationality: e.target.value })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                          >
                            {COUNTRIES_AR.map((country) => (
                              <option key={country} value={country}>
                                {country}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-medium text-ink-soft mb-1">
                            {idMeta.label} * <span className="text-[11px] text-ink-muted font-normal">({idMeta.hint})</span>
                          </label>
                          <input
                            required
                            dir="ltr"
                            inputMode="numeric"
                            maxLength={10}
                            value={regForm.national_id}
                            onChange={(e) => {
                              const cleaned = normalizeDigits(e.target.value).slice(0, 10);
                              setRegForm({ ...regForm, national_id: cleaned });
                            }}
                            className={`w-full px-3 py-2 rounded-control border bg-surface font-mono text-end ${
                              (regForm.national_id && !liveIdCheck.valid) || fieldErrors.national_id
                                ? "border-danger"
                                : "border-line"
                            }`}
                          />
                          {(regForm.national_id && liveIdCheck.error) ? (
                            <p className="text-[11px] text-danger mt-1 font-medium">{liveIdCheck.error}</p>
                          ) : fieldErrors.national_id ? (
                            <p className="text-[11px] text-danger mt-1 font-medium">{fieldErrors.national_id}</p>
                          ) : null}
                        </div>

                        <div>
                          <label className="block font-medium text-ink-soft mb-1">تاريخ الميلاد *</label>
                          <input
                            type="date"
                            required
                            value={regForm.birth_date}
                            onChange={(e) => setRegForm({ ...regForm, birth_date: e.target.value })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface font-mono ${fieldErrors.birth_date ? "border-danger" : "border-line"}`}
                          />
                          {fieldErrors.birth_date && <p className="text-[11px] text-danger mt-1">{fieldErrors.birth_date}</p>}
                        </div>
                      </div>

                      {/* Early Email + Immediate OTP Verification */}
                      <div className="p-3 rounded-control bg-surface-muted/70 border border-line space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                          <div className="sm:col-span-7">
                            <label className="block font-medium text-ink-soft mb-1">
                              البريد الإلكتروني (لإرسال رمز التحقق والإشعارات) *
                            </label>
                            <input
                              type="email"
                              required
                              dir="ltr"
                              value={regForm.email}
                              onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                              className={`w-full px-3 py-2 rounded-control border bg-surface font-mono text-end ${fieldErrors.email ? "border-danger" : "border-line"}`}
                            />
                            {fieldErrors.email && <p className="text-[11px] text-danger mt-1">{fieldErrors.email}</p>}
                          </div>
                          <div className="sm:col-span-5">
                            <button
                              type="button"
                              disabled={busy || otpCooldown > 0 || !regForm.email.trim()}
                              onClick={() => handleRequestOtp("register", regForm.email, regForm.national_id, regForm.phone)}
                              className="w-full px-3 py-2 rounded-control border border-brand bg-brand/5 text-brand font-semibold hover:bg-brand/10 disabled:opacity-50 cursor-pointer"
                            >
                              {otpCooldown > 0
                                ? `إعادة الإرسال بعد ${otpCooldown} ث`
                                : otpSent
                                ? "إعادة إرسال رمز التحقق"
                                : "إرسال رمز التحقق الآن"}
                            </button>
                          </div>
                        </div>

                        {otpDeliveryInfo && (
                          <div
                            className={`px-3 py-2 rounded-control border text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                              otpDeliveryInfo.status === "sent"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                : "bg-rose-50 border-rose-200 text-rose-900"
                            }`}
                          >
                            <span>
                              حالة البريد:{" "}
                              <strong>
                                {otpDeliveryInfo.status === "sent" ? "تم الإرسال (صالح 10 دقائق)" : "فشل الإرسال"}
                              </strong>
                              {otpDeliveryInfo.recipient ? ` (${otpDeliveryInfo.recipient})` : ""}
                            </span>
                            {otpDeliveryInfo.error && <span>{otpDeliveryInfo.error}</span>}
                          </div>
                        )}

                        {(otpSent || fieldErrors.otp_code) && (
                          <div>
                            <label className="block font-medium text-ink-soft mb-1">رمز التحقق المرسل للبريد (6 أرقام) *</label>
                            <input
                              required
                              dir="ltr"
                              inputMode="numeric"
                              maxLength={6}
                              value={otpCode}
                              onChange={(e) => setOtpCode(normalizeDigits(e.target.value).slice(0, 6))}
                              className={`w-full sm:w-56 px-3 py-2 rounded-control border bg-surface font-mono text-center tracking-widest ${fieldErrors.otp_code ? "border-danger" : "border-line"}`}
                            />
                            {fieldErrors.otp_code && <p className="text-[11px] text-danger mt-1">{fieldErrors.otp_code}</p>}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">مسجل في الضمان الاجتماعي؟ *</label>
                          <select
                            required
                            value={regForm.is_social_security_registered}
                            onChange={(e) =>
                              setRegForm({ ...regForm, is_social_security_registered: e.target.value as "" | "yes" | "no" })
                            }
                            className={`w-full px-3 py-2 rounded-control border bg-surface ${fieldErrors.is_social_security_registered ? "border-danger" : "border-line"}`}
                          >
                            <option value="">اختر…</option>
                            <option value="yes">نعم</option>
                            <option value="no">لا</option>
                          </select>
                          {fieldErrors.is_social_security_registered && (
                            <p className="text-[11px] text-danger mt-1">{fieldErrors.is_social_security_registered}</p>
                          )}
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">رقم الجوال الأساسي (10 أرقام) *</label>
                          <PhoneInput
                            required
                            value={regForm.phone}
                            onChange={(val) => setRegForm({ ...regForm, phone: val })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface font-mono text-end ${fieldErrors.phone ? "border-danger" : "border-line"}`}
                          />
                          {fieldErrors.phone && <p className="text-[11px] text-danger mt-1">{fieldErrors.phone}</p>}
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">جوال ثانٍ (اختياري)</label>
                          <PhoneInput
                            value={regForm.secondary_phone}
                            onChange={(val) => setRegForm({ ...regForm, secondary_phone: val })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
                          />
                        </div>
                      </div>
                    </div>

                    {/* SECTION 2: Family Counts + Auto-Generated Family Member Rows Immediately After */}
                    <div className="p-4 rounded-control border border-line bg-surface space-y-3.5">
                      <h3 className="text-sm font-bold text-ink pb-2 border-b border-line">
                        2. الحالة الاجتماعية وتفاصيل أفراد الأسرة
                      </h3>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">الحالة الاجتماعية *</label>
                          <select
                            required
                            value={regForm.marital_status}
                            onChange={(e) => setRegForm({ ...regForm, marital_status: e.target.value })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface ${fieldErrors.marital_status ? "border-danger" : "border-line"}`}
                          >
                            <option value="">اختر…</option>
                            <option value="married">متزوج / متزوجة</option>
                            <option value="widowed">أرمل / أرملة</option>
                            <option value="divorced">مطلق / مطلقة</option>
                            <option value="single">أعزب / عزباء</option>
                          </select>
                          {fieldErrors.marital_status && <p className="text-[11px] text-danger mt-1">{fieldErrors.marital_status}</p>}
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">عدد الأولاد</label>
                          <input
                            type="number"
                            min={0}
                            max={25}
                            value={regForm.sons_count}
                            onChange={(e) => setRegForm({ ...regForm, sons_count: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">عدد البنات</label>
                          <input
                            type="number"
                            min={0}
                            max={25}
                            value={regForm.daughters_count}
                            onChange={(e) => setRegForm({ ...regForm, daughters_count: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">إجمالي الأسرة (تلقائي)</label>
                          <input
                            readOnly
                            value={computedFamilyTotal}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface-muted font-mono font-bold text-brand"
                          />
                        </div>
                      </div>

                      {/* Auto-Generated Family Members Rows (Moved Right Here!) */}
                      <div className="p-3 rounded-control bg-surface-muted border border-line space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-ink block">
                              تفاصيل أفراد الأسرة / التابعين ({regDependents.length} {expectedDependents > 0 ? `من ${expectedDependents} مطلوب` : ""})
                            </span>
                            <span className="text-[11px] text-ink-muted">
                              تُنشأ الصفوف تلقائياً حسب الحالة الاجتماعية وعدد الأولاد والبنات، واسم كل فرد إلزامي.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setRegDependents([...regDependents, { full_name: "", relationship: "other", national_id: "" }])
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-control bg-surface border border-line text-brand font-semibold hover:bg-line/40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>إضافة تابع إضافي</span>
                          </button>
                        </div>

                        {regDependents.length === 0 ? (
                          <p className="text-[11px] text-ink-muted py-1">
                            لا يوجد تابعون مسجلون حالياً (اختر الحالة الاجتماعية أو أدخل عدد الأولاد والبنات لتوليد الصفوف تلقائياً).
                          </p>
                        ) : (
                          regDependents.map((dep, idx) => {
                            const showDepErr = !dep.full_name.trim() && (touchedDepIndices[idx] || Boolean(fieldErrors.dependents));
                            return (
                              <div key={idx} className="space-y-1">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                                  <input
                                    required
                                    placeholder={`الاسم الكامل للفرد #${idx + 1} *`}
                                    value={dep.full_name}
                                    onBlur={() => setTouchedDepIndices((prev) => ({ ...prev, [idx]: true }))}
                                    onChange={(e) => {
                                      const next = [...regDependents];
                                      next[idx] = { ...next[idx], full_name: e.target.value };
                                      setRegDependents(next);
                                    }}
                                    className={`sm:col-span-5 px-2.5 py-1.5 rounded-control border bg-surface ${
                                      showDepErr ? "border-danger" : "border-line"
                                    }`}
                                  />
                                  <select
                                    value={dep.relationship}
                                    onChange={(e) => {
                                      const next = [...regDependents];
                                      next[idx] = { ...next[idx], relationship: e.target.value };
                                      setRegDependents(next);
                                    }}
                                    className="sm:col-span-3 px-2.5 py-1.5 rounded-control border border-line bg-surface"
                                  >
                                    <option value="spouse">زوج / زوجة</option>
                                    <option value="son">ابن</option>
                                    <option value="daughter">ابنة</option>
                                    <option value="parent">والد / والدة</option>
                                    <option value="other">تابع</option>
                                  </select>
                                  <input
                                    dir="ltr"
                                    inputMode="numeric"
                                    maxLength={10}
                                    placeholder="الهوية (اختياري)"
                                    value={dep.national_id}
                                    onChange={(e) => {
                                      const next = [...regDependents];
                                      next[idx] = { ...next[idx], national_id: normalizeDigits(e.target.value).slice(0, 10) };
                                      setRegDependents(next);
                                    }}
                                    className="sm:col-span-3 px-2.5 py-1.5 rounded-control border border-line bg-surface font-mono text-end"
                                  />
                                  <button
                                    type="button"
                                    disabled={idx < expectedDependents}
                                    onClick={() => setRegDependents(regDependents.filter((_, i) => i !== idx))}
                                    className="sm:col-span-1 p-1.5 text-danger hover:bg-danger-soft rounded-control flex justify-center disabled:opacity-30 disabled:cursor-not-allowed"
                                    aria-label="حذف"
                                    title={idx < expectedDependents ? "عدّل العدد أعلاه لحذف هذا الصف" : "حذف"}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                  <div className="sm:col-span-12 flex items-center gap-2">
                                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-control border border-dashed border-line bg-surface text-[11px] text-ink-soft hover:border-brand cursor-pointer">
                                      <span>
                                        {regDepDocs[idx]
                                          ? `هوية مرفقة: ${regDepDocs[idx]?.name}`
                                          : `إرفاق هوية الفرد #${idx + 1} (اختياري)`}
                                      </span>
                                      <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0] || null;
                                          setRegDepDocs((prev) => ({ ...prev, [idx]: f }));
                                        }}
                                        className="hidden"
                                      />
                                    </label>
                                    {regDepDocs[idx] && (
                                      <button
                                        type="button"
                                        onClick={() => setRegDepDocs((prev) => ({ ...prev, [idx]: null }))}
                                        className="text-[11px] text-danger hover:underline cursor-pointer"
                                      >
                                        إزالة
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {showDepErr && (
                                  <p className="text-[11px] font-medium text-danger">
                                    يرجى إدخال الاسم الكامل لفرد الأسرة رقم {idx + 1}.
                                  </p>
                                )}
                              </div>
                            );
                          })
                        )}
                        {fieldErrors.dependents && (
                          <p className="text-[11px] font-medium text-danger">{fieldErrors.dependents}</p>
                        )}
                      </div>
                    </div>

                    {/* SECTION 3: Full Address & City-Zooming Map */}
                    <div className="p-4 rounded-control border border-line bg-surface space-y-3.5">
                      <h3 className="text-sm font-bold text-ink pb-2 border-b border-line">
                        3. العنوان وموقع السكن
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">المدينة *</label>
                          <CitySelect
                            required
                            value={regForm.city}
                            onChange={(val) => setRegForm({ ...regForm, city: val })}
                          />
                          {fieldErrors.city && <p className="text-[11px] text-danger mt-1">{fieldErrors.city}</p>}
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">الحي *</label>
                          <input
                            required
                            value={regForm.district}
                            onChange={(e) => setRegForm({ ...regForm, district: e.target.value })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface ${fieldErrors.district ? "border-danger" : "border-line"}`}
                          />
                          {fieldErrors.district && <p className="text-[11px] text-danger mt-1">{fieldErrors.district}</p>}
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">الشارع *</label>
                          <input
                            required
                            value={regForm.street}
                            onChange={(e) => setRegForm({ ...regForm, street: e.target.value })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface ${fieldErrors.street ? "border-danger" : "border-line"}`}
                          />
                          {fieldErrors.street && <p className="text-[11px] text-danger mt-1">{fieldErrors.street}</p>}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">رقم المبنى</label>
                          <input
                            value={regForm.building_number}
                            onChange={(e) => setRegForm({ ...regForm, building_number: e.target.value })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">معلم قريب</label>
                          <input
                            value={regForm.nearby_landmark}
                            onChange={(e) => setRegForm({ ...regForm, nearby_landmark: e.target.value })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                          />
                        </div>
                      </div>

                      <LocationPinPicker
                        lat={regForm.location_lat}
                        lng={regForm.location_lng}
                        city={regForm.city}
                        confirmed={pinConfirmed}
                        onConfirmChange={setPinConfirmed}
                        onChange={(lat, lng) => setRegForm((prev) => ({ ...prev, location_lat: lat, location_lng: lng }))}
                      />
                    </div>

                    {/* SECTION 4: Housing, Income & Requested Aid */}
                    <div className="p-4 rounded-control border border-line bg-surface space-y-3.5">
                      <h3 className="text-sm font-bold text-ink pb-2 border-b border-line">
                        4. السكن والدخل ونوع المساعدة
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">نوع السكن *</label>
                          <select
                            required
                            value={regForm.housing_type}
                            onChange={(e) => setRegForm({ ...regForm, housing_type: e.target.value })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface ${fieldErrors.housing_type ? "border-danger" : "border-line"}`}
                          >
                            <option value="">اختر…</option>
                            <option value="owned">ملك</option>
                            <option value="rented">إيجار</option>
                            <option value="with_relatives">عند أقارب</option>
                            <option value="other">أخرى</option>
                          </select>
                          {fieldErrors.housing_type && <p className="text-[11px] text-danger mt-1">{fieldErrors.housing_type}</p>}
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">الدخل الشهري (ر.س) *</label>
                          <input
                            type="number"
                            required
                            min={0}
                            value={regForm.monthly_income}
                            onChange={(e) => setRegForm({ ...regForm, monthly_income: e.target.value })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface font-mono ${fieldErrors.monthly_income ? "border-danger" : "border-line"}`}
                          />
                          {fieldErrors.monthly_income && <p className="text-[11px] text-danger mt-1">{fieldErrors.monthly_income}</p>}
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">قيمة الإيجار الشهري (ر.س)</label>
                          <input
                            type="number"
                            min={0}
                            value={regForm.monthly_rent_amount}
                            onChange={(e) => setRegForm({ ...regForm, monthly_rent_amount: e.target.value })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                          />
                        </div>
                      </div>

                      {regForm.housing_type === "other" && (
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">توضيح نوع السكن *</label>
                          <input
                            required
                            value={regForm.housing_other_details}
                            onChange={(e) => setRegForm({ ...regForm, housing_other_details: e.target.value })}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">نوع المساعدة المطلوبة *</label>
                          <select
                            required
                            value={regForm.requested_aid_type}
                            onChange={(e) => setRegForm({ ...regForm, requested_aid_type: e.target.value })}
                            className={`w-full px-3 py-2 rounded-control border bg-surface ${fieldErrors.requested_aid_type ? "border-danger" : "border-line"}`}
                          >
                            <option value="">اختر…</option>
                            <option value="food_basket">سلة غذائية</option>
                            <option value="financial_cash">مساعدة مالية</option>
                            <option value="rent_relief">دعم إيجار وسكن</option>
                            <option value="medical_support">دعم علاجي</option>
                            <option value="educational">دعم تعليمي</option>
                            <option value="emergency">مساعدة طارئة</option>
                            <option value="other">أخرى</option>
                          </select>
                          {fieldErrors.requested_aid_type && <p className="text-[11px] text-danger mt-1">{fieldErrors.requested_aid_type}</p>}
                        </div>
                        {regForm.requested_aid_type === "other" && (
                          <div>
                            <label className="block font-medium text-ink-soft mb-1">توضيح المساعدة المطلوبة *</label>
                            <input
                              required
                              value={regForm.requested_aid_other_details}
                              onChange={(e) => setRegForm({ ...regForm, requested_aid_other_details: e.target.value })}
                              className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* SECTION 5: Categorized Multi-File Document Uploads with Preview */}
                    <div className="p-4 rounded-control border border-line bg-surface space-y-3">
                      <h3 className="text-sm font-bold text-ink pb-2 border-b border-line">
                        5. المستندات المرفقة
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <DocumentUploadBox
                          label="صورة الهوية الوطنية / الإقامة"
                          required
                          files={regDocs.national_id}
                          onChange={(files) => setRegDocs((prev) => ({ ...prev, national_id: files }))}
                          error={fieldErrors.doc_national_id}
                        />
                        <DocumentUploadBox
                          label="عقد الإيجار (اختياري)"
                          required={false}
                          files={regDocs.lease_contract}
                          onChange={(files) => setRegDocs((prev) => ({ ...prev, lease_contract: files }))}
                          error={fieldErrors.doc_lease_contract}
                        />
                        <DocumentUploadBox
                          label="تقرير طبي"
                          files={regDocs.medical_report}
                          onChange={(files) => setRegDocs((prev) => ({ ...prev, medical_report: files }))}
                        />
                        <DocumentUploadBox
                          label="مستندات أخرى"
                          files={regDocs.other}
                          onChange={(files) => setRegDocs((prev) => ({ ...prev, other: files }))}
                        />
                      </div>
                    </div>

                    {/* SECTION 6: Declaration, Applicant Name & Electronic Signature */}
                    <div className="p-4 rounded-control border border-line bg-surface space-y-3.5">
                      <h3 className="text-sm font-bold text-ink pb-2 border-b border-line">
                        6. الإقرار والتوقيع وإرسال الطلب
                      </h3>

                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          required
                          checked={regForm.declaration_accepted}
                          onChange={(e) => setRegForm({ ...regForm, declaration_accepted: e.target.checked })}
                          className="mt-0.5 w-4 h-4 accent-brand shrink-0"
                        />
                        <span className="text-xs text-ink leading-relaxed font-medium">
                          أقرّ أنا مقدم الطلب بصحة ودقة جميع البيانات والمستندات المرفقة، وأتعهد بإبلاغ {ngo.ngo_name} فوراً بأي تغيير يطرأ على وضعي الاجتماعي أو المالي أو السكني، وأتحمل كامل المسؤولية النظامية في حال ثبوت خلاف ذلك. *
                        </span>
                      </label>
                      {fieldErrors.declaration_accepted && (
                        <p className="text-[11px] text-danger">{fieldErrors.declaration_accepted}</p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">اسم مقدم الطلب *</label>
                          <input
                            required
                            value={regForm.applicant_name}
                            onChange={(e) => {
                              setApplicantNameTouched(true);
                              setRegForm({ ...regForm, applicant_name: e.target.value });
                            }}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-ink-soft mb-1">تاريخ الاستلام (تلقائي)</label>
                          <input
                            readOnly
                            value={`${todayHijri} — ${todayGregorian}`}
                            className="w-full px-3 py-2 rounded-control border border-line bg-surface-muted text-ink-muted"
                          />
                        </div>
                      </div>

                      <SignaturePad
                        value={regForm.applicant_signature}
                        onChange={(dataUrl) => setRegForm((prev) => ({ ...prev, applicant_signature: dataUrl }))}
                      />
                      {fieldErrors.applicant_signature && (
                        <p className="text-[11px] text-danger">{fieldErrors.applicant_signature}</p>
                      )}

                      <div className="pt-2 border-t border-line flex items-center justify-end">
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full sm:w-auto px-6 py-2.5 rounded-control bg-brand hover:bg-brand-hover text-brand-fg font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {busy ? "جاري إرسال الطلب..." : "تأكيد وإرسال طلب التسجيل"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* LOGIN / TRACK / AID ENTRY */}
            {(entryMode === "login" || entryMode === "track" || entryMode === "aid") && (
              <div className="bg-surface rounded-card border border-line p-5 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    {entryMode === "track"
                      ? "متابعة حالة ملفي"
                      : entryMode === "aid"
                      ? "الدخول لتقديم طلب مساعدة"
                      : "دخول المستفيد"}
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    التحقق عبر رقم الهوية ورمز البريد الإلكتروني (صالح لمدة 10 دقائق)
                  </p>
                </div>

                <form onSubmit={entryMode === "track" ? handleTrack : handleLogin} className="space-y-3.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">رقم الهوية / الإقامة *</label>
                      <input
                        required
                        dir="ltr"
                        value={loginForm.national_id}
                        onChange={(e) => setLoginForm({ ...loginForm, national_id: e.target.value })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">البريد الإلكتروني المسجل *</label>
                      <input
                        type="email"
                        required
                        dir="ltr"
                        value={loginForm.email}
                        onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={busy || otpCooldown > 0}
                      onClick={() =>
                        handleRequestOtp(
                          entryMode === "track" ? "track" : "login",
                          loginForm.email,
                          loginForm.national_id
                        )
                      }
                      className="px-4 py-2.5 rounded-control border border-brand text-brand font-semibold hover:bg-brand/5 disabled:opacity-50"
                    >
                      {otpCooldown > 0
                        ? `إعادة الإرسال بعد ${otpCooldown} ث`
                        : otpSent
                        ? "إعادة إرسال رمز البريد"
                        : "إرسال رمز التحقق عبر البريد"}
                    </button>

                    {otpSent && (
                      <>
                        <input
                          required
                          dir="ltr"
                          maxLength={6}
                          placeholder="رمز التحقق (6 أرقام)"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          className="flex-1 px-3 py-2.5 rounded-control border border-line bg-surface font-mono text-center"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="px-5 py-2.5 rounded-control bg-brand hover:bg-brand-hover text-brand-fg font-semibold"
                        >
                          {busy ? "جاري التحقق..." : entryMode === "track" ? "عرض حالة الملف" : "دخول"}
                        </button>
                      </>
                    )}
                  </div>
                </form>

                {/* Track Result Card */}
                {trackResult && (
                  <div className="pt-4 border-t border-line space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">{trackResult.full_name}</p>
                        <p className="text-xs text-ink-muted font-mono">
                          ملف: {trackResult.file_number} — هوية: <bdi dir="ltr">{trackResult.national_id_masked}</bdi>
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-control border text-xs font-semibold ${
                          (STATUS_META[trackResult.status] || STATUS_META.pending_verification).tone
                        }`}
                      >
                        {(STATUS_META[trackResult.status] || STATUS_META.pending_verification).label}
                      </span>
                    </div>

                    {(trackResult.status === "rejected" || trackResult.status === "missing_documents") && (
                      <div className="p-3.5 rounded-control bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1.5">
                        <p className="font-semibold">
                          السبب: {trackResult.rejection_reason || "يرجى مراجعة الجهة"}
                        </p>
                        {trackResult.rejected_at && (
                          <p className="text-rose-700">تاريخ القرار: {fmtDateTime(trackResult.rejected_at)}</p>
                        )}
                        {trackResult.correction_instructions && (
                          <p className="text-rose-800">المطلوب للتصحيح: {trackResult.correction_instructions}</p>
                        )}
                      </div>
                    )}

                    {Array.isArray(trackResult.timeline) && trackResult.timeline.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-ink-soft">الخط الزمني للملف</p>
                        <div className="space-y-1.5">
                          {trackResult.timeline.map((ev: any) => (
                            <div key={ev.id} className="p-2.5 rounded-control bg-surface-muted border border-line text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-ink">{ev.title}</span>
                                <span className="text-2xs text-ink-muted">{fmtDateTime(ev.created_at)}</span>
                              </div>
                              {ev.notes && <p className="text-ink-soft mt-0.5">{ev.notes}</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* AUTHENTICATED BENEFICIARY DASHBOARD */
          <div className="space-y-5">
            {loadingDash && (
              <p className="text-xs text-ink-muted text-center print:hidden">جاري تحديث البيانات...</p>
            )}

            {/* Status / Rejection Banner */}
            {(profile.status === "rejected" || profile.status === "missing_documents") && (
              <div className="p-4 rounded-card bg-rose-50 border border-rose-200 text-rose-950 space-y-2 print:hidden">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    حالة ملفك: {stMeta?.label}
                  </span>
                  {profile.rejected_at && (
                    <span className="text-xs text-rose-700">{fmtDateTime(profile.rejected_at)}</span>
                  )}
                </div>
                {profile.rejection_reason && (
                  <p className="text-xs">السبب: {profile.rejection_reason}</p>
                )}
                {profile.correction_instructions && (
                  <p className="text-xs font-medium">المطلوب للتصحيح وإعادة التقديم: {profile.correction_instructions}</p>
                )}
                <button
                  type="button"
                  onClick={() => setDashTab("account")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-rose-700 text-white text-xs font-semibold"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع المستندات أو طلب تعديل البيانات</span>
                </button>
              </div>
            )}

            {/* Unified Fixed Bottom Navigation Bar (mobile-first, visible across all screen widths) */}
            <nav
              aria-label="التنقل السفلي"
              className="fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line shadow-[0_-2px_10px_rgba(15,23,42,0.06)] print:hidden"
            >
              <div className="max-w-3xl mx-auto px-2 py-1.5 grid grid-cols-5 gap-1">
                {[
                  { id: "home", label: "الرئيسية", icon: Home },
                  { id: "aid", label: "طلباتي", icon: FileText },
                  { id: "card", label: "بطاقتي", icon: CreditCard },
                  { id: "entitlements", label: "الاستلامات", icon: Package, badge: dashboard.ready_entitlements?.length || 0 },
                  { id: "account", label: "حسابي", icon: User, badge: dashboard.unread_notifications_count || 0 },
                ].map((tItem) => {
                  const Icon = tItem.icon;
                  const active = dashTab === tItem.id;
                  return (
                    <button
                      key={tItem.id}
                      type="button"
                      onClick={() => {
                        setDashTab(tItem.id as any);
                        resetMessages();
                      }}
                      className={`relative py-2 px-1 rounded-control text-xs font-medium flex flex-col items-center gap-1 transition-colors ${
                        active ? "text-brand bg-brand/10 font-semibold" : "text-ink-muted hover:bg-surface-muted"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="truncate max-w-full">{tItem.label}</span>
                      {tItem.badge ? (
                        <span className="absolute top-1 end-2 min-w-4 h-4 px-1 rounded-full bg-danger text-white text-[10px] font-mono flex items-center justify-center">
                          {tItem.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* TAB 1 (HOME) & TAB 3 (CARD): DIGITAL CARD, PROFILE, FAMILY & UPCOMING */}
            {(dashTab === "home" || dashTab === "card") && (
              <div className="space-y-4">
                {/* Portrait Mobile-Width Printable Digital Beneficiary Card */}
                <div className="w-full max-w-[360px] mx-auto bg-surface rounded-card border border-line p-5 space-y-4 shadow-card">
                  {/* Card Header: NGO Identity + Status */}
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <OrgLogo
                        logoUrl={ngo.portal_logo_url}
                        name={ngo.ngo_name}
                        size="sm"
                        className="w-9 h-9 rounded-control"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">بطاقة المستفيد الرقمية</p>
                        <h2 className="text-xs font-semibold text-brand truncate">{ngo.ngo_name}</h2>
                      </div>
                    </div>
                    {stMeta && (
                      <span className={`px-2 py-0.5 rounded-control border text-[11px] font-semibold shrink-0 ${stMeta.tone}`}>
                        {stMeta.label}
                      </span>
                    )}
                  </div>

                  {/* Prominent Beneficiary Name */}
                  <div className="text-center space-y-1">
                    <p className="text-lg font-bold text-ink leading-snug">{profile.full_name}</p>
                    <p className="text-xs text-ink-muted font-mono">
                      رقم الملف: <span className="font-semibold text-ink">{profile.file_number}</span>
                    </p>
                  </div>

                  {/* Large Centered QR Code */}
                  <div className="flex justify-center py-1">
                    <QrCodeImage value={profile.card_code} size={200} alt="بطاقة المستفيد" />
                  </div>

                  {/* Full-Width 1D Barcode + Card Number Underneath */}
                  <div className="space-y-1.5 pt-1">
                    <BarcodeSvg value={profile.card_code} height={56} className="!max-w-none w-full h-16" />
                    <p className="text-center font-mono text-xs font-semibold tracking-wider text-ink" dir="ltr">
                      {profile.card_code}
                    </p>
                  </div>

                  {/* Compact Meta Grid */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line text-xs">
                    <div className="p-2.5 rounded-control bg-surface-muted border border-line">
                      <span className="text-2xs text-ink-muted block">الهوية (محمية)</span>
                      <span className="font-mono font-semibold text-ink" dir="ltr">
                        {profile.national_id_masked}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-control bg-surface-muted border border-line">
                      <span className="text-2xs text-ink-muted block">أفراد الأسرة</span>
                      <span className="font-mono font-semibold text-ink">{profile.family_members_count}</span>
                    </div>
                    <div className="col-span-2 p-2.5 rounded-control bg-surface-muted border border-line">
                      <span className="text-2xs text-ink-muted block">الآيبان (محمي)</span>
                      <span className="font-mono text-2xs font-semibold text-ink" dir="ltr">
                        {profile.iban_masked || "غير مسجل"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-control border border-line bg-surface-muted hover:bg-line/50 text-xs font-semibold text-ink print:hidden"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة البطاقة</span>
                  </button>
                </div>

                {dashTab === "home" && (
                <>

                {/* Family Members (Dependents) */}
                <div className="bg-surface rounded-card border border-line p-5 space-y-3 print:hidden">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                      <Users className="w-4 h-4 text-ink-muted" />
                      <span>أفراد الأسرة ({dashboard.dependents?.length || 0})</span>
                    </h3>
                  </div>
                  {!dashboard.dependents?.length ? (
                    <p className="text-xs text-ink-muted">لا يوجد تابعون مسجلون في ملف الأسرة حالياً.</p>
                  ) : (
                    <div className="divide-y divide-line">
                      {dashboard.dependents.map((d: any) => (
                        <div key={d.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <p className="font-semibold text-ink">{d.full_name}</p>
                            <p className="text-ink-muted">{d.relationship}</p>
                          </div>
                          {d.national_id_masked && (
                            <span className="font-mono text-ink-muted" dir="ltr">
                              {d.national_id_masked}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Upcoming Appointments */}
                <div className="bg-surface rounded-card border border-line p-5 space-y-3 print:hidden">
                  <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-ink-muted" />
                    <span>المواعيد والمستحقات القادمة</span>
                  </h3>
                  {!dashboard.upcoming_appointments?.length ? (
                    <p className="text-xs text-ink-muted">لا توجد مواعيد أو دفعات قادمة مجدولة حالياً.</p>
                  ) : (
                    <div className="space-y-2">
                      {dashboard.upcoming_appointments.map((ap: any) => (
                        <div key={ap.id} className="p-3 rounded-control bg-surface-muted border border-line text-xs flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-ink">{ap.title}</p>
                            <p className="text-ink-muted mt-0.5">
                              {fmtDate(ap.date)}
                              {ap.time_window ? ` — ${ap.time_window}` : ""}
                              {ap.location ? ` | ${ap.location}` : ""}
                            </p>
                          </div>
                          <div className="text-end shrink-0">
                            {ap.amount > 0 && (
                              <p className="font-mono font-semibold text-success tabular-nums">
                                {Number(ap.amount).toLocaleString()} ر.س
                              </p>
                            )}
                            {ap.pickup_code && (
                              <p className="font-mono text-2xs text-brand font-semibold" dir="ltr">
                                {ap.pickup_code}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </>
                )}
              </div>
            )}

            {/* TAB 2: READY BASKETS, PICKUP CODES & RECEIPTS HISTORY */}
            {dashTab === "entitlements" && (
              <div className="space-y-4">
                <div className="bg-surface rounded-card border border-line p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-ink">السلال الجاهزة والدفعات المعتمدة للاستلام</h3>
                  {!dashboard.ready_entitlements?.length ? (
                    <p className="text-xs text-ink-muted">لا توجد سلال أو مستحقات جاهزة للاستلام حالياً.</p>
                  ) : (
                    <div className="space-y-3">
                      {dashboard.ready_entitlements.map((e: any) => (
                        <div key={e.id} className="p-4 rounded-card border border-emerald-200 bg-emerald-50/40 flex flex-col sm:flex-row items-center justify-between gap-4">
                          <div className="space-y-1.5 text-xs flex-1 w-full">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                                {e.entitlement_type === "in_kind_basket" ? "سلة عينية جاهزة" : "دفعة نقدية معتمدة"}
                              </span>
                            </div>
                            <p className="text-sm font-semibold text-ink">{e.title}</p>
                            <p className="text-ink-soft">
                              الموعد: {fmtDate(e.pickup_date)} {e.pickup_time_window ? `(${e.pickup_time_window})` : ""}
                            </p>
                            <p className="text-ink-soft">المكان: {e.pickup_location || "مقر الجمعية"}</p>
                            {e.amount > 0 && (
                              <p className="font-mono font-semibold text-success tabular-nums">
                                القيمة: {Number(e.amount).toLocaleString()} ر.س
                              </p>
                            )}
                            <p className="text-2xs text-ink-muted">
                              أعطِ هذا الكود أو رمز QR للموظف أو المندوب لتأكيد الاستلام:
                            </p>
                          </div>
                          <div className="flex flex-col items-center gap-1.5 shrink-0">
                            <QrCodeImage value={e.pickup_code} size={116} alt={e.pickup_code} />
                            <span className="px-2.5 py-1 rounded-control bg-white border border-line font-mono text-xs font-semibold text-brand" dir="ltr">
                              {e.pickup_code}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Receipts History (Cash & In-Kind) */}
                <div className="bg-surface rounded-card border border-line p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-ink">سجل الاستلامات النقدية والعينية</h3>
                  {!dashboard.receipts_history?.length ? (
                    <p className="text-xs text-ink-muted">لا توجد استلامات مسجلة سابقاً.</p>
                  ) : (
                    <div className="divide-y divide-line">
                      {dashboard.receipts_history.map((r: any) => (
                        <div key={r.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-ink">{r.title}</p>
                            <p className="text-ink-muted">
                              {fmtDateTime(r.delivered_at)}
                              {r.delivered_by ? ` — المسلّم: ${r.delivered_by}` : ""}
                            </p>
                            {r.voucher_number && (
                              <p className="font-mono text-2xs text-ink-muted" dir="ltr">
                                {r.voucher_number}
                              </p>
                            )}
                          </div>
                          <div className="text-end shrink-0">
                            <span className="px-2 py-0.5 rounded bg-surface-muted border border-line text-2xs font-medium text-ink-soft block mb-1">
                              {r.type === "in_kind_basket" ? "عيني" : "نقدي"}
                            </span>
                            {r.amount > 0 && (
                              <span className="font-mono font-semibold text-ink tabular-nums">
                                {Number(r.amount).toLocaleString()} ر.س
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: AID REQUESTS */}
            {dashTab === "aid" && (
              <div className="space-y-4">
                <form onSubmit={handleSubmitAid} className="bg-surface rounded-card border border-line p-5 space-y-3.5 text-xs">
                  <h3 className="text-sm font-semibold text-ink">تقديم طلب مساعدة جديد</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">نوع المساعدة</label>
                      <select
                        value={aidForm.aid_type}
                        onChange={(e) => setAidForm({ ...aidForm, aid_type: e.target.value })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                      >
                        {Object.entries(AID_TYPE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">المبلغ المطلوب (ر.س)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={aidForm.requested_amount}
                        onChange={(e) => setAidForm({ ...aidForm, requested_amount: e.target.value })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-ink-soft mb-1">تفاصيل وملاحظات</label>
                    <textarea
                      rows={2}
                      value={aidForm.notes}
                      onChange={(e) => setAidForm({ ...aidForm, notes: e.target.value })}
                      className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-control bg-brand hover:bg-brand-hover text-brand-fg font-semibold"
                  >
                    {busy ? "جاري الإرسال..." : "إرسال الطلب"}
                  </button>
                </form>

                <div className="bg-surface rounded-card border border-line p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-ink">طلبات المساعدة وحالاتها</h3>
                  {!dashboard.aid_requests?.length ? (
                    <p className="text-xs text-ink-muted">لا توجد طلبات مساعدة مسجلة.</p>
                  ) : (
                    <div className="space-y-3">
                      {dashboard.aid_requests.map((r: any) => (
                        <div key={r.id} className="p-3.5 rounded-control bg-surface-muted border border-line text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-brand">{r.request_number}</span>
                            <span className="px-2 py-0.5 rounded bg-white border border-line font-medium text-ink-soft">
                              {AID_STATUS_LABELS[r.status] || r.status}
                            </span>
                          </div>
                          <p className="font-medium text-ink">{AID_TYPE_LABELS[r.aid_type] || r.aid_type}</p>
                          <div className="grid grid-cols-3 gap-2 pt-1 font-mono tabular-nums">
                            <div>
                              <span className="text-2xs text-ink-muted block">المطلوب</span>
                              <span className="font-semibold">{Number(r.requested_amount).toLocaleString()} ر.س</span>
                            </div>
                            <div>
                              <span className="text-2xs text-ink-muted block">المصروف</span>
                              <span className="font-semibold text-success">{Number(r.disbursed_amount).toLocaleString()} ر.س</span>
                            </div>
                            <div>
                              <span className="text-2xs text-ink-muted block">المتبقي</span>
                              <span className="font-semibold text-ink">{Number(r.remaining_amount).toLocaleString()} ر.س</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: ACCOUNT — DOCUMENTS, PROFILE REQUESTS & NOTIFICATIONS */}
            {dashTab === "account" && (
              <div className="space-y-4">
                <form onSubmit={handleUploadDocument} className="bg-surface rounded-card border border-line p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-semibold text-ink">رفع مستندات داعمة</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">اسم المستند</label>
                      <input
                        required
                        placeholder="مثل: عقد إيجار أو تعريف راتب"
                        value={docLabel}
                        onChange={(e) => setDocLabel(e.target.value)}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">الملف (PDF / JPG / PNG)</label>
                      <input
                        type="file"
                        required
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                        className="w-full px-3 py-1.5 rounded-control border border-line bg-surface"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2 rounded-control bg-brand hover:bg-brand-hover text-brand-fg font-semibold"
                  >
                    {busy ? "جاري الرفع..." : "رفع المستند"}
                  </button>

                  {Array.isArray(dashboard.documents) && dashboard.documents.length > 0 && (
                    <div className="pt-3 border-t border-line space-y-2">
                      {dashboard.documents.map((doc: any, idx: number) => {
                        const rSt = doc.review_status || "pending";
                        return (
                          <div key={doc.id || idx} className="p-2.5 rounded-control bg-surface-muted border border-line space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-ink">{doc.label || doc.file_name}</span>
                              <span
                                className={`px-2 py-0.5 rounded text-2xs font-semibold ${
                                  rSt === "approved"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : rSt === "rejected"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {rSt === "approved" ? "معتمد" : rSt === "rejected" ? "مرفوض" : "قيد المراجعة"}
                              </span>
                            </div>
                            {doc.review_notes && (
                              <p className="text-2xs text-rose-800">ملاحظة المراجع: {doc.review_notes}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </form>

                <form onSubmit={handleSubmitProfileReq} className="bg-surface rounded-card border border-line p-5 space-y-3 text-xs">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">طلب تعديل البيانات</h3>
                    <p className="text-ink-muted mt-0.5">يُراجع التعديل من قِبل موظف الجمعية قبل اعتماده</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">رقم الجوال الجديد (10 أرقام)</label>
                      <PhoneInput
                        value={profileReq.phone}
                        onChange={(val) => setProfileReq({ ...profileReq, phone: val })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">المدينة</label>
                      <CitySelect
                        value={profileReq.city}
                        onChange={(val) => setProfileReq({ ...profileReq, city: val })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">الدخل الشهري (ر.س)</label>
                      <input
                        type="number"
                        value={profileReq.monthly_income}
                        onChange={(e) => setProfileReq({ ...profileReq, monthly_income: e.target.value })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-ink-soft mb-1">الآيبان الجديد</label>
                      <input
                        dir="ltr"
                        value={profileReq.iban}
                        onChange={(e) => setProfileReq({ ...profileReq, iban: e.target.value })}
                        className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono text-end"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-ink-soft mb-1">سبب التعديل</label>
                    <input
                      value={profileReq.reason}
                      onChange={(e) => setProfileReq({ ...profileReq, reason: e.target.value })}
                      className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2 rounded-control bg-brand hover:bg-brand-hover text-brand-fg font-semibold"
                  >
                    {busy ? "جاري الإرسال..." : "إرسال طلب التعديل"}
                  </button>

                  {Array.isArray(dashboard.profile_requests) && dashboard.profile_requests.length > 0 && (
                    <div className="pt-3 border-t border-line space-y-2">
                      {dashboard.profile_requests.map((pr: any) => (
                        <div key={pr.id} className="p-2.5 rounded-control bg-surface-muted border border-line flex items-center justify-between gap-2">
                          <div>
                            <p className="font-medium text-ink">
                              تعديل حقول: {Object.keys(pr.requested_changes_json || {}).join("، ")}
                            </p>
                            {pr.review_notes && <p className="text-ink-muted">{pr.review_notes}</p>}
                          </div>
                          <span className="px-2 py-0.5 rounded bg-white border border-line font-medium">
                            {pr.status === "approved" ? "معتمد" : pr.status === "rejected" ? "مرفوض" : "قيد المراجعة"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </form>
                {/* Notifications & Timeline inside Account tab */}
                <div className="bg-surface rounded-card border border-line p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-ink-muted" />
                      <span>الإشعارات والخط الزمني للملف</span>
                    </h3>
                    {dashboard.unread_notifications_count > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkNotificationsRead}
                        className="text-xs font-medium text-brand hover:underline"
                      >
                        تحديد الكل كمقروء
                      </button>
                    )}
                  </div>
                  {!dashboard.timeline?.length ? (
                    <p className="text-xs text-ink-muted">لا توجد إشعارات بعد.</p>
                  ) : (
                    <div className="space-y-2">
                      {dashboard.timeline.map((ev: any) => (
                        <div
                          key={ev.id}
                          className={`p-3 rounded-control border text-xs ${
                            ev.is_read ? "bg-surface-muted border-line" : "bg-emerald-50/40 border-emerald-200"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-ink">{ev.title}</span>
                            <span className="text-2xs text-ink-muted">{fmtDateTime(ev.created_at)}</span>
                          </div>
                          {ev.notes && <p className="text-ink-soft mt-1 leading-relaxed">{ev.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
