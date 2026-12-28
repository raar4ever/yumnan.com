"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
import { maskNationalId, maskPhone } from "../../lib/masking";
import { cn } from "../../lib/cn";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { Tabs, type TabItem } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { BeneficiaryProfileDrawer } from "./BeneficiaryProfileDrawer";
import { BeneficiaryPickupPanel } from "./BeneficiaryPickupPanel";
import { BeneficiaryQuickQrBar } from "./BeneficiaryQuickQrBar";
import { CitySelect } from "../ui/CitySelect";
import { PhoneInput } from "../ui/PhoneInput";
import { LocationPinPicker } from "../ui/LocationPinPicker";
import { SignaturePad } from "../ui/SignaturePad";
import { DocumentUploadBox } from "../ui/DocumentUploadBox";
import {
  getExpectedDependentsCount,
  getNationalIdMeta,
  normalizeDigits,
  syncDependentRows,
  validateDependentsMatch,
  validateDependentsMatchAll,
  validateNationalIdByNationality,
} from "../../lib/beneficiaryValidation";
import { COUNTRIES_AR } from "../../lib/countries";
import { formatRiyadhGregorian, formatRiyadhHijri, todayRiyadhIso } from "../../lib/formatDate";
import { SarAmount } from "../../lib/formatMoney";
import { DataTable, type DataTableColumn, type DataTableFilter } from "../ui/DataTable";
import {
  Users,
  RefreshCw,
  UserPlus,
  HeartHandshake,
  Search,
  CheckCircle2,
  Download,
  Copy,
  Check,
  Pencil,
  ShieldCheck,
  Clock,
  QrCode,
  Plus,
  Trash2,
} from "lucide-react";

type BeneficiaryTab = "directory" | "aid_board" | "pickup";
type BadgeTone = NonNullable<BadgeProps["tone"]>;

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface BeneficiaryDependent {
  id: number;
  full_name?: string;
  relationship?: string;
  national_id?: string;
  birth_date?: string;
}

interface BeneficiaryItem {
  id: number;
  file_number: string;
  full_name: string;
  national_id: string;
  phone: string;
  city?: string;
  housing_type?: string;
  marital_status: string;
  family_members_count: number;
  monthly_income: number;
  monthly_expenses: number;
  poverty_line_gap: number;
  social_status_category: string;
  status: string;
  dependents?: BeneficiaryDependent[];
}

interface AidDecisionItem {
  id: number;
  decision_type: string;
  approved_amount: number;
  notes: string;
  decision_date: string;
}

interface AidRequestItem {
  id: number;
  request_number: string;
  aid_type: string;
  requested_amount: number;
  recommended_amount: number;
  research_report: string | null;
  status: string;
  beneficiary?: {
    id: number;
    full_name: string;
    file_number: string;
    family_members_count: number;
    poverty_line_gap: number;
  };
  researcher?: {
    id: number;
    name: string;
  };
  decisions?: AidDecisionItem[];
}

interface SarieRecord {
  sequence: number | string;
  beneficiary_name: string;
  bank_name: string;
  iban: string;
  amount: number;
}

interface SarieExportData {
  batch_reference: string;
  filename?: string;
  sarie_file_content: string;
  summary: {
    total_beneficiaries: number;
    total_amount: number;
  };
  records: SarieRecord[];
}

interface BeneficiaryFormState {
  full_name: string;
  national_id: string;
  email: string;
  birth_date?: string;
  nationality?: string;
  is_social_security_registered?: boolean;
  phone: string;
  secondary_phone?: string;
  city?: string;
  district?: string;
  street?: string;
  building_number?: string;
  nearby_landmark?: string;
  location_lat?: number | null;
  location_lng?: number | null;
  housing_type?: string;
  housing_other_details?: string;
  marital_status: string;
  sons_count?: number;
  daughters_count?: number;
  family_members_count: number;
  monthly_income: number;
  monthly_rent_amount?: number;
  monthly_expenses: number;
  social_status_category: string;
  requested_aid_type?: string;
  requested_aid_other_details?: string;
  declaration_accepted?: boolean;
  applicant_name?: string;
  applicant_signature?: string;
}

interface EditBeneficiaryFormState extends BeneficiaryFormState {
  status: string;
}

interface DecisionFormState {
  decision_type: string;
  approved_amount: number;
  installments_count: number;
  notes: string;
  decision_date: string;
}

const KNOWN_CATEGORIES = new Set([
  "impoverished",
  "orphans",
  "widows",
  "special_needs",
  "chronic_illness",
]);

const KNOWN_AID_TYPES = new Set([
  "financial_cash",
  "rent_relief",
  "medical_support",
  "educational",
  "food_basket",
  "emergency",
]);

const INITIAL_CREATE_FORM: BeneficiaryFormState = {
  full_name: "",
  national_id: "",
  email: "",
  birth_date: "",
  nationality: "المملكة العربية السعودية",
  is_social_security_registered: "" as any,
  phone: "",
  secondary_phone: "",
  city: "",
  district: "",
  street: "",
  building_number: "",
  nearby_landmark: "",
  location_lat: null,
  location_lng: null,
  housing_type: "",
  housing_other_details: "",
  marital_status: "",
  sons_count: 0,
  daughters_count: 0,
  family_members_count: 1,
  monthly_income: "" as any,
  monthly_rent_amount: "" as any,
  monthly_expenses: 0,
  social_status_category: "impoverished",
  requested_aid_type: "",
  requested_aid_other_details: "",
  declaration_accepted: false,
  applicant_name: "",
  applicant_signature: "",
};

const INITIAL_EDIT_FORM: EditBeneficiaryFormState = {
  ...INITIAL_CREATE_FORM,
  status: "active",
};

function todayIsoDate(): string {
  return todayRiyadhIso();
}

export function BeneficiariesView() {
  const { t, locale } = useLanguage();
  const { getReferenceOptions, quickCreateReference } = useMasterData();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);

  const [showQrBar, setShowQrBar] = useState(false);
  const [activeTab, setActiveTab] = useState<BeneficiaryTab>(() => {
    if (typeof window !== "undefined") {
      const focus = sessionStorage.getItem("yumnan_beneficiaries_focus");
      if (focus === "profile-requests") {
        sessionStorage.removeItem("yumnan_beneficiaries_focus");
        sessionStorage.setItem("yumnan_beneficiaries_scroll", "profile-requests");
        return "pickup";
      }
      if (focus === "aid_board") {
        sessionStorage.removeItem("yumnan_beneficiaries_focus");
        return "aid_board";
      }
    }
    return "directory";
  });
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryItem[]>([]);
  const [aidRequests, setAidRequests] = useState<AidRequestItem[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(true);

  const canCreateBeneficiary = myPermissions ? myPermissions.includes("beneficiaries.create") : false;
  const canEditBeneficiary = myPermissions ? myPermissions.includes("beneficiaries.edit") : false;
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Create Drawer State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [submittingBeneficiary, setSubmittingBeneficiary] = useState(false);
  const [formData, setFormData] = useState<BeneficiaryFormState>(INITIAL_CREATE_FORM);
  const [createDocs, setCreateDocs] = useState<{
    national_id: File[];
    lease_contract: File[];
    medical_report: File[];
    other: File[];
  }>({ national_id: [], lease_contract: [], medical_report: [], other: [] });
  const [createDependents, setCreateDependents] = useState<
    Array<{ full_name: string; relationship: string; national_id: string }>
  >([]);
  const [createDepDocs, setCreateDepDocs] = useState<Record<number, File | null>>({});
  const [createError, setCreateError] = useState<string | null>(null);
  const [createErrorSummary, setCreateErrorSummary] = useState<string[]>([]);
  const [profileBeneficiaryId, setProfileBeneficiaryId] = useState<number | null>(null);
  const [idCheckMsg, setIdCheckMsg] = useState<{ type: "error" | "warn" | "ok"; text: string } | null>(null);

  // Auto-sync dependent rows in NGO dashboard create drawer when marital status or sons/daughters change
  useEffect(() => {
    setCreateDependents((prev) =>
      syncDependentRows(prev, formData.marital_status || "", formData.sons_count ?? 0, formData.daughters_count ?? 0)
    );
  }, [formData.marital_status, formData.sons_count, formData.daughters_count]);

  const createIdMeta = getNationalIdMeta(formData.nationality);
  const createIdCheck = formData.national_id
    ? validateNationalIdByNationality(formData.national_id, formData.nationality)
    : { valid: true, normalized: "", error: null };
  const createExpectedDeps = getExpectedDependentsCount(
    formData.marital_status || "",
    formData.sons_count ?? 0,
    formData.daughters_count ?? 0
  );

  const checkNationalIdLive = async (rawId: string, excludeId?: number) => {
    const clean = rawId.replace(/\D+/g, "");
    if (!clean) {
      setIdCheckMsg(null);
      return;
    }
    if (!/^[12]\d{9}$/.test(clean)) {
      setIdCheckMsg({
        type: "warn",
        text: tr("الهوية الوطنية/الإقامة يجب أن تتكون من 10 أرقام وتبدأ بـ 1 أو 2.", "Saudi ID must be 10 digits starting with 1 or 2."),
      });
      return;
    }
    try {
      const qs = new URLSearchParams({ national_id: clean, ...(excludeId ? { exclude_id: String(excludeId) } : {}) });
      const res = await apiRequest<{
        valid_checksum?: boolean;
        is_duplicate?: boolean;
        duplicate?: { full_name: string; file_number: string };
      }>(`/tenant/beneficiaries/check-id?${qs.toString()}`);
      if (res?.is_duplicate && res.duplicate) {
        setIdCheckMsg({
          type: "error",
          text: tr(
            `تحذير تكرار: رقم الهوية مسجل مسبقاً للمستفيد (${res.duplicate.full_name} — ${res.duplicate.file_number}).`,
            `Duplicate ID: already registered to ${res.duplicate.full_name} (${res.duplicate.file_number}).`
          ),
        });
      } else if (res?.valid_checksum === false) {
        setIdCheckMsg({
          type: "warn",
          text: tr("تنبيه: رقم الهوية لا يطابق خوارزمية التحقق القياسية.", "Warning: ID checksum does not match standard validation."),
        });
      } else {
        setIdCheckMsg({
          type: "ok",
          text: tr("رقم الهوية صالح وغير مكرر.", "National ID is valid and unique."),
        });
      }
    } catch {
      // ignore
    }
  };

  // Edit Drawer State
  const [editingBeneficiary, setEditingBeneficiary] = useState<BeneficiaryItem | null>(null);
  const [submittingEditBeneficiary, setSubmittingEditBeneficiary] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<EditBeneficiaryFormState>(INITIAL_EDIT_FORM);

  // Decision Drawer State
  const [selectedAidRequest, setSelectedAidRequest] = useState<AidRequestItem | null>(null);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionForm, setDecisionForm] = useState<DecisionFormState>({
    decision_type: "full_approval",
    approved_amount: 0,
    installments_count: 1,
    notes: "",
    decision_date: todayIsoDate(),
  });
  const [disbursingId, setDisbursingId] = useState<number | null>(null);
  const [aidFeedback, setAidFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [replanningReqId, setReplanningReqId] = useState<number | null>(null);
  const [replanCount, setReplanCount] = useState<number>(3);
  const [disburseModal, setDisburseModal] = useState<{
    id: number;
    installment_number: number;
    amount: number;
    payment_method: string;
    reference_number: string;
  } | null>(null);

  // SARIE Payouts Drawer State
  const [sarieModalData, setSarieModalData] = useState<SarieExportData | null>(null);
  const [exportingSarie, setExportingSarie] = useState(false);
  const [copiedSarie, setCopiedSarie] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [benRes, reqRes] = await Promise.all([
        apiRequest<ApiResponse<BeneficiaryItem[]>>("/tenant/beneficiaries"),
        apiRequest<ApiResponse<AidRequestItem[]>>("/tenant/aid-requests"),
      ]);
      if (benRes.success && Array.isArray(benRes.data)) setBeneficiaries(benRes.data);
      if (reqRes.success && Array.isArray(reqRes.data)) setAidRequests(reqRes.data);
    } catch (err: unknown) {
      console.error("Failed to load beneficiaries data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadPerms = () => {
      setMyPermissions(null);
      apiRequest<{ permissions?: string[] }>("/tenant/my-permissions")
        .then((res) => {
          if (active && Array.isArray(res?.permissions)) {
            setMyPermissions(res.permissions);
          }
        })
        .catch(() => {});
    };
    const onRoleChanged = () => {
      setProfileBeneficiaryId(null);
      loadPerms();
      void fetchData();
    };
    loadPerms();
    window.addEventListener("yumnan:role-changed", onRoleChanged);
    window.addEventListener("yumnan:permissions-updated", loadPerms);
    return () => {
      active = false;
      window.removeEventListener("yumnan:role-changed", onRoleChanged);
      window.removeEventListener("yumnan:permissions-updated", loadPerms);
    };
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const [benRes, reqRes] = await Promise.all([
          apiRequest<ApiResponse<BeneficiaryItem[]>>("/tenant/beneficiaries"),
          apiRequest<ApiResponse<AidRequestItem[]>>("/tenant/aid-requests"),
        ]);
        if (!active) return;
        if (benRes.success && Array.isArray(benRes.data)) setBeneficiaries(benRes.data);
        if (reqRes.success && Array.isArray(reqRes.data)) setAidRequests(reqRes.data);
      } catch (err: unknown) {
        console.error("Failed to load beneficiaries data", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenEditModal = (b: BeneficiaryItem) => {
    setEditError(null);
    setEditingBeneficiary(b);
    setEditFormData({
      full_name: b.full_name,
      national_id: b.national_id,
      email: (b as any).email || "",
      phone: b.phone,
      city: (b as any).city || "",
      housing_type: (b as any).housing_type || "rented",
      marital_status: b.marital_status || "married",
      family_members_count: b.family_members_count || 1,
      monthly_income: Number(b.monthly_income) || 0,
      monthly_expenses: Number(b.monthly_expenses) || 0,
      social_status_category: b.social_status_category || "impoverished",
      status: b.status || "pending_verification",
    } as any);
  };

  const handleCreateBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const errs: string[] = [];
    if (!formData.full_name.trim()) errs.push(tr("يرجى إدخال الاسم الكامل.", "Full name is required."));
    const idValidation = validateNationalIdByNationality(formData.national_id, formData.nationality);
    if (!idValidation.valid && idValidation.error) errs.push(idValidation.error);
    if (!formData.birth_date) errs.push(tr("يرجى إدخال تاريخ الميلاد.", "Birth date is required."));
    if (!formData.email.trim()) errs.push(tr("يرجى إدخال البريد الإلكتروني.", "Email is required."));
    if (!formData.phone.trim()) errs.push(tr("يرجى إدخال رقم الجوال الأساسي.", "Primary phone is required."));
    if (!formData.marital_status) errs.push(tr("يرجى اختيار الحالة الاجتماعية.", "Please select marital status."));
    const depErrs = validateDependentsMatchAll(
      createDependents,
      formData.marital_status || "",
      formData.sons_count ?? 0,
      formData.daughters_count ?? 0
    );
    if (depErrs.length > 0) errs.push(...depErrs);
    if (!formData.city) errs.push(tr("يرجى اختيار المدينة.", "City is required."));
    if (!formData.district?.trim()) errs.push(tr("يرجى اختيار الحي.", "District is required."));
    if (!formData.street?.trim()) errs.push(tr("يرجى إدخال الشارع.", "Street is required."));
    if (!formData.housing_type) errs.push(tr("يرجى اختيار نوع السكن.", "Please select housing type."));
    if ((formData.monthly_income as any) === "") errs.push(tr("يرجى إدخال الدخل الشهري.", "Please enter monthly income."));
    if (!formData.requested_aid_type) errs.push(tr("يرجى اختيار نوع المساعدة المطلوبة.", "Please select requested aid type."));
    if (createDocs.national_id.length === 0) errs.push(tr("يرجى إرفاق صورة الهوية الوطنية أو الإقامة.", "National ID / Iqama document is required."));
    if (!formData.declaration_accepted) {
      errs.push(tr("يرجى تأكيد الإقرار الإلزامي بصحة البيانات.", "Please confirm the mandatory data accuracy declaration."));
    }

    setCreateErrorSummary(errs);
    if (errs.length > 0) {
      setCreateError(errs[0]);
      return;
    }
    setSubmittingBeneficiary(true);
    try {
      const fd = new FormData();
      fd.append("enforce_dependents_match", "1");
      fd.append("full_name", formData.full_name);
      fd.append("national_id", idValidation.normalized);
      fd.append("email", formData.email.trim());
      if (formData.birth_date) fd.append("birth_date", formData.birth_date);
      if (formData.nationality) fd.append("nationality", formData.nationality);
      fd.append("is_social_security_registered", (formData.is_social_security_registered as any) === "yes" || formData.is_social_security_registered === true ? "1" : "0");
      fd.append("phone", formData.phone);
      if (formData.secondary_phone) fd.append("secondary_phone", formData.secondary_phone);
      if (formData.city) fd.append("city", formData.city);
      if (formData.district) fd.append("district", formData.district);
      if (formData.street) fd.append("street", formData.street);
      if (formData.building_number) fd.append("building_number", formData.building_number);
      if (formData.nearby_landmark) fd.append("nearby_landmark", formData.nearby_landmark);
      if (formData.location_lat != null && formData.location_lng != null) {
        fd.append("location_lat", String(formData.location_lat));
        fd.append("location_lng", String(formData.location_lng));
      }
      if (formData.housing_type) fd.append("housing_type", formData.housing_type);
      if (formData.housing_type === "other" && formData.housing_other_details) {
        fd.append("housing_other_details", formData.housing_other_details);
      }
      fd.append("marital_status", formData.marital_status);
      fd.append("sons_count", String(formData.sons_count ?? 0));
      fd.append("daughters_count", String(formData.daughters_count ?? 0));
      fd.append("family_members_count", String(Math.max(formData.family_members_count, createDependents.length + 1)));
      fd.append("monthly_income", String(formData.monthly_income));
      fd.append("monthly_rent_amount", String(formData.monthly_rent_amount ?? 0));
      fd.append("monthly_expenses", String(formData.monthly_expenses || formData.monthly_rent_amount || 0));
      fd.append("social_status_category", formData.social_status_category);
      if (formData.requested_aid_type) fd.append("requested_aid_type", formData.requested_aid_type);
      if (formData.requested_aid_type === "other" && formData.requested_aid_other_details) {
        fd.append("requested_aid_other_details", formData.requested_aid_other_details);
      }
      fd.append("declaration_accepted", "1");
      fd.append("applicant_name", formData.applicant_name?.trim() || formData.full_name.trim());
      if (formData.applicant_signature) fd.append("applicant_signature", formData.applicant_signature);
      const validDeps = createDependents.filter((d) => d.full_name.trim() !== "");
      if (validDeps.length > 0) fd.append("dependents", JSON.stringify(validDeps));
      createDependents.forEach((d, idx) => {
        if (d.full_name.trim() !== "" && createDepDocs[idx]) {
          fd.append(`dependent_id_docs[${idx}]`, createDepDocs[idx] as File);
        }
      });
      createDocs.national_id.forEach((f) => fd.append("doc_national_id[]", f));
      createDocs.lease_contract.forEach((f) => fd.append("doc_lease_contract[]", f));
      createDocs.medical_report.forEach((f) => fd.append("doc_medical_report[]", f));
      createDocs.other.forEach((f) => fd.append("doc_other[]", f));

      const res = await apiRequest<ApiResponse<unknown>>("/tenant/beneficiaries", {
        method: "POST",
        body: fd,
      });
      if (res.success) {
        setIsAddModalOpen(false);
        setFormData(INITIAL_CREATE_FORM);
        setCreateDocs({ national_id: [], lease_contract: [], medical_report: [], other: [] });
        setCreateDependents([]);
        await fetchData();
      }
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : tr("تعذّر حفظ المستفيد.", "Failed to save beneficiary."));
    } finally {
      setSubmittingBeneficiary(false);
    }
  };

  const handleUpdateBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBeneficiary) return;
    setEditError(null);
    setSubmittingEditBeneficiary(true);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(
        `/tenant/beneficiaries/${editingBeneficiary.id}`,
        {
          method: "PUT",
          body: JSON.stringify(editFormData),
        }
      );
      if (res.success) {
        setEditingBeneficiary(null);
        setEditError(null);
        await fetchData();
      } else {
        setEditError(res.message || tr("تعذّر حفظ تعديلات المستفيد.", "Failed to update beneficiary."));
      }
    } catch (err: unknown) {
      console.error("Failed to update beneficiary", err);
      setEditError(
        err instanceof Error && err.message
          ? err.message
          : tr("تعذّر حفظ تعديلات المستفيد. تحقق من الحقول المدخلة.", "Failed to update beneficiary.")
      );
    } finally {
      setSubmittingEditBeneficiary(false);
    }
  };

  const handleOpenDecisionModal = (req: AidRequestItem) => {
    setSelectedAidRequest(req);
    setDecisionForm({
      decision_type: "full_approval",
      approved_amount: req.requested_amount,
      installments_count: (req as any).installments_count || 1,
      notes: "",
      decision_date: todayIsoDate(),
    });
  };

  const handleDisburseInstallment = async (
    disbId: number,
    paymentMethod = "bank_transfer",
    referenceNumber = ""
  ) => {
    setDisbursingId(disbId);
    setAidFeedback(null);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(
        `/tenant/aid-disbursements/${disbId}/disburse`,
        {
          method: "POST",
          body: JSON.stringify({
            payment_method: paymentMethod,
            reference_number: referenceNumber || undefined,
          }),
        }
      );
      setDisburseModal(null);
      setAidFeedback({
        ok: true,
        text: res?.message || tr("تم صرف الدفعة وترحيل القيد بنجاح", "Disbursement posted successfully"),
      });
      await fetchData();
    } catch (err: unknown) {
      setAidFeedback({
        ok: false,
        text: err instanceof Error ? err.message : tr("تعذّر صرف الدفعة", "Failed to disburse installment"),
      });
    } finally {
      setDisbursingId(null);
    }
  };

  const handleReplanInstallments = async (reqId: number, count: number) => {
    setAidFeedback(null);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(
        `/tenant/aid-requests/${reqId}/plan`,
        {
          method: "POST",
          body: JSON.stringify({ installments_count: count }),
        }
      );
      setReplanningReqId(null);
      setAidFeedback({
        ok: true,
        text: res?.message || tr("تم تحديث خطة الدفعات بنجاح", "Disbursement plan updated"),
      });
      await fetchData();
    } catch (err: unknown) {
      setAidFeedback({
        ok: false,
        text: err instanceof Error ? err.message : tr("تعذّر تحديث خطة الدفعات", "Failed to update plan"),
      });
    }
  };

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAidRequest) return;
    setSubmittingDecision(true);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(
        `/tenant/aid-requests/${selectedAidRequest.id}/decision`,
        {
          method: "POST",
          body: JSON.stringify(decisionForm),
        }
      );
      if (res.success) {
        setSelectedAidRequest(null);
        await fetchData();
      }
    } catch (err: unknown) {
      console.error("Failed to record decision", err);
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleExportSarie = async () => {
    try {
      setExportingSarie(true);
      const res = await apiRequest<ApiResponse<SarieExportData>>(
        "/tenant/aid-requests/export-sarie-payouts"
      );
      if (res.success && res.data) {
        setSarieModalData(res.data);
      }
    } catch (err: unknown) {
      console.error("Failed to export SARIE file", err);
    } finally {
      setExportingSarie(false);
    }
  };

  const handleDownloadSarieFile = () => {
    if (!sarieModalData) return;
    const element = document.createElement("a");
    const file = new Blob([sarieModalData.sarie_file_content], {
      type: "text/plain;charset=utf-8",
    });
    element.href = URL.createObjectURL(file);
    element.download = sarieModalData.filename || "SARIE_PAYOUTS.txt";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleCopySarie = () => {
    if (!sarieModalData) return;
    void navigator.clipboard.writeText(sarieModalData.sarie_file_content);
    setCopiedSarie(true);
    setTimeout(() => setCopiedSarie(false), 2000);
  };

  const getCategoryLabel = (category: string): string => {
    if (KNOWN_CATEGORIES.has(category)) {
      return t(`beneficiaries.cat_${category}`);
    }
    return tr("أخرى", "Other");
  };

  const getBeneficiaryStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const normalized = status?.toLowerCase();
    if (normalized === "pending_verification") return { label: tr("قيد التحقق", "Pending Verification"), tone: "warning" };
    if (normalized === "active") return { label: tr("مفعّل", "Active"), tone: "success" };
    if (normalized === "missing_documents") return { label: tr("ناقص مستندات", "Missing Docs"), tone: "warning" };
    if (normalized === "rejected") return { label: tr("مرفوض", "Rejected"), tone: "danger" };
    if (normalized === "suspended") return { label: tr("موقوف", "Suspended"), tone: "warning" };
    if (normalized === "archived") return { label: tr("مؤرشف", "Archived"), tone: "neutral" };
    if (normalized === "inactive") return { label: tr("غير نشط", "Inactive"), tone: "neutral" };
    return { label: tr("قيد التحقق", "Pending"), tone: "neutral" };
  };

  const getAidTypeLabel = (aidType: string): string => {
    if (KNOWN_AID_TYPES.has(aidType)) {
      return t(`beneficiaries.aid_${aidType}`);
    }
    const fallbacks: Record<string, string> = {
      cash: tr("مساعدة نقدية", "Cash aid"),
      in_kind: tr("مساعدة عينية", "In-kind aid"),
      housing: tr("دعم سكني", "Housing support"),
      medical: tr("دعم صحي", "Medical support"),
      food: tr("سلة غذائية", "Food basket"),
    };
    return fallbacks[aidType?.toLowerCase()] ?? tr("مساعدة عامة", "General aid");
  };

  const getAidStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const normalized = status?.toLowerCase();
    switch (normalized) {
      case "approved":
        return { label: t("beneficiaries.status_approved"), tone: "success" };
      case "disbursed":
        return { label: tr("تم الصرف", "Disbursed"), tone: "success" };
      case "rejected":
        return { label: t("beneficiaries.status_rejected"), tone: "danger" };
      case "committee_review":
        return { label: t("beneficiaries.status_committee_review"), tone: "warning" };
      case "under_study":
        return { label: t("beneficiaries.status_under_study"), tone: "info" };
      case "submitted":
        return { label: t("beneficiaries.status_submitted"), tone: "brand" };
      case "deferred":
        return { label: tr("مؤجل", "Deferred"), tone: "neutral" };
      case "pending":
        return { label: tr("قيد المراجعة", "Pending"), tone: "warning" };
      default:
        return { label: tr("قيد المعالجة", "In progress"), tone: "neutral" };
    }
  };

  const filteredBeneficiaries = beneficiaries.filter((b) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      b.full_name.toLowerCase().includes(query) ||
      b.national_id.includes(query) ||
      b.file_number.toLowerCase().includes(query);
    const matchesCategory =
      categoryFilter === "all" || b.social_status_category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const activeBeneficiariesCount = beneficiaries.filter(
    (b) => b.status?.toLowerCase() === "active"
  ).length;

  const pendingAidCount = aidRequests.filter((req) =>
    ["submitted", "under_study", "committee_review", "pending"].includes(req.status?.toLowerCase())
  ).length;

  const handleExportCsv = () => {
    const headers = [
      "رقم العائلة / الملف",
      "الاسم الكامل",
      "الهوية الوطنية",
      "رقم الجوال",
      "التصنيف",
      "أفراد الأسرة",
      "فجوة الفقر (ر.س)",
      "الحالة",
    ];
    const rows = filteredBeneficiaries.map((b) => [
      b.file_number,
      b.full_name,
      b.national_id,
      b.phone,
      getCategoryLabel(b.social_status_category),
      b.family_members_count,
      b.poverty_line_gap,
      getBeneficiaryStatusMeta(b.status).label,
    ]);
    exportToCsv("دليل_المستفيدين_يمنان", headers, rows);
  };

  const tabs: TabItem<BeneficiaryTab>[] = [
    {
      id: "directory",
      label: t("beneficiaries.tab_directory"),
      icon: Users,
      count: beneficiaries.length,
    },
    {
      id: "aid_board",
      label: t("beneficiaries.tab_aid_board"),
      icon: HeartHandshake,
      count: aidRequests.length,
    },
    {
      id: "pickup",
      label: tr("التسليم والأكواد", "Pickup & Codes"),
      icon: QrCode,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Users className="w-5 h-5" />}
        title={t("beneficiaries.title")}
        actions={
          <>
            {canCreateBeneficiary && (
              <Button onClick={() => setIsAddModalOpen(true)}>
                <UserPlus className="w-4 h-4" />
                <span>{t("beneficiaries.add_beneficiary")}</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowQrBar((v) => !v)}
            >
              <QrCode className="w-4 h-4" />
              <span>{showQrBar ? tr("إخفاء رابط وQR", "Hide QR") : tr("رابط التسجيل وQR", "Registration QR")}</span>
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="min-w-[40px] min-h-[40px]"
              onClick={fetchData}
              disabled={loading}
              aria-label={t("common.refresh")}
              title={t("common.refresh")}
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </Button>
          </>
        }
      />

      {showQrBar && <BeneficiaryQuickQrBar />}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={tr("إجمالي المستفيدين", "Total beneficiaries")}
          value={beneficiaries.length}
          loading={loading}
          icon={<Users className="w-5 h-5" />}
          tone="navy"
        />
        <KpiCard
          label={tr("الملفات النشطة", "Active files")}
          value={activeBeneficiariesCount}
          loading={loading}
          icon={<ShieldCheck className="w-5 h-5" />}
          tone="emerald"
        />
        <KpiCard
          label={tr("طلبات المساعدة", "Aid requests")}
          value={aidRequests.length}
          loading={loading}
          icon={<HeartHandshake className="w-5 h-5" />}
          tone="sky"
        />
        <KpiCard
          label={tr("بانتظار القرار", "Pending review")}
          value={pendingAidCount}
          loading={loading}
          icon={<Clock className="w-5 h-5" />}
          tone="amber"
        />
      </div>

      {/* Navigation Tabs */}
      <Tabs items={tabs} value={activeTab} onChange={setActiveTab} className="w-fit" />

      {/* TAB 1: Beneficiaries Directory */}
      {activeTab === "directory" && (
        <div className="space-y-4">
          {/* Unified Beneficiaries DataTable (7 visible columns <= 7, sticky name & actions, sort, filters, pagination, skeleton, mobile cards) */}
          <DataTable<BeneficiaryItem>
            data={beneficiaries}
            loading={loading}
            getRowId={(b) => b.id}
            isAr={isAr}
            toolbarExtra={
              canCreateBeneficiary ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleExportCsv}
                  disabled={beneficiaries.length === 0}
                  title={tr("تصدير إلى Excel", "Export to Excel")}
                  className="min-h-[44px] sm:min-h-[36px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tr("تصدير Excel", "Export Excel")}</span>
                </Button>
              ) : undefined
            }
            searchable
            searchPlaceholder={tr("بحث بالاسم أو رقم العائلة / الملف أو الهوية أو الجوال...", "Search name, family/file #, ID, or phone...")}
            searchFilter={(b, q) =>
              b.full_name.toLowerCase().includes(q) ||
              (b.file_number || "").toLowerCase().includes(q) ||
              (b.national_id || "").toLowerCase().includes(q) ||
              (b.phone || "").toLowerCase().includes(q)
            }
            filters={
              [
                {
                  key: "status",
                  label: tr("كل الحالات", "All statuses"),
                  options: [
                    { value: "pending_verification", label: tr("قيد التحقق", "Pending Verification") },
                    { value: "active", label: tr("مفعّل / نشط", "Active") },
                    { value: "missing_documents", label: tr("ناقص مستندات", "Missing Docs") },
                    { value: "rejected", label: tr("مرفوض", "Rejected") },
                    { value: "suspended", label: tr("موقوف", "Suspended") },
                  ],
                  predicate: (b, val) => b.status === val,
                },
                {
                  key: "category",
                  label: tr("كل الفئات", "All categories"),
                  options: [
                    { value: "impoverished", label: t("beneficiaries.cat_impoverished") },
                    { value: "orphans", label: t("beneficiaries.cat_orphans") },
                    { value: "widows", label: t("beneficiaries.cat_widows") },
                    { value: "special_needs", label: t("beneficiaries.cat_special_needs") },
                    { value: "chronic_illness", label: t("beneficiaries.cat_chronic_illness") },
                  ],
                  predicate: (b, val) => b.social_status_category === val,
                },
              ] as DataTableFilter<BeneficiaryItem>[]
            }
            defaultSort={{ key: "file_number", dir: "desc" }}
            pageSize={15}
            onRowClick={(b) => setProfileBeneficiaryId(b.id)}
            emptyState={
              <EmptyState
                icon={Users}
                title={
                  beneficiaries.length === 0
                    ? tr("لا يوجد مستفيدون بعد", "No beneficiaries yet")
                    : t("common.empty_state")
                }
                description={
                  beneficiaries.length === 0
                    ? tr("سجّل أول مستفيد لبناء السجل الموحد.", "Register your first beneficiary to get started.")
                    : tr("جرّب تعديل البحث أو اختيار فئة أخرى.", "Try adjusting your search or category filter.")
                }
                action={
                  beneficiaries.length === 0 ? (
                    canCreateBeneficiary ? (
                      <Button onClick={() => setIsAddModalOpen(true)}>
                        <UserPlus className="w-4 h-4" />
                        <span>{t("beneficiaries.add_beneficiary")}</span>
                      </Button>
                    ) : undefined
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSearchQuery("");
                        setCategoryFilter("all");
                      }}
                    >
                      {tr("عرض الكل", "Show all")}
                    </Button>
                  )
                }
              />
            }
            columns={
              [
                {
                  key: "full_name",
                  header: t("beneficiaries.name"),
                  sticky: "start",
                  sortable: true,
                  sortValue: (b) => b.full_name,
                  mobileRole: "title",
                  render: (b) => (
                    <div className="max-w-[175px] xl:max-w-[210px]">
                      <span className="font-semibold text-ink block truncate" title={b.full_name}>
                        {b.full_name}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted block">{b.file_number}</span>
                    </div>
                  ),
                },
                {
                  key: "national_id",
                  header: t("beneficiaries.national_id"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (b) => b.national_id,
                  mobileRole: "field",
                  render: (b) => (
                    <bdi dir="ltr" className="font-mono text-ink-soft">
                      {maskNationalId(b.national_id)}
                    </bdi>
                  ),
                },
                {
                  key: "phone",
                  header: t("beneficiaries.phone"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (b) => b.phone,
                  mobileRole: "field",
                  render: (b) => (
                    <bdi dir="ltr" className="font-mono text-ink-soft">
                      {maskPhone(b.phone)}
                    </bdi>
                  ),
                },
                {
                  key: "social_status_category",
                  header: t("beneficiaries.category"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (b) => getCategoryLabel(b.social_status_category),
                  mobileRole: "field",
                  render: (b) => <Badge tone="brand">{getCategoryLabel(b.social_status_category)}</Badge>,
                },
                {
                  key: "poverty_line_gap",
                  header: t("beneficiaries.poverty_gap"),
                  align: "end",
                  nowrap: true,
                  sortable: true,
                  sortValue: (b) => Number(b.poverty_line_gap ?? 0),
                  mobileRole: "field",
                  render: (b) => (
                    <SarAmount value={b.poverty_line_gap} isAr={isAr} className="font-semibold text-danger" />
                  ),
                },
                {
                  key: "status",
                  header: t("common.status"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (b) => b.status,
                  mobileRole: "badge",
                  render: (b) => {
                    const statusMeta = getBeneficiaryStatusMeta(b.status);
                    return <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>;
                  },
                },
              ] as DataTableColumn<BeneficiaryItem>[]
            }
            renderRowActions={(b) => ({
              primary: {
                id: "profile",
                label: tr("الملف", "File"),
                onClick: () => setProfileBeneficiaryId(b.id),
              },
              secondary: canEditBeneficiary
                ? [
                    {
                      id: "edit",
                      label: t("common.edit"),
                      icon: <Pencil className="w-3.5 h-3.5 text-brand" />,
                      onClick: () => handleOpenEditModal(b),
                    },
                  ]
                : [],
            })}
          />
        </div>
      )}

      {/* TAB 3: Pickup Verification, Ready Baskets & Profile Update Requests */}
      {activeTab === "pickup" && (
        <BeneficiaryPickupPanel beneficiaries={beneficiaries} onMutated={fetchData} />
      )}

      {/* TAB 2: Aid Approval Committee Board */}
      {activeTab === "aid_board" && (
        <div className="space-y-4">
          <SurfaceCard>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-ink">{t("beneficiaries.tab_aid_board")}</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  {t("beneficiaries.research_report")}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone="neutral" className="font-mono tabular-nums">
                  {aidRequests.length} {tr("طلب", "requests")}
                </Badge>
                <Button
                  variant="accent"
                  onClick={handleExportSarie}
                  disabled={exportingSarie}
                >
                  <Download className="w-4 h-4" />
                  <span>{exportingSarie ? t("common.loading") : t("sarie.export_sarie")}</span>
                </Button>
              </div>
            </div>
          </SurfaceCard>

          {aidFeedback && (
            <div
              className={`p-3 rounded-control border text-xs font-semibold flex items-center justify-between gap-2 ${
                aidFeedback.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              <span>{aidFeedback.text}</span>
              <button
                type="button"
                onClick={() => setAidFeedback(null)}
                className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : aidRequests.length === 0 ? (
            <EmptyState
              icon={HeartHandshake}
              title={tr("لا توجد طلبات مساعدة حالياً", "No aid requests yet")}
              description={tr(
                "ستظهر طلبات المستفيدين وتقارير الباحثين هنا فور تقديمها.",
                "Beneficiary aid requests and researcher reports will appear here."
              )}
              action={
                <Button variant="secondary" onClick={fetchData}>
                  <RefreshCw className="w-4 h-4" />
                  <span>{t("common.refresh")}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {aidRequests.map((req) => {
                const statusMeta = getAidStatusMeta(req.status);
                return (
                  <SurfaceCard key={req.id} className="space-y-4 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-ink-soft">
                              {req.request_number}
                            </span>
                            <Badge tone="info">{getAidTypeLabel(req.aid_type)}</Badge>
                            {(req as any).need_score != null && (
                              <Badge tone="warning" className="font-mono">
                                {tr(`الاحتياج: ${(req as any).need_score}/100`, `Need: ${(req as any).need_score}/100`)}
                              </Badge>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-ink mt-1.5 truncate">
                            {req.beneficiary?.full_name || "—"}
                          </h3>
                          <p className="text-2xs font-mono text-ink-muted mt-0.5">
                            {t("beneficiaries.file_no")}: {req.beneficiary?.file_number || "—"}
                          </p>
                        </div>

                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>

                      {/* Financials Breakdown */}
                      <div className="grid grid-cols-2 gap-3 p-3 rounded-control bg-surface-muted/70 border border-line">
                        <div>
                          <span className="text-2xs text-ink-muted block">
                            {t("beneficiaries.requested_amount")}
                          </span>
                          <span className="text-sm font-mono font-bold text-ink tabular-nums">
                            {Number(req.requested_amount).toLocaleString()} {t("common.sar")}
                          </span>
                        </div>
                        <div>
                          <span className="text-2xs text-ink-muted block">
                            {t("beneficiaries.recommended_amount")}
                          </span>
                          {Number(req.recommended_amount) > 0 ? (
                            <span className="text-sm font-mono font-bold text-success tabular-nums">
                              {Number(req.recommended_amount).toLocaleString()} {t("common.sar")}
                            </span>
                          ) : req.status === "rejected" ? (
                            <span className="text-xs font-semibold text-danger">
                              {tr("مرفوض", "Rejected")}
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-warning">
                              {tr("بانتظار توصية الباحث", "Pending recommendation")}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Field Study Note */}
                      {req.research_report && (
                        <div className="text-xs text-ink-soft bg-surface-muted/50 p-3 rounded-control leading-relaxed border border-line">
                          <span className="text-2xs font-semibold text-ink block mb-1">
                            {t("beneficiaries.research_report")}
                          </span>
                          {req.research_report}
                        </div>
                      )}

                      {/* Latest Committee Decision */}
                      {req.decisions && req.decisions.length > 0 && (
                        <div className="text-xs text-success bg-success-soft p-3 rounded-control border border-success/20">
                          <span className="text-2xs font-semibold block mb-0.5">
                            {t("beneficiaries.decision_notes")}
                          </span>
                          {req.decisions[0].notes || t("beneficiaries.decision_success")}
                        </div>
                      )}
                      {/* Scheduled / Disbursed Installments Plan */}
                      {Array.isArray((req as any).disbursements) && (req as any).disbursements.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-2xs font-bold text-ink">
                              {tr("خطة الصرف والدفعات:", "Disbursement Plan:")}
                            </span>
                            {req.status === "approved" &&
                              (req as any).disbursements.every((d: any) => d.status !== "disbursed") && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplanningReqId(replanningReqId === req.id ? null : req.id);
                                    setReplanCount(Math.max(2, (req as any).disbursements.length));
                                  }}
                                  className="text-2xs font-semibold text-brand hover:underline cursor-pointer"
                                >
                                  {tr("تعديل خطة الدفعات", "Edit plan")}
                                </button>
                              )}
                          </div>
                          {replanningReqId === req.id && (
                            <div className="flex items-center gap-2 p-2 rounded-control bg-brand-soft/40 border border-brand/20">
                              <span className="text-2xs font-semibold text-ink">
                                {tr("عدد الدفعات:", "Installments:")}
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={12}
                                value={replanCount}
                                onChange={(e) => setReplanCount(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                                className="w-16 h-7 px-2 text-xs font-mono rounded border border-line bg-surface text-ink"
                              />
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleReplanInstallments(req.id, replanCount)}
                              >
                                {tr("حفظ الخطة", "Save")}
                              </Button>
                            </div>
                          )}
                          {(req as any).disbursements.map((disb: any) => (
                            <div
                              key={disb.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-control bg-surface-muted/70 border border-line text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-ink">
                                  {tr(`دفعة #${disb.installment_number}`, `Inst #${disb.installment_number}`)}
                                </span>
                                <span className="mx-1.5 font-mono font-bold text-brand">
                                  {Number(disb.amount).toLocaleString()} {t("common.sar")}
                                </span>
                                {disb.due_date && (
                                  <span dir="ltr" className="text-2xs font-mono text-ink-muted">
                                    ({String(disb.due_date).slice(0, 10)})
                                  </span>
                                )}
                              </div>
                              {disb.status === "disbursed" ? (
                                <Badge tone="success" className="font-mono text-[10px]">
                                  {tr("تم الصرف", "Disbursed")}
                                  {disb.journal_entry?.entry_number ? ` · ${disb.journal_entry.entry_number}` : ""}
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="accent"
                                  disabled={disbursingId === disb.id}
                                  onClick={() =>
                                    setDisburseModal({
                                      id: disb.id,
                                      installment_number: disb.installment_number,
                                      amount: Number(disb.amount),
                                      payment_method: "bank_transfer",
                                      reference_number: "",
                                    })
                                  }
                                >
                                  {disbursingId === disb.id ? t("common.loading") : tr("صرف الدفعة", "Disburse")}
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Decision Trigger */}
                    <div className="pt-3 border-t border-line flex justify-end">
                      <Button size="sm" onClick={() => handleOpenDecisionModal(req)}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t("beneficiaries.committee_action")}</span>
                      </Button>
                    </div>
                  </SurfaceCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DRAWER 1: Register New Beneficiary */}
      <Drawer
        open={disburseModal !== null}
        onClose={() => setDisburseModal(null)}
        title={tr("تأكيد صرف الدفعة وترحيل القيد", "Confirm Disbursement & GL Posting")}
        description={
          disburseModal
            ? tr(
                `الدفعة #${disburseModal.installment_number} بمبلغ ${disburseModal.amount.toLocaleString()} ر.س`,
                `Installment #${disburseModal.installment_number} — ${disburseModal.amount.toLocaleString()} SAR`
              )
            : undefined
        }
        className="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setDisburseModal(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="accent"
              disabled={!disburseModal || disbursingId === disburseModal?.id}
              onClick={() =>
                disburseModal &&
                handleDisburseInstallment(
                  disburseModal.id,
                  disburseModal.payment_method,
                  disburseModal.reference_number
                )
              }
            >
              {disbursingId === disburseModal?.id
                ? t("common.loading")
                : tr("تأكيد الصرف والترحيل", "Confirm & Post")}
            </Button>
          </div>
        }
      >
        {disburseModal && (
          <div className="space-y-4">
            <Field label={tr("طريقة الصرف", "Payment method")} required>
              <Select
                value={disburseModal.payment_method}
                onChange={(e) =>
                  setDisburseModal({ ...disburseModal, payment_method: e.target.value })
                }
              >
                <option value="bank_transfer">{tr("تحويل بنكي (سريع)", "Bank transfer (SARIE)")}</option>
                <option value="cash">{tr("نقدي", "Cash")}</option>
                <option value="check">{tr("شيك", "Check")}</option>
              </Select>
            </Field>
            <Field label={tr("مرجع الحوالة / الشيك (اختياري)", "Transfer / Check reference (optional)")}>
              <Input
                type="text"
                dir="ltr"
                className="font-mono text-start"
                value={disburseModal.reference_number}
                onChange={(e) =>
                  setDisburseModal({ ...disburseModal, reference_number: e.target.value })
                }
              />
            </Field>
          </div>
        )}
      </Drawer>

      <Drawer
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={t("beneficiaries.add_beneficiary_title")}
        description={tr("نموذج تسجيل مستفيد شامل (مطابق لنموذج بوابة المستفيدين).", "Comprehensive beneficiary registration form.")}
        className="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="add-beneficiary-form"
              disabled={submittingBeneficiary}
            >
              {submittingBeneficiary ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id="add-beneficiary-form" noValidate onSubmit={handleCreateBeneficiary} className="space-y-4 text-xs">
          {/* Auto Application Info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-control bg-surface-muted border border-line">
            <div>
              <span className="text-[11px] text-ink-muted block">{tr("رقم الطلب", "Application No.")}</span>
              <span className="font-mono font-semibold text-brand">{tr("يُصدر تلقائياً", "Auto-generated")}</span>
            </div>
            <div>
              <span className="text-[11px] text-ink-muted block">{tr("تاريخ التقديم (هجري)", "Hijri Date")}</span>
              <span className="font-semibold text-ink">
                {formatRiyadhHijri()}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-ink-muted block">{tr("تاريخ التقديم (ميلادي)", "Gregorian Date")}</span>
              <span className="font-semibold text-ink">
                {formatRiyadhGregorian()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("beneficiaries.name")} required>
              <Input
                type="text"
                required
                value={formData.full_name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    full_name: e.target.value,
                    applicant_name: formData.applicant_name || e.target.value,
                  })
                }
              />
            </Field>
            <Field label={`${createIdMeta.label} (${createIdMeta.hint})`} required>
              <Input
                type="text"
                required
                dir="ltr"
                inputMode="numeric"
                maxLength={10}
                className="font-mono text-start"
                value={formData.national_id}
                onChange={(e) => {
                  const val = normalizeDigits(e.target.value).slice(0, 10);
                  setFormData({ ...formData, national_id: val });
                  void checkNationalIdLive(val);
                }}
              />
              {formData.national_id && createIdCheck.error ? (
                <p className="text-2xs font-semibold mt-1 text-rose-700">{createIdCheck.error}</p>
              ) : idCheckMsg ? (
                <p
                  className={`text-2xs font-semibold mt-1 ${
                    idCheckMsg.type === "error"
                      ? "text-rose-700"
                      : idCheckMsg.type === "warn"
                      ? "text-amber-700"
                      : "text-emerald-700"
                  }`}
                >
                  {idCheckMsg.text}
                </p>
              ) : null}
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={tr("تاريخ الميلاد", "Birth Date")} required>
              <Input
                type="date"
                required
                className="font-mono"
                value={formData.birth_date || ""}
                onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })}
              />
            </Field>
            <Field label={tr("الجنسية", "Nationality")} required>
              <Select
                required
                value={formData.nationality || "المملكة العربية السعودية"}
                onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
              >
                {COUNTRIES_AR.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label={tr("مسجل في الضمان الاجتماعي؟", "Social Security?")} required>
              <Select
                required
                value={
                  formData.is_social_security_registered === true
                    ? "yes"
                    : formData.is_social_security_registered === false
                    ? "no"
                    : String(formData.is_social_security_registered || "")
                }
                onChange={(e) => setFormData({ ...formData, is_social_security_registered: e.target.value as any })}
              >
                <option value="">{tr("اختر…", "Select...")}</option>
                <option value="yes">{tr("نعم", "Yes")}</option>
                <option value="no">{tr("لا", "No")}</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={tr("البريد الإلكتروني (لرمز التحقق)", "Email (for OTP)")} required>
              <Input
                type="email"
                required
                dir="ltr"
                className="font-mono text-start"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </Field>
            <Field label={tr("الجوال الأساسي (10 أرقام)", "Primary Phone")} required>
              <PhoneInput
                required
                value={formData.phone}
                onChange={(val) => setFormData({ ...formData, phone: val })}
              />
            </Field>
            <Field label={tr("جوال بديل (اختياري)", "Secondary Phone (Optional)")}>
              <PhoneInput
                value={formData.secondary_phone || ""}
                onChange={(val) => setFormData({ ...formData, secondary_phone: val })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label={t("beneficiaries.marital_status")} required>
              <Select
                required
                value={formData.marital_status}
                onChange={(e) => {
                  const ms = e.target.value;
                  const total = Math.max(1, 1 + (formData.sons_count || 0) + (formData.daughters_count || 0) + (ms === "married" ? 1 : 0));
                  setFormData({ ...formData, marital_status: ms, family_members_count: total });
                }}
              >
                <option value="">{tr("اختر…", "Select...")}</option>
                <option value="married">{t("beneficiaries.marital_married")}</option>
                <option value="single">{t("beneficiaries.marital_single")}</option>
                <option value="widowed">{t("beneficiaries.marital_widowed")}</option>
                <option value="divorced">{t("beneficiaries.marital_divorced")}</option>
              </Select>
            </Field>
            <Field label={tr("عدد الأولاد", "Sons")}>
              <Input
                type="number"
                min={0}
                className="font-mono"
                value={formData.sons_count ?? 0}
                onChange={(e) => {
                  const sons = Math.max(0, parseInt(e.target.value, 10) || 0);
                  const total = Math.max(1, 1 + sons + (formData.daughters_count || 0) + (formData.marital_status === "married" ? 1 : 0));
                  setFormData({ ...formData, sons_count: sons, family_members_count: total });
                }}
              />
            </Field>
            <Field label={tr("عدد البنات", "Daughters")}>
              <Input
                type="number"
                min={0}
                className="font-mono"
                value={formData.daughters_count ?? 0}
                onChange={(e) => {
                  const daughters = Math.max(0, parseInt(e.target.value, 10) || 0);
                  const total = Math.max(1, 1 + (formData.sons_count || 0) + daughters + (formData.marital_status === "married" ? 1 : 0));
                  setFormData({ ...formData, daughters_count: daughters, family_members_count: total });
                }}
              />
            </Field>
            <Field label={tr("إجمالي الأسرة (تلقائي)", "Total Family")}>
              <Input
                readOnly
                className="font-mono font-bold text-brand bg-surface-muted"
                value={formData.family_members_count}
              />
            </Field>
          </div>

          {/* Family Members Rows Immediately After Marital Status & Sons/Daughters */}
          <div className="p-3 rounded-control bg-surface-muted/60 border border-line space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-ink block">
                  {tr("تفاصيل أفراد الأسرة / التابعين", "Family Members / Dependents")} ({createDependents.length}
                  {createExpectedDeps > 0 ? ` / ${createExpectedDeps}` : ""})
                </span>
                <span className="text-[11px] text-ink-muted">
                  {tr("تتولّد الصفوف تلقائياً حسب الأعداد أعلاه، واسم كل فرد إلزامي.", "Rows auto-generate from counts above; every name is required.")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCreateDependents((prev) => [...prev, { full_name: "", relationship: "other", national_id: "" }])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-control bg-surface border border-line text-brand font-semibold hover:bg-line/40 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{tr("إضافة تابع", "Add Member")}</span>
              </button>
            </div>
            {createDependents.map((dep, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  required
                  placeholder={tr(`الاسم الكامل للفرد #${idx + 1} *`, `Full name #${idx + 1} *`)}
                  value={dep.full_name}
                  onChange={(e) => {
                    const next = [...createDependents];
                    next[idx] = { ...next[idx], full_name: e.target.value };
                    setCreateDependents(next);
                  }}
                  className="sm:col-span-5 px-2.5 py-1.5 rounded-control border border-line bg-surface"
                />
                <select
                  value={dep.relationship}
                  onChange={(e) => {
                    const next = [...createDependents];
                    next[idx] = { ...next[idx], relationship: e.target.value };
                    setCreateDependents(next);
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
                  placeholder={tr("الهوية (اختياري)", "ID (optional)")}
                  value={dep.national_id}
                  onChange={(e) => {
                    const next = [...createDependents];
                    next[idx] = { ...next[idx], national_id: normalizeDigits(e.target.value).slice(0, 10) };
                    setCreateDependents(next);
                  }}
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-control border border-line bg-surface font-mono text-end"
                />
                <button
                  type="button"
                  disabled={idx < createExpectedDeps}
                  onClick={() => setCreateDependents((prev) => prev.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 p-1.5 text-danger hover:bg-danger-soft rounded-control flex justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                  aria-label="حذف"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <div className="sm:col-span-12 flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-control border border-dashed border-line bg-surface text-[11px] text-ink-soft hover:border-brand cursor-pointer">
                    <span>
                      {createDepDocs[idx]
                        ? `هوية مرفقة: ${createDepDocs[idx]?.name}`
                        : tr(`إرفاق هوية الفرد #${idx + 1} (اختياري)`, `Attach member #${idx + 1} ID (optional)`)}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setCreateDepDocs((prev) => ({ ...prev, [idx]: f }));
                      }}
                      className="hidden"
                    />
                  </label>
                  {createDepDocs[idx] && (
                    <button
                      type="button"
                      onClick={() => setCreateDepDocs((prev) => ({ ...prev, [idx]: null }))}
                      className="text-[11px] text-danger hover:underline cursor-pointer"
                    >
                      {tr("إزالة", "Remove")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={tr("المدينة", "City")} required>
              <CitySelect
                required
                value={formData.city || ""}
                onChange={(val) => setFormData({ ...formData, city: val, district: "" })}
              />
            </Field>
            <Field label={tr("الحي (تابع للمدينة)", "District")} required>
              <SearchableSelect
                options={getReferenceOptions("district", formData.city || undefined, "name_ar")}
                value={formData.district || ""}
                onChange={(val) => setFormData({ ...formData, district: val })}
                placeholder={tr("اختر الحي...", "Select district...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("district", name, formData.city || undefined, "name_ar")}
              />
            </Field>
            <Field label={tr("الشارع", "Street")} required>
              <Input
                required
                value={formData.street || ""}
                onChange={(e) => setFormData({ ...formData, street: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("رقم المبنى", "Building No.")}>
              <Input
                className="font-mono"
                value={formData.building_number || ""}
                onChange={(e) => setFormData({ ...formData, building_number: e.target.value })}
              />
            </Field>
            <Field label={tr("معلم قريب", "Nearby Landmark")}>
              <Input
                value={formData.nearby_landmark || ""}
                onChange={(e) => setFormData({ ...formData, nearby_landmark: e.target.value })}
              />
            </Field>
          </div>

          <LocationPinPicker
            lat={formData.location_lat ?? null}
            lng={formData.location_lng ?? null}
            city={formData.city || ""}
            onChange={(lat, lng) => setFormData((prev) => ({ ...prev, location_lat: lat, location_lng: lng }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={tr("نوع السكن", "Housing Type")} required>
              <Select
                required
                value={formData.housing_type || ""}
                onChange={(e) => setFormData({ ...formData, housing_type: e.target.value })}
              >
                <option value="">{tr("اختر…", "Select...")}</option>
                <option value="owned">{tr("ملك", "Owned")}</option>
                <option value="rented">{tr("إيجار", "Rented")}</option>
                <option value="with_relatives">{tr("عند أقارب", "With Relatives")}</option>
                <option value="other">{tr("أخرى", "Other")}</option>
              </Select>
            </Field>
            <Field label={`${t("beneficiaries.monthly_income")} (${t("common.sar")})`} required>
              <Input
                type="number"
                min={0}
                required
                className="font-mono"
                value={(formData.monthly_income as any) ?? ""}
                onChange={(e) => setFormData({ ...formData, monthly_income: e.target.value as any })}
              />
            </Field>
            <Field label={`${tr("قيمة الإيجار الشهري", "Monthly Rent")} (${t("common.sar")})`}>
              <Input
                type="number"
                min={0}
                className="font-mono"
                value={(formData.monthly_rent_amount as any) ?? ""}
                onChange={(e) => {
                  const raw = e.target.value;
                  const rent = parseFloat(raw) || 0;
                  setFormData({ ...formData, monthly_rent_amount: raw as any, monthly_expenses: rent });
                }}
              />
            </Field>
          </div>

          {formData.housing_type === "other" && (
            <Field label={tr("توضيح نوع السكن", "Housing Details")} required>
              <Input
                required
                value={formData.housing_other_details || ""}
                onChange={(e) => setFormData({ ...formData, housing_other_details: e.target.value })}
              />
            </Field>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("نوع المساعدة المطلوبة", "Requested Aid Type")} required>
              <Select
                required
                value={formData.requested_aid_type || ""}
                onChange={(e) => setFormData({ ...formData, requested_aid_type: e.target.value })}
              >
                <option value="">{tr("اختر…", "Select...")}</option>
                <option value="food_basket">{tr("سلة غذائية", "Food Basket")}</option>
                <option value="financial_cash">{tr("مساعدة مالية", "Financial Aid")}</option>
                <option value="rent_relief">{tr("دعم إيجار وسكن", "Rent Relief")}</option>
                <option value="medical_support">{tr("دعم علاجي", "Medical Support")}</option>
                <option value="educational">{tr("دعم تعليمي", "Educational")}</option>
                <option value="emergency">{tr("مساعدة طارئة", "Emergency")}</option>
                <option value="other">{tr("أخرى", "Other")}</option>
              </Select>
            </Field>
            <Field label={t("beneficiaries.category")}>
              <Select
                value={formData.social_status_category}
                onChange={(e) => setFormData({ ...formData, social_status_category: e.target.value })}
              >
                <option value="impoverished">{t("beneficiaries.cat_impoverished")}</option>
                <option value="orphans">{t("beneficiaries.cat_orphans")}</option>
                <option value="widows">{t("beneficiaries.cat_widows")}</option>
                <option value="special_needs">{t("beneficiaries.cat_special_needs")}</option>
                <option value="chronic_illness">{t("beneficiaries.cat_chronic_illness")}</option>
              </Select>
            </Field>
            <Field label={tr("الحالة الصحية للأسرة", "Family Health Status")} className="sm:col-span-2">
              <SearchableSelect
                options={getReferenceOptions("health_status", undefined, "name_ar")}
                value={(formData as any).health_status || ""}
                onChange={(val) => setFormData({ ...formData, ...({ health_status: val } as any) })}
                placeholder={tr("اختر الحالة الصحية...", "Select health status...")}
                isAr={isAr}
                onQuickCreate={(name) => quickCreateReference("health_status", name, undefined, "name_ar")}
              />
            </Field>
          </div>

          {formData.requested_aid_type === "other" && (
            <Field label={tr("توضيح المساعدة المطلوبة", "Requested Aid Details")} required>
              <Input
                required
                value={formData.requested_aid_other_details || ""}
                onChange={(e) => setFormData({ ...formData, requested_aid_other_details: e.target.value })}
              />
            </Field>
          )}

          <div className="space-y-2.5">
            <p className="font-semibold text-ink">{tr("المستندات المرفقة", "Categorized Documents")}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <DocumentUploadBox
                label={tr("صورة الهوية الوطنية / الإقامة", "National ID / Iqama")}
                required
                files={createDocs.national_id}
                onChange={(files) => setCreateDocs((prev) => ({ ...prev, national_id: files }))}
              />
              <DocumentUploadBox
                label={tr("عقد الإيجار (اختياري)", "Lease Contract (optional)")}
                required={false}
                files={createDocs.lease_contract}
                onChange={(files) => setCreateDocs((prev) => ({ ...prev, lease_contract: files }))}
              />
              <DocumentUploadBox
                label={tr("تقرير طبي", "Medical Report")}
                files={createDocs.medical_report}
                onChange={(files) => setCreateDocs((prev) => ({ ...prev, medical_report: files }))}
              />
              <DocumentUploadBox
                label={tr("مستندات أخرى", "Other Documents")}
                files={createDocs.other}
                onChange={(files) => setCreateDocs((prev) => ({ ...prev, other: files }))}
              />
            </div>
          </div>

          {createErrorSummary.length > 0 ? (
            <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
              <p className="font-bold">
                {tr(`يرجى تصحيح الأخطاء التالية (${createErrorSummary.length}):`, `Please fix the following errors (${createErrorSummary.length}):`)}
              </p>
              <ul className="list-disc ps-5 space-y-0.5 text-[11px]">
                {createErrorSummary.map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          ) : createError ? (
            <div className="p-2.5 rounded-control bg-danger-soft border border-danger/25 text-danger text-xs font-medium">
              {createError}
            </div>
          ) : null}

          <div className="p-3 rounded-control bg-surface-muted border border-line space-y-3">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={Boolean(formData.declaration_accepted)}
                onChange={(e) => setFormData({ ...formData, declaration_accepted: e.target.checked })}
                className="mt-0.5 w-4 h-4 accent-brand shrink-0"
              />
              <span className="text-xs text-ink leading-relaxed font-medium">
                {tr(
                  "إقرار إلزامي بصحة البيانات المرفقة والالتزام بإبلاغ الجهة بأي تغييرات وتحمل المسؤولية النظامية. *",
                  "Mandatory declaration of data accuracy and commitment to notify the organization of any changes. *"
                )}
              </span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={tr("اسم مقدم الطلب", "Applicant Name")} required>
                <Input
                  required
                  value={formData.applicant_name || formData.full_name}
                  onChange={(e) => setFormData({ ...formData, applicant_name: e.target.value })}
                />
              </Field>
              <Field label={tr("تاريخ الاستلام (تلقائي)", "Received Date (Auto)")}>
                <Input
                  readOnly
                  className="bg-surface text-ink-muted"
                  value={`${formatRiyadhHijri()} — ${formatRiyadhGregorian()}`}
                />
              </Field>
            </div>
            <SignaturePad
              value={formData.applicant_signature || ""}
              onChange={(sig) => setFormData((prev) => ({ ...prev, applicant_signature: sig }))}
            />
          </div>
        </form>
      </Drawer>

      {/* DRAWER 2: Edit Beneficiary */}
      <Drawer
        open={editingBeneficiary !== null}
        onClose={() => setEditingBeneficiary(null)}
        title={tr("تعديل بيانات المستفيد", "Edit beneficiary")}
        description={editingBeneficiary?.file_number}
        className="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingBeneficiary(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="edit-beneficiary-form"
              disabled={submittingEditBeneficiary}
            >
              {submittingEditBeneficiary ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id="edit-beneficiary-form" onSubmit={handleUpdateBeneficiary} className="space-y-4">
          {editError && (
            <div className="p-3 rounded-control bg-danger-soft border border-danger/25 text-danger text-xs font-medium">
              {editError}
            </div>
          )}
          <Field label={t("beneficiaries.name")} required>
            <Input
              type="text"
              required
              value={editFormData.full_name}
              onChange={(e) => setEditFormData({ ...editFormData, full_name: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t("beneficiaries.national_id")} required>
              <Input
                type="text"
                required
                dir="ltr"
                className="font-mono text-start"
                value={editFormData.national_id}
                onChange={(e) => setEditFormData({ ...editFormData, national_id: e.target.value })}
              />
            </Field>
            <Field label={tr("البريد الإلكتروني", "Email")}>
              <Input
                type="email"
                dir="ltr"
                className="font-mono text-start"
                value={editFormData.email || ""}
                onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
              />
            </Field>
            <Field label={t("beneficiaries.phone")} required>
              <PhoneInput
                required
                value={editFormData.phone}
                onChange={(val) => setEditFormData({ ...editFormData, phone: val })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr("المدينة", "City")}>
              <CitySelect
                value={(editFormData as any).city || ""}
                onChange={(val) => setEditFormData({ ...editFormData, ...({ city: val } as any) })}
              />
            </Field>
            <Field label={tr("نوع السكن", "Housing Type")}>
              <Select
                value={(editFormData as any).housing_type || "rented"}
                onChange={(e) => setEditFormData({ ...editFormData, ...({ housing_type: e.target.value } as any) })}
              >
                <option value="rented">{tr("إيجار", "Rented")}</option>
                <option value="owned">{tr("ملك", "Owned")}</option>
                <option value="charity">{tr("سكن خيري", "Charity Housing")}</option>
                <option value="other">{tr("أخرى", "Other")}</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t("beneficiaries.marital_status")}>
              <Select
                value={editFormData.marital_status}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, marital_status: e.target.value })
                }
              >
                <option value="married">{t("beneficiaries.marital_married")}</option>
                <option value="single">{t("beneficiaries.marital_single")}</option>
                <option value="widowed">{t("beneficiaries.marital_widowed")}</option>
                <option value="divorced">{t("beneficiaries.marital_divorced")}</option>
              </Select>
            </Field>

            <Field label={t("beneficiaries.family_count")} required>
              <Input
                type="number"
                min={1}
                required
                className="font-mono"
                value={editFormData.family_members_count}
                onChange={(e) =>
                  setEditFormData({
                    ...editFormData,
                    family_members_count: parseInt(e.target.value, 10) || 1,
                  })
                }
              />
            </Field>

            <Field label={t("common.status")}>
              <Select
                value={editFormData.status}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
              >
                <option value="pending_verification">{tr("قيد التحقق", "Pending Verification")}</option>
                <option value="active">{tr("مفعّل", "Active")}</option>
                <option value="missing_documents">{tr("ناقص مستندات", "Missing Docs")}</option>
                <option value="rejected">{tr("مرفوض", "Rejected")}</option>
                <option value="suspended">{tr("موقوف", "Suspended")}</option>
                <option value="archived">{tr("مؤرشف", "Archived")}</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={`${t("beneficiaries.monthly_income")} (${t("common.sar")})`} required>
              <Input
                type="number"
                min={0}
                required
                className="font-mono"
                value={editFormData.monthly_income}
                onChange={(e) =>
                  setEditFormData({
                    ...editFormData,
                    monthly_income: parseFloat(e.target.value) || 0,
                  })
                }
              />
            </Field>
            <Field label={`${t("beneficiaries.monthly_expenses")} (${t("common.sar")})`} required>
              <Input
                type="number"
                min={0}
                required
                className="font-mono"
                value={editFormData.monthly_expenses}
                onChange={(e) =>
                  setEditFormData({
                    ...editFormData,
                    monthly_expenses: parseFloat(e.target.value) || 0,
                  })
                }
              />
            </Field>
          </div>

          <Field label={t("beneficiaries.category")}>
            <Select
              value={editFormData.social_status_category}
              onChange={(e) =>
                setEditFormData({ ...editFormData, social_status_category: e.target.value })
              }
            >
              <option value="impoverished">{t("beneficiaries.cat_impoverished")}</option>
              <option value="orphans">{t("beneficiaries.cat_orphans")}</option>
              <option value="widows">{t("beneficiaries.cat_widows")}</option>
              <option value="special_needs">{t("beneficiaries.cat_special_needs")}</option>
              <option value="chronic_illness">{t("beneficiaries.cat_chronic_illness")}</option>
            </Select>
          </Field>
        </form>
      </Drawer>

      {/* DRAWER 3: Aid Committee Decision Session */}
      <Drawer
        open={selectedAidRequest !== null}
        onClose={() => setSelectedAidRequest(null)}
        title={t("beneficiaries.decision_modal_title")}
        description={
          selectedAidRequest
            ? `${selectedAidRequest.request_number} — ${selectedAidRequest.beneficiary?.full_name ?? ""}`
            : undefined
        }
        className="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setSelectedAidRequest(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="aid-decision-form"
              disabled={submittingDecision}
            >
              {submittingDecision ? t("common.loading") : t("common.confirm")}
            </Button>
          </div>
        }
      >
        {selectedAidRequest && (
          <form id="aid-decision-form" onSubmit={handleSubmitDecision} className="space-y-4">
            <Field label={t("beneficiaries.decision_type")}>
              <Select
                value={decisionForm.decision_type}
                onChange={(e) => {
                  const dType = e.target.value;
                  let amount = selectedAidRequest.requested_amount;
                  if (dType === "rejection") amount = 0;
                  else if (dType === "partial_approval") amount = Math.round(amount * 0.75);
                  setDecisionForm({
                    ...decisionForm,
                    decision_type: dType,
                    approved_amount: amount,
                  });
                }}
              >
                <option value="full_approval">{t("beneficiaries.dec_full_approval")}</option>
                <option value="partial_approval">{t("beneficiaries.dec_partial_approval")}</option>
                <option value="rejection">{t("beneficiaries.dec_rejection")}</option>
                <option value="deferred">{t("beneficiaries.dec_deferred")}</option>
              </Select>
            </Field>

            <Field label={`${t("beneficiaries.approved_amount")} (${t("common.sar")})`} required>
              <Input
                type="number"
                min={0}
                required
                disabled={decisionForm.decision_type === "rejection"}
                className="font-mono font-bold"
                value={decisionForm.approved_amount}
                onChange={(e) =>
                  setDecisionForm({
                    ...decisionForm,
                    approved_amount: parseFloat(e.target.value) || 0,
                  })
                }
              />
            </Field>

            <Field label={tr("عدد دفعات الصرف", "Disbursement installments")}>
              <Input
                type="number"
                min={1}
                max={12}
                disabled={decisionForm.decision_type === "rejection"}
                className="font-mono"
                value={decisionForm.installments_count}
                onChange={(e) =>
                  setDecisionForm({
                    ...decisionForm,
                    installments_count: Math.max(1, Math.min(12, parseInt(e.target.value, 10) || 1)),
                  })
                }
              />
            </Field>

            <Field label={t("beneficiaries.decision_date")} required>
              <Input
                type="date"
                required
                className="font-mono"
                value={decisionForm.decision_date}
                onChange={(e) =>
                  setDecisionForm({ ...decisionForm, decision_date: e.target.value })
                }
              />
            </Field>

            <Field label={t("beneficiaries.decision_notes")}>
              <Textarea
                rows={3}
                value={decisionForm.notes}
                onChange={(e) => setDecisionForm({ ...decisionForm, notes: e.target.value })}
              />
            </Field>
          </form>
        )}
      </Drawer>

      {/* DRAWER 4: SARIE Banking Batch Payouts */}
      <Drawer
        open={sarieModalData !== null}
        onClose={() => setSarieModalData(null)}
        title={t("sarie.modal_title")}
        description={t("sarie.modal_desc")}
        className="max-w-2xl"
        footer={
          sarieModalData ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-2xs font-mono text-ink-muted">
                {sarieModalData.filename || "SARIE_PAYOUTS.txt"}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => setSarieModalData(null)}>
                  {t("common.cancel")}
                </Button>
                <Button variant="accent" onClick={handleDownloadSarieFile}>
                  <Download className="w-4 h-4" />
                  <span>{t("sarie.download_btn")}</span>
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {sarieModalData && (
          <div className="space-y-4">
            {/* Batch Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-control bg-surface-muted border border-line">
                <span className="text-2xs text-ink-muted block mb-0.5">
                  {t("sarie.batch_ref")}
                </span>
                <span className="text-sm font-mono font-bold text-ink">
                  {sarieModalData.batch_reference}
                </span>
              </div>
              <div className="p-3 rounded-control bg-surface-muted border border-line">
                <span className="text-2xs text-ink-muted block mb-0.5">
                  {t("sarie.total_beneficiaries")}
                </span>
                <span className="text-sm font-mono font-bold text-ink tabular-nums">
                  {sarieModalData.summary.total_beneficiaries}
                </span>
              </div>
              <div className="p-3 rounded-control bg-success-soft border border-success/20">
                <span className="text-2xs text-success block mb-0.5">
                  {t("sarie.total_disbursement")}
                </span>
                <span className="text-sm font-mono font-bold text-success tabular-nums">
                  {Number(sarieModalData.summary.total_amount).toLocaleString()} {t("common.sar")}
                </span>
              </div>
            </div>

            {/* Beneficiaries Payouts Table */}
            <div className="border border-line rounded-card overflow-hidden">
              <div className="bg-surface-muted px-4 py-2.5 border-b border-line text-ink-soft font-semibold text-xs">
                {t("beneficiaries.tab_directory")}
              </div>
              <div className="max-h-56 overflow-y-auto overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead className="bg-surface-muted/60 text-ink-muted border-b border-line">
                    <tr>
                      <th className="py-2 px-3 text-start">#</th>
                      <th className="py-2 px-3 text-start">{t("beneficiaries.name")}</th>
                      <th className="py-2 px-3 text-start">{t("sarie.bank_name")}</th>
                      <th className="py-2 px-3 text-start">{t("sarie.iban")}</th>
                      <th className="py-2 px-3 text-end">{t("common.amount")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {sarieModalData.records.map((rec) => (
                      <tr key={rec.sequence} className="hover:bg-surface-muted/50">
                        <td className="py-2 px-3 font-mono text-ink-muted tabular-nums">
                          {rec.sequence}
                        </td>
                        <td className="py-2 px-3 font-medium text-ink">
                          {rec.beneficiary_name}
                        </td>
                        <td className="py-2 px-3 text-ink-soft">{rec.bank_name}</td>
                        <td className="py-2 px-3 font-mono text-ink-muted" dir="ltr">
                          {rec.iban}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-success text-end tabular-nums">
                          {Number(rec.amount).toLocaleString()} {t("common.sar")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Raw File Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-soft">
                  {t("sarie.modal_title")} (.txt)
                </span>
                <Button variant="ghost" size="sm" onClick={handleCopySarie}>
                  {copiedSarie ? (
                    <Check className="w-3.5 h-3.5 text-success" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t("sarie.copy_content")}</span>
                </Button>
              </div>
              <pre
                dir="ltr"
                className="p-3 rounded-control bg-night text-white/90 font-mono text-2xs overflow-x-auto whitespace-pre leading-relaxed border border-night-soft"
              >
                {sarieModalData.sarie_file_content}
              </pre>
            </div>
          </div>
        )}
      </Drawer>

      <BeneficiaryProfileDrawer
        beneficiaryId={profileBeneficiaryId}
        isAr={isAr}
        readOnly={!canEditBeneficiary}
        onClose={() => setProfileBeneficiaryId(null)}
        onUpdated={() => void fetchData()}
      />
    </div>
  );
}
