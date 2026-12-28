"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import { formatArabicDateTime, todayRiyadhIso, toRiyadhIsoDate } from "../../lib/formatDate";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { Tabs, type TabItem } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { OrgLogo } from "../ui/OrgLogo";
import { HelpTip } from "../ui/HelpTip";
import { EditablePermissionMatrix, type RolePermissionEntry } from "./EditablePermissionMatrix";
import { BeneficiaryPortalSettingsCard } from "./BeneficiaryPortalSettingsCard";
import { EmailDeliveryLogPanel } from "./EmailDeliveryLogPanel";
import { ReferenceListsPanel } from "./ReferenceListsPanel";
import { useMasterData } from "../../hooks/useMasterData";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { maskPhone } from "../../lib/masking";
import { cn } from "../../lib/cn";
import {
  Settings as SettingsIcon,
  Building2,
  ShieldCheck,
  Users,
  RefreshCw,
  Plus,
  FileText,
  Globe,
  CheckCircle2,
  Clock,
  Save,
  UserCheck,
  Lock,
  Mail,
  Upload,
  Trash2,
  AlertCircle,
  ListFilter,
} from "lucide-react";

type SettingsTab = "profile" | "portal" | "subscription" | "references" | "email-logs" | "transparency" | "users";

type DocumentType =
  | "annual_report"
  | "financial_audit"
  | "bylaws"
  | "board_formation"
  | "ncnp_license";

type UserRole = string;

interface TenantData {
  id: number;
  ngo_name: string;
  license_number: string;
  domain_subdomain: string | null;
  portal_logo_url?: string | null;
  national_address: string | null;
  tax_number: string | null;
  subscription_status: string;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  is_activated: boolean;
  notes: string | null;
}

interface UserItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  user_type: string;
  is_active: boolean;
  must_change_password?: boolean;
  invite_status?: "sent" | "failed" | "none";
  invite_error?: string | null;
  invite_sent_at?: string | null;
  invite_delivered_at?: string | null;
  invite_accepted_at?: string | null;
  created_at: string;
}

interface DisclosureItem {
  id: number;
  title: string;
  document_type: string;
  year: number | null;
  file_url: string | null;
  published_date: string;
  is_public: boolean;
  description: string | null;
}

interface PermissionRow {
  role: string;
  label: string;
  accounting: string;
  beneficiaries: string;
  hr: string;
  governance: string;
  audit: string;
  settings: string;
}

interface SettingsResponse {
  tenant: TenantData;
  users: UserItem[];
  disclosures: DisclosureItem[];
  permission_matrix?: PermissionRow[];
  role_permissions?: RolePermissionEntry[];
  subscription_summary: {
    status: string;
    is_activated: boolean;
    plan_name?: string;
    agreed_amount_sar?: number | null;
    contract_number?: string | null;
    contract_total_sar?: number;
    paid_sar?: number;
    remaining_sar?: number;
    start_date: string | null;
    end_date: string | null;
    days_remaining: number;
    renewal_alert?: boolean;
    fiscal_lock_date?: string | null;
  };
}

interface ProfileFormState {
  ngo_name: string;
  national_address: string;
  tax_number: string;
  domain_subdomain: string;
  notes: string;
}

interface DocFormState {
  title: string;
  document_type: DocumentType;
  year: number;
  file_url: string;
  published_date: string;
  is_public: boolean;
  description: string;
}

interface UserFormState {
  name: string;
  email: string;
  phone: string;
  national_id: string;
  user_type: UserRole;
  password: string;
  send_invite: boolean;
  must_change_password: boolean;
}

const DOC_TYPE_TONES: Record<DocumentType, NonNullable<BadgeProps["tone"]>> = {
  annual_report: "success",
  financial_audit: "info",
  bylaws: "brand",
  board_formation: "warning",
  ncnp_license: "brand",
};

const KNOWN_ROLES: ReadonlySet<string> = new Set<UserRole>([
  "admin",
  "distributor",
  "accountant",
  "auditor",
  "employee",
  "researcher",
  "board_member",
]);

function createInitialDocForm(): DocFormState {
  return {
    title: "",
    document_type: "annual_report",
    year: new Date().getFullYear(),
    file_url: "/reports/document.pdf",
    published_date: todayRiyadhIso(),
    is_public: true,
    description: "",
  };
}

function createInitialUserForm(): UserFormState {
  return {
    name: "",
    email: "",
    phone: "",
    national_id: "",
    user_type: "accountant",
    password: "",
    send_invite: true,
    must_change_password: true,
  };
}

export function SettingsView({ initialTab = "profile" }: { initialTab?: SettingsTab } = {}) {
  const { locale, t } = useLanguage();
  const { refreshProfile } = useAuth();
  const { data: master } = useMasterData();
  const isAr = locale === "ar";
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoFeedback, setLogoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile Form
  const [profileForm, setProfileForm] = useState<ProfileFormState>({
    ngo_name: "",
    national_address: "",
    tax_number: "",
    domain_subdomain: "",
    notes: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedSuccess, setProfileSavedSuccess] = useState(false);

  // New Document Drawer
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [submittingDoc, setSubmittingDoc] = useState(false);
  const [docForm, setDocForm] = useState<DocFormState>(createInitialDocForm);

  // New User Drawer
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [submittingUser, setSubmittingUser] = useState(false);
  const [userFeedback, setUserFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [userForm, setUserForm] = useState<UserFormState>(createInitialUserForm);

  const applyResponse = useCallback((payload: SettingsResponse) => {
    setData(payload);
    setProfileForm({
      ngo_name: payload.tenant.ngo_name || "",
      national_address: payload.tenant.national_address || "",
      tax_number: payload.tenant.tax_number || "",
      domain_subdomain: payload.tenant.domain_subdomain || "",
      notes: payload.tenant.notes || "",
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("yumnan:tenant-updated", {
          detail: { portal_logo_url: payload.tenant.portal_logo_url ?? null },
        })
      );
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/settings");
      if (res && res.data) {
        applyResponse(res.data as SettingsResponse);
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
    } finally {
      setLoading(false);
    }
  }, [applyResponse]);

  useEffect(() => {
    let active = true;
    apiRequest("/tenant/settings")
      .then((res) => {
        if (active && res && res.data) {
          applyResponse(res.data as SettingsResponse);
        }
      })
      .catch((err) => {
        console.error("Failed to load settings:", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyResponse]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      await apiRequest("/tenant/settings/profile", {
        method: "POST",
        body: JSON.stringify(profileForm),
      });
      setProfileSavedSuccess(true);
      setTimeout(() => setProfileSavedSuccess(false), 3000);
      await fetchData();
      await refreshProfile();
    } catch (err) {
      console.error("Failed to update profile:", err);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setLogoFeedback({
        ok: false,
        text: isAr ? "الحد الأقصى لحجم الشعار 2 ميجابايت." : "Logo file size must not exceed 2 MB.",
      });
      e.target.value = "";
      return;
    }
    setLogoBusy(true);
    setLogoFeedback(null);
    try {
      const fd = new FormData();
      fd.append("logo", file);
      const res = await apiRequest<{
        success?: boolean;
        message?: string;
        portal_logo_url?: string | null;
        data?: { portal_logo_url?: string | null };
      }>("/tenant/settings/logo", { method: "POST", body: fd });
      const newUrl = res?.portal_logo_url ?? res?.data?.portal_logo_url ?? null;
      setData((prev) =>
        prev ? { ...prev, tenant: { ...prev.tenant, portal_logo_url: newUrl } } : prev
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("yumnan:tenant-updated", { detail: { portal_logo_url: newUrl } }));
      }
      setLogoFeedback({
        ok: true,
        text: res?.message || (isAr ? "تم تحديث شعار الجهة بنجاح." : "Logo updated."),
      });
      await fetchData();
      await refreshProfile();
    } catch (err: unknown) {
      setLogoFeedback({
        ok: false,
        text: err instanceof Error ? err.message : (isAr ? "تعذّر رفع الشعار." : "Failed to upload logo."),
      });
    } finally {
      setLogoBusy(false);
      e.target.value = "";
    }
  };

  const handleDeleteLogo = async () => {
    setLogoBusy(true);
    setLogoFeedback(null);
    try {
      const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/settings/logo", {
        method: "DELETE",
      });
      setData((prev) =>
        prev ? { ...prev, tenant: { ...prev.tenant, portal_logo_url: null } } : prev
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("yumnan:tenant-updated", { detail: { portal_logo_url: null } }));
      }
      setLogoFeedback({
        ok: true,
        text: res?.message || (isAr ? "تم حذف الشعار بنجاح." : "Logo removed."),
      });
      await fetchData();
      await refreshProfile();
    } catch (err: unknown) {
      setLogoFeedback({
        ok: false,
        text: err instanceof Error ? err.message : (isAr ? "تعذّر حذف الشعار." : "Failed to delete logo."),
      });
    } finally {
      setLogoBusy(false);
    }
  };

  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingDoc(true);
      await apiRequest("/tenant/settings/disclosures", {
        method: "POST",
        body: JSON.stringify(docForm),
      });
      setIsDocModalOpen(false);
      setDocForm(createInitialDocForm());
      await fetchData();
    } catch (err) {
      console.error("Failed to publish document:", err);
    } finally {
      setSubmittingDoc(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFeedback(null);
    try {
      setSubmittingUser(true);
      const res = await apiRequest<{
        success?: boolean;
        message?: string;
        invite_sent?: boolean;
        temporary_password?: string | null;
      }>("/tenant/settings/users", {
        method: "POST",
        body: JSON.stringify(userForm),
      });
      setIsUserModalOpen(false);
      setUserForm(createInitialUserForm());
      const extra = res?.temporary_password
        ? ` | ${isAr ? "كلمة المرور المؤقتة:" : "Temp password:"} ${res.temporary_password}`
        : "";
      setUserFeedback({
        ok: true,
        text: (res?.message || (isAr ? "تمت إضافة المستخدم بنجاح" : "User created")) + extra,
      });
      await fetchData();
    } catch (err: unknown) {
      setUserFeedback({
        ok: false,
        text: err instanceof Error ? err.message : (isAr ? "تعذّرت إضافة المستخدم" : "Failed to create user"),
      });
    } finally {
      setSubmittingUser(false);
    }
  };

  const getDocTypeBadge = (type: string) => {
    const isKnown = type in DOC_TYPE_TONES;
    const tone: NonNullable<BadgeProps["tone"]> = isKnown
      ? DOC_TYPE_TONES[type as DocumentType]
      : "neutral";
    const label = isKnown
      ? t(`settings.type_${type}`)
      : isAr
      ? "وثيقة إفصاح"
      : "Disclosure";
    return <Badge tone={tone}>{label}</Badge>;
  };

  const getRoleLabel = (role: string) => {
    const matrixEntry = data?.role_permissions?.find((rp) => rp.role === role);
    if (matrixEntry?.label && matrixEntry.label !== role) {
      return matrixEntry.label;
    }
    const builtInAr: Record<string, { ar: string; en: string }> = {
      admin: { ar: t("settings.role_admin"), en: "Admin" },
      distributor: { ar: "مسؤول التوزيع والتسليمات", en: "Distribution Officer" },
      accountant: { ar: "محاسب مالي", en: "Accountant" },
      auditor: { ar: "مدقق داخلي / مالي", en: "Auditor" },
      hr_manager: { ar: "مدير الموارد البشرية", en: "HR Manager" },
      fleet_officer: { ar: "مسؤول الأسطول والحركة", en: "Fleet Officer" },
      enterdata: { ar: "مدخل بيانات", en: "Data Entry" },
      employee: { ar: t("settings.role_employee"), en: "Employee" },
      researcher: { ar: t("settings.role_researcher"), en: "Social Researcher" },
      board_member: { ar: t("settings.role_board_member"), en: "Board Member" },
    };
    if (builtInAr[role]) {
      return isAr ? builtInAr[role].ar : builtInAr[role].en;
    }
    return isAr ? `دور مخصص (${role})` : role;
  };

  const getSubscriptionBadge = () => {
    const status = data?.subscription_summary.status?.toLowerCase();
    if (status === "active") {
      return <Badge tone="success">{isAr ? "نشط" : "Active"}</Badge>;
    }
    if (status === "trial") {
      return <Badge tone="info">{isAr ? "تجريبي" : "Trial"}</Badge>;
    }
    if (status === "expired") {
      return <Badge tone="danger">{isAr ? "منتهي" : "Expired"}</Badge>;
    }
    if (status === "suspended") {
      return <Badge tone="warning">{isAr ? "موقوف" : "Suspended"}</Badge>;
    }
    return data?.subscription_summary.is_activated ? (
      <Badge tone="success">{isAr ? "مفعل" : "Active"}</Badge>
    ) : (
      <Badge tone="neutral">{isAr ? "غير مفعل" : "Inactive"}</Badge>
    );
  };

  const tabs: TabItem<SettingsTab>[] = [
    { id: "profile", label: t("settings.tab_profile"), icon: Building2 },
    {
      id: "portal",
      label: isAr ? "بوابة المستفيدين وQR" : "Beneficiary Portal & QR",
      icon: Globe,
    },
    {
      id: "subscription",
      label: isAr ? "الاشتراك والعقد" : "Subscription",
      icon: ShieldCheck,
    },
    {
      id: "references",
      label: isAr ? "القوائم المرجعية" : "Reference Lists",
      icon: ListFilter,
    },
    {
      id: "email-logs",
      label: isAr ? "سجل إرسال البريد" : "Email Send Log",
      icon: Mail,
    },
    {
      id: "transparency",
      label: t("settings.tab_transparency"),
      icon: FileText,
      count: data?.disclosures.length,
    },
    {
      id: "users",
      label: t("settings.tab_users"),
      icon: Users,
      count: data?.users.length,
    },
  ];

  const disclosures = data?.disclosures ?? [];
  const users = data?.users ?? [];

  const isUsersMode = activeTab === "users";

  return (
    <div className="space-y-6">
      <PageHeader
        icon={isUsersMode ? <Users className="w-5 h-5" /> : <SettingsIcon className="w-5 h-5" />}
        title={
          isUsersMode
            ? isAr
              ? "المستخدمون والصلاحيات"
              : "Users & Permissions"
            : t("settings.title")
        }
        actions={
          <>
            {activeTab === "transparency" && (
              <Button onClick={() => setIsDocModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("settings.add_document")}</span>
              </Button>
            )}
            {activeTab === "users" && (
              <Button onClick={() => setIsUserModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("settings.add_user")}</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchData}
              aria-label={isAr ? "تحديث البيانات" : "Refresh data"}
              title={isAr ? "تحديث البيانات" : "Refresh data"}
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </Button>
          </>
        }
      />

      <Tabs items={tabs} value={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Profile */}
      {activeTab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <SurfaceCard className="lg:col-span-2 space-y-5">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-brand" />
              <h2 className="text-base font-bold text-ink">{t("settings.tab_profile")}</h2>
            </div>

            {profileSavedSuccess && (
              <div className="p-3 bg-success-soft border border-success/20 rounded-control text-success text-sm font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t("common.success")}</span>
              </div>
            )}

            {/* Organization Logo Uploader */}
            <div className="p-4 rounded-card bg-surface-muted border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <OrgLogo
                  logoUrl={data?.tenant.portal_logo_url}
                  name={profileForm.ngo_name || data?.tenant.ngo_name}
                  size="xl"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-ink">
                      {isAr ? "شعار الجمعية / الوقف" : "Organization Logo"}
                    </h3>
                    <HelpTip text="يظهر في اللوحة والبوابة والملصقات والمستندات. صورة حتى 2 ميجابايت." />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={logoBusy}
                  onClick={() => logoInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {logoBusy
                      ? isAr ? "جاري الحفظ..." : "Saving..."
                      : data?.tenant.portal_logo_url
                      ? isAr ? "استبدال الشعار" : "Replace"
                      : isAr ? "رفع الشعار" : "Upload Logo"}
                  </span>
                </Button>
                {data?.tenant.portal_logo_url && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={logoBusy}
                    onClick={handleDeleteLogo}
                    className="text-danger hover:text-danger border-danger/30 hover:bg-danger-soft"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isAr ? "حذف" : "Delete"}</span>
                  </Button>
                )}
              </div>
            </div>

            {logoFeedback && (
              <div
                className={cn(
                  "p-3 rounded-control border text-xs font-medium flex items-center gap-2",
                  logoFeedback.ok
                    ? "bg-success-soft border-success/20 text-success"
                    : "bg-danger-soft border-danger/20 text-danger"
                )}
              >
                {logoFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{logoFeedback.text}</span>
              </div>
            )}

            {loading && !data ? (
              <div className="space-y-4 animate-pulse" aria-busy="true" aria-label={isAr ? "جاري تحميل بيانات المنظمة" : "Loading organization data"}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="h-11 rounded-control bg-surface-muted" />
                  <div className="h-11 rounded-control bg-surface-muted" />
                  <div className="h-11 rounded-control bg-surface-muted" />
                  <div className="h-11 rounded-control bg-surface-muted" />
                </div>
                <div className="h-20 rounded-control bg-surface-muted" />
                <div className="flex justify-end pt-4 border-t border-line">
                  <Button type="button" disabled>
                    <Save className="w-4 h-4" />
                    <span>{t("common.loading")}</span>
                  </Button>
                </div>
              </div>
            ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={t("settings.ngo_name")} required>
                  <Input
                    type="text"
                    required
                    disabled={loading || !data || savingProfile}
                    value={profileForm.ngo_name}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, ngo_name: e.target.value })
                    }
                  />
                </Field>

                <Field label={t("settings.license_number")}>
                  <Input
                    type="text"
                    dir="ltr"
                    disabled
                    value={data?.tenant.license_number || ""}
                    className="font-mono cursor-not-allowed"
                  />
                </Field>

                <Field label={t("settings.tax_number")}>
                  <Input
                    type="text"
                    dir="ltr"
                    disabled={loading || !data || savingProfile}
                    value={profileForm.tax_number}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, tax_number: e.target.value })
                    }
                    className="font-mono"
                  />
                </Field>

                <Field
                  label={t("settings.subdomain")}
                  hint={isAr ? "معرّف قصير مثل: albir" : "Short slug e.g. albir"}
                >
                  <Input
                    type="text"
                    dir="ltr"
                    disabled={loading || !data || savingProfile}
                    value={profileForm.domain_subdomain}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, domain_subdomain: e.target.value })
                    }
                    className="font-mono"
                  />
                </Field>
              </div>

              <Field label={t("settings.national_address")}>
                <Textarea
                  rows={2}
                  disabled={loading || !data || savingProfile}
                  value={profileForm.national_address}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, national_address: e.target.value })
                  }
                />
              </Field>

              <div className="flex justify-end pt-4 border-t border-line">
                <Button type="submit" disabled={loading || !data || savingProfile}>
                  <Save className="w-4 h-4" />
                  <span>
                    {savingProfile ? t("common.loading") : (isAr ? "حفظ بيانات المنظمة" : t("settings.save_profile"))}
                  </span>
                </Button>
              </div>
            </form>
            )}
          </SurfaceCard>
        </div>
      )}

      {/* Tab: Beneficiary Portal & QR (Dedicated single section — Item 13) */}
      {activeTab === "portal" && (
        <div>
          {data?.tenant ? (
            <BeneficiaryPortalSettingsCard tenant={data.tenant} onSaved={fetchData} />
          ) : (
            <SurfaceCard className="p-6 text-center text-xs text-ink-muted">
              {t("common.loading")}
            </SurfaceCard>
          )}
        </div>
      )}

      {/* Tab: Subscription & Contract (Dedicated single section — Item 13) */}
      {activeTab === "subscription" && (
        <div className="max-w-2xl">
          <SurfaceCard className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-brand" />
                <span>{t("settings.subscription_title")}</span>
              </h3>
              {data && getSubscriptionBadge()}
            </div>

            {loading && !data ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-24 rounded-control bg-surface-muted" />
                <div className="h-4 rounded bg-surface-muted w-3/4" />
                <div className="h-4 rounded bg-surface-muted w-2/3" />
                <div className="h-4 rounded bg-surface-muted w-1/2" />
              </div>
            ) : (
              <>
                <div className="p-4 rounded-control bg-success-soft border border-success/20 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-success font-semibold">{t("settings.activated_period")}</span>
                    {data?.subscription_summary.contract_number && (
                      <span dir="ltr" className="font-mono font-bold text-brand">
                        {data.subscription_summary.contract_number}
                      </span>
                    )}
                  </div>
                  <div className="text-lg font-bold text-ink tabular-nums ltr-isolate">
                    {data?.subscription_summary.end_date
                      ? formatArabicDateTime(data.subscription_summary.end_date).split(" ")[0]
                      : "—"}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-success font-semibold pt-1">
                    <Clock className="w-4 h-4" />
                    <span className="tabular-nums">
                      {data?.subscription_summary.days_remaining ?? 0} {t("common.days")}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs border-t border-line pt-3">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">{isAr ? "الباقة:" : "Plan:"}</span>
                    <span className="font-bold text-ink">{data?.subscription_summary.plan_name || (isAr ? "اتفاق مخصص" : "Custom")}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">{isAr ? "المبلغ المتفق عليه (قبل الضريبة):" : "Agreed (Excl. VAT):"}</span>
                    <span className="font-mono font-bold text-ink">
                      {data?.subscription_summary.agreed_amount_sar != null
                        ? `${Number(data.subscription_summary.agreed_amount_sar).toLocaleString()} ${isAr ? "ر.س" : "SAR"}`
                        : "—"}
                    </span>
                  </div>
                  {(data?.subscription_summary.contract_total_sar ?? 0) > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">{isAr ? "إجمالي العقد (شامل الضريبة 15%):" : "Contract Total (Incl. 15% VAT):"}</span>
                        <span className="font-mono font-bold text-ink">
                          {Number(data?.subscription_summary.contract_total_sar ?? 0).toLocaleString()} {isAr ? "ر.س" : "SAR"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">{isAr ? "المدفوع بسندات (شامل الضريبة):" : "Paid (Incl. VAT):"}</span>
                        <span className="font-mono font-bold text-success">
                          {Number(data?.subscription_summary.paid_sar ?? 0).toLocaleString()} {isAr ? "ر.س" : "SAR"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">{isAr ? "المتبقي (شامل الضريبة):" : "Remaining (Incl. VAT):"}</span>
                        <span className="font-mono font-bold text-warning">
                          {Number(data?.subscription_summary.remaining_sar ?? 0).toLocaleString()} {isAr ? "ر.س" : "SAR"}
                        </span>
                      </div>
                    </>
                  )}
                  <div className={cn(
                    "p-2.5 rounded-control border text-xs font-semibold",
                    data?.subscription_summary.renewal_alert
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-surface-muted border-line text-ink-soft"
                  )}>
                    {data?.subscription_summary.renewal_alert
                      ? (isAr ? "تنبيه تجديد: اشتراكك يقترب من الانتهاء خلال 30 يوماً." : "Renewal Alert: Subscription expires within 30 days.")
                      : (isAr ? "تنبيه التجديد التلقائي مفعّل قبل 30 يوماً من تاريخ الانتهاء." : "Renewal alert activates 30 days before expiry.")}
                  </div>
                </div>
              </>
            )}

            <p className="text-xs text-ink-muted leading-relaxed border-t border-line pt-4">
              {data?.tenant.notes ||
                (isAr
                  ? "رقم الترخيص المسجل في ملف الجهة."
                  : "Active license regulated by the National Center for Non-Profit Sector.")}
            </p>
          </SurfaceCard>
        </div>
      )}

      {/* Tab 1a: Reference Lists */}
      {activeTab === "references" && <ReferenceListsPanel isAr={isAr} />}

      {/* Tab 1b: Dedicated Email Delivery Log */}
      {activeTab === "email-logs" && (
        <EmailDeliveryLogPanel defaultTestEmail={(data?.tenant as any)?.contact_email || ""} />
      )}

      {/* Tab 2: Transparency & Disclosures */}
      {activeTab === "transparency" && (
        <div className="space-y-4">
          {disclosures.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={isAr ? "لا توجد وثائق إفصاح" : "No disclosures published"}
              description={
                isAr
                  ? "انشر التقارير والقوائم المالية في بوابة الشفافية."
                  : "Publish reports and financial audits to the transparency hub."
              }
              action={
                <Button onClick={() => setIsDocModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("settings.add_document")}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {disclosures.map((doc) => (
                <SurfaceCard key={doc.id} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    {getDocTypeBadge(doc.document_type)}
                    <span className="text-xs font-mono text-ink-muted tabular-nums">
                      {doc.year || "—"}
                    </span>
                  </div>

                  <h3 className="font-bold text-ink text-sm line-clamp-1">{doc.title}</h3>
                  <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed">
                    {doc.description ||
                      (isAr
                        ? "وثيقة منشورة ضمن إفصاح الجمعية."
                        : "Disclosed in compliance with NCNP standards.")}
                  </p>

                  <div className="flex items-center justify-between pt-3 border-t border-line text-xs">
                    <span className="text-ink-muted font-mono tabular-nums">
                      {doc.published_date}
                    </span>
                    <Badge tone={doc.is_public ? "success" : "neutral"}>
                      {doc.is_public ? (
                        <Globe className="w-3 h-3" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                      <span>
                        {doc.is_public
                          ? isAr
                            ? "عام"
                            : "Public"
                          : isAr
                          ? "داخلي"
                          : "Internal"}
                      </span>
                    </Badge>
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Users */}
      {activeTab === "users" && (
        <div className="space-y-4">
          {userFeedback && (
            <div
              className={`p-3 rounded-control border text-xs font-semibold ${
                userFeedback.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {userFeedback.text}
            </div>
          )}
          {loading && !data ? (
            <SurfaceCard className="p-5 space-y-3 animate-pulse">
              <div className="h-10 rounded-control bg-surface-muted" />
              <div className="h-10 rounded-control bg-surface-muted" />
              <div className="h-10 rounded-control bg-surface-muted" />
            </SurfaceCard>
          ) : users.length === 0 ? (
            <EmptyState
              icon={Users}
              title={isAr ? "لا يوجد مستخدمون" : "No team members"}
              description={
                isAr
                  ? "أضف حسابات فريق العمل وحدد الصلاحيات."
                  : "Add team accounts and assign roles."
              }
              action={
                <Button onClick={() => setIsUserModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("settings.add_user")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-muted/60 text-ink-muted text-xs font-semibold">
                      <th className="py-3.5 px-4 text-start">{t("settings.user_name")}</th>
                      <th className="py-3.5 px-4 text-start">{t("settings.user_email")}</th>
                      <th className="py-3.5 px-4 text-start">{t("settings.user_phone")}</th>
                      <th className="py-3.5 px-4 text-start">{t("settings.user_role")}</th>
                      <th className="py-3.5 px-4 text-start">{isAr ? "الدعوة وكلمة المرور" : "Invite & Password"}</th>
                      <th className="py-3.5 px-4 text-start">{t("common.status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-surface-muted/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-ink">
                          <span className="inline-flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-brand shrink-0" />
                            <span>{u.name}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-ink-soft font-mono text-xs">{u.email}</td>
                        <td className="py-3.5 px-4 text-ink-soft font-mono text-xs tabular-nums">
                          <bdi dir="ltr">{maskPhone(u.phone)}</bdi>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone="neutral">{getRoleLabel(u.user_type)}</Badge>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {u.invite_status === "sent" && (
                              <Badge tone="success">{isAr ? "دعوة مرسلة" : "Invite Sent"}</Badge>
                            )}
                            {u.invite_status === "failed" && (
                              <Badge tone="danger">{isAr ? "فشل الإرسال" : "Invite Failed"}</Badge>
                            )}
                            {u.must_change_password && (
                              <Badge tone="warning">{isAr ? "تغيير كلمة المرور إلزامي" : "Must Change Password"}</Badge>
                            )}
                            {!u.must_change_password && (!u.invite_status || u.invite_status === "none") && (
                              <span className="text-2xs text-ink-muted">—</span>
                            )}
                            {u.invite_sent_at && (
                              <span className="text-[10px] font-mono text-ink-muted block">
                                {isAr ? "أُرسلت:" : "Sent:"} {formatArabicDateTime(u.invite_sent_at)}
                              </span>
                            )}
                            {u.invite_accepted_at && (
                              <span className="text-[10px] font-mono text-brand font-bold block">
                                {isAr ? "قُبلت:" : "Accepted:"} {formatArabicDateTime(u.invite_accepted_at)}
                              </span>
                            )}
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={async () => {
                                setUserFeedback(null);
                                try {
                                  const res = await apiRequest<{ message?: string; temporary_password?: string }>(
                                    `/tenant/settings/users/${u.id}/resend-invite`,
                                    { method: "POST", body: JSON.stringify({}) }
                                  );
                                  const extra = res?.temporary_password
                                    ? ` | ${isAr ? "كلمة المرور المؤقتة:" : "Temp password:"} ${res.temporary_password}`
                                    : "";
                                  setUserFeedback({
                                    ok: true,
                                    text: (res?.message || (isAr ? "تم إرسال الدعوة" : "Invite sent")) + extra,
                                  });
                                  await fetchData();
                                } catch (err: unknown) {
                                  setUserFeedback({
                                    ok: false,
                                    text: err instanceof Error ? err.message : (isAr ? "تعذّر إرسال الدعوة" : "Failed"),
                                  });
                                }
                              }}
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>{isAr ? "إرسال دعوة" : "Send invite"}</span>
                            </Button>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          {u.invite_status === "sent" && !u.invite_accepted_at ? (
                            <Badge tone="warning">
                              {isAr ? "بانتظار قبول الدعوة" : "Pending Invite"}
                            </Badge>
                          ) : (
                            <Badge tone={u.is_active ? "success" : "neutral"}>
                              {u.is_active
                                ? t("hr.status_active")
                                : isAr
                                ? "غير نشط"
                                : "Inactive"}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}

          {/* Editable Server-Enforced RBAC Permission Matrix */}
          {Array.isArray(data?.role_permissions) && data.role_permissions.length > 0 && (
            <EditablePermissionMatrix
              initialMatrix={data.role_permissions}
              isAr={isAr}
              onSaved={() => void fetchData()}
            />
          )}
        </div>
      )}

      {/* Drawer 1: Add Document */}
      <Drawer
        open={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        title={t("settings.add_document")}
        description={
          isAr
            ? "وثائق وتقارير بوابة الإفصاح والشفافية."
            : "Public transparency and compliance documents."
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsDocModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="add-document-form" disabled={submittingDoc}>
              {submittingDoc ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id="add-document-form" onSubmit={handleCreateDocument} className="space-y-4">
          <Field label={t("settings.doc_title")} required>
            <Input
              type="text"
              required
              value={docForm.title}
              onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("settings.doc_type")}>
              <Select
                value={docForm.document_type}
                onChange={(e) =>
                  setDocForm({
                    ...docForm,
                    document_type: e.target.value as DocumentType,
                  })
                }
              >
                <option value="annual_report">{t("settings.type_annual_report")}</option>
                <option value="financial_audit">{t("settings.type_financial_audit")}</option>
                <option value="bylaws">{t("settings.type_bylaws")}</option>
                <option value="board_formation">{t("settings.type_board_formation")}</option>
                <option value="ncnp_license">{t("settings.type_ncnp_license")}</option>
              </Select>
            </Field>

            <Field label={t("settings.doc_year")}>
              <Input
                type="number"
                value={docForm.year}
                onChange={(e) => setDocForm({ ...docForm, year: Number(e.target.value) })}
                className="font-mono"
              />
            </Field>
          </div>

          <Field label={t("settings.doc_url")}>
            <Input
              type="text"
              dir="ltr"
              value={docForm.file_url}
              onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
              className="font-mono"
            />
          </Field>
        </form>
      </Drawer>

      {/* Drawer 2: Add User */}
      <Drawer
        open={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        title={t("settings.add_user")}
        description={
          isAr
            ? "إنشاء حساب جديد وتحديد الدور والصلاحية."
            : "Create a team account and assign a role."
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsUserModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="add-user-form" disabled={submittingUser}>
              {submittingUser ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id="add-user-form" onSubmit={handleCreateUser} className="space-y-4">
          <Field label={t("settings.user_name")} required>
            <Input
              type="text"
              required
              value={userForm.name}
              onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
            />
          </Field>

          <Field label={t("settings.user_email")} required>
            <Input
              type="email"
              dir="ltr"
              required
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              className="font-mono"
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("settings.user_phone")} required>
              <Input
                type="text"
                dir="ltr"
                required
                value={userForm.phone}
                maxLength={10}
                inputMode="numeric"
                pattern="05[0-9]{8}"
                placeholder="05XXXXXXXX"
                onChange={(e) => setUserForm({ ...userForm, phone: sanitizeSaudiPhone(e.target.value) })}
                className="font-mono"
              />
            </Field>

            <Field label={t("settings.user_role")}>
              <Select
                value={userForm.user_type}
                onChange={(e) =>
                  setUserForm({ ...userForm, user_type: e.target.value })
                }
              >
                {Array.from(
                  new Set([
                    "admin",
                    "distributor",
                    "accountant",
                    "auditor",
                    "hr_manager",
                    "fleet_officer",
                    "employee",
                    "researcher",
                    "board_member",
                    ...(data?.role_permissions || []).map((rp) => rp.role),
                    ...master.roles.map((r) => r.name),
                  ])
                )
                  .filter((roleName) => roleName && roleName !== "super_admin")
                  .map((roleName) => (
                    <option key={roleName} value={roleName}>
                      {getRoleLabel(roleName)}
                    </option>
                  ))}
              </Select>
            </Field>
          </div>

          <Field
            label={isAr ? "كلمة مرور مؤقتة (اتركها فارغة للتوليد التلقائي)" : "Temporary Password (leave blank to auto-generate)"}
          >
            <Input
              type="password"
              dir="ltr"
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              className="font-mono"
            />
          </Field>

          <div className="space-y-2 pt-2 border-t border-line text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={userForm.send_invite}
                onChange={(e) => setUserForm({ ...userForm, send_invite: e.target.checked })}
                className="rounded border-line text-brand"
              />
              <span className="font-semibold text-ink">
                {isAr ? "إرسال دعوة بريدية ببيانات الدخول" : "Send email invitation with credentials"}
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={userForm.must_change_password}
                onChange={(e) => setUserForm({ ...userForm, must_change_password: e.target.checked })}
                className="rounded border-line text-brand"
              />
              <span className="font-semibold text-ink">
                {isAr ? "إلزام المستخدم بتغيير كلمة المرور عند أول تسجيل دخول" : "Require password change on first login"}
              </span>
            </label>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
