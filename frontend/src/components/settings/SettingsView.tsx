"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { Tabs, type TabItem } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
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
} from "lucide-react";

type SettingsTab = "profile" | "transparency" | "users";

type DocumentType =
  | "annual_report"
  | "financial_audit"
  | "bylaws"
  | "board_formation"
  | "ncnp_license";

type UserRole = "admin" | "employee" | "researcher" | "board_member";

interface TenantData {
  id: number;
  ngo_name: string;
  license_number: string;
  domain_subdomain: string | null;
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

interface SettingsResponse {
  tenant: TenantData;
  users: UserItem[];
  disclosures: DisclosureItem[];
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
    published_date: new Date().toISOString().split("T")[0],
    is_public: true,
    description: "",
  };
}

function createInitialUserForm(): UserFormState {
  return {
    name: "",
    email: "",
    phone: "+9665",
    national_id: "",
    user_type: "employee",
    password: "Password123!",
  };
}

export function SettingsView() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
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
    } catch (err) {
      console.error("Failed to update profile:", err);
    } finally {
      setSavingProfile(false);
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
    try {
      setSubmittingUser(true);
      await apiRequest("/tenant/settings/users", {
        method: "POST",
        body: JSON.stringify(userForm),
      });
      setIsUserModalOpen(false);
      setUserForm(createInitialUserForm());
      await fetchData();
    } catch (err) {
      console.error("Failed to create user:", err);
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
    if (KNOWN_ROLES.has(role)) {
      return t(`settings.role_${role}`);
    }
    return isAr ? "مستخدم" : "User";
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
      id: "transparency",
      label: t("settings.tab_transparency"),
      icon: ShieldCheck,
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

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<SettingsIcon className="w-5 h-5" />}
        title={t("settings.title")}
        subtitle={t("settings.subtitle")}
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
              aria-label={isAr ? "تحديث" : "Refresh"}
              title={isAr ? "تحديث" : "Refresh"}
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

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={t("settings.ngo_name")} required>
                  <Input
                    type="text"
                    required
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
                    value={profileForm.tax_number}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, tax_number: e.target.value })
                    }
                    className="font-mono"
                  />
                </Field>

                <Field
                  label={t("settings.subdomain")}
                  hint={isAr ? "مثال: example.yumnan.com" : "e.g. example.yumnan.com"}
                >
                  <Input
                    type="text"
                    dir="ltr"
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
                  value={profileForm.national_address}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, national_address: e.target.value })
                  }
                />
              </Field>

              <div className="flex justify-end pt-4 border-t border-line">
                <Button type="submit" disabled={savingProfile}>
                  <Save className="w-4 h-4" />
                  <span>
                    {savingProfile ? t("common.loading") : t("settings.save_profile")}
                  </span>
                </Button>
              </div>
            </form>
          </SurfaceCard>

          {/* Subscription Validity Box */}
          <SurfaceCard className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-brand" />
                <span>{t("settings.subscription_title")}</span>
              </h3>
              {data && getSubscriptionBadge()}
            </div>

            <div className="p-4 rounded-control bg-success-soft border border-success/20 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-success font-semibold">{t("settings.activated_period")}</span>
                {data?.subscription_summary.contract_number && (
                  <span dir="ltr" className="font-mono font-bold text-brand">
                    {data.subscription_summary.contract_number}
                  </span>
                )}
              </div>
              <div className="text-lg font-bold text-ink font-mono tabular-nums">
                {data?.subscription_summary.end_date
                  ? String(data.subscription_summary.end_date).slice(0, 10)
                  : "—"}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-success font-semibold pt-1">
                <Clock className="w-4 h-4" />
                <span className="tabular-nums">
                  {data?.subscription_summary.days_remaining ?? 0} {t("common.days")}
                </span>
              </div>
            </div>

            {/* Real Contract & Plan Details */}
            <div className="space-y-2 text-xs border-t border-line pt-3">
              <div className="flex justify-between">
                <span className="text-ink-muted">{isAr ? "الباقة:" : "Plan:"}</span>
                <span className="font-bold text-ink">{data?.subscription_summary.plan_name || (isAr ? "اتفاق مخصص" : "Custom")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">{isAr ? "المبلغ المتفق عليه:" : "Agreed Amount:"}</span>
                <span className="font-mono font-bold text-ink">
                  {data?.subscription_summary.agreed_amount_sar != null
                    ? `${Number(data.subscription_summary.agreed_amount_sar).toLocaleString()} ${isAr ? "ر.س" : "SAR"}`
                    : "—"}
                </span>
              </div>
              {(data?.subscription_summary.contract_total_sar ?? 0) > 0 && (
                <>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">{isAr ? "المدفوع بسندات:" : "Paid:"}</span>
                    <span className="font-mono font-bold text-success">
                      {Number(data?.subscription_summary.paid_sar ?? 0).toLocaleString()} {isAr ? "ر.س" : "SAR"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">{isAr ? "المتبقي:" : "Remaining:"}</span>
                    <span className="font-mono font-bold text-warning">
                      {Number(data?.subscription_summary.remaining_sar ?? 0).toLocaleString()} {isAr ? "ر.س" : "SAR"}
                    </span>
                  </div>
                </>
              )}
              {data?.subscription_summary.renewal_alert && (
                <div className="p-2.5 rounded-control bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                  {isAr ? "تنبيه: اشتراكك يقترب من الانتهاء خلال 30 يوماً." : "Alert: Subscription expires within 30 days."}
                </div>
              )}
            </div>

            <p className="text-xs text-ink-muted leading-relaxed border-t border-line pt-4">
              {data?.tenant.notes ||
                (isAr
                  ? "ترخيص سارٍ ومعتمد من المركز الوطني لتنمية القطاع غير الربحي."
                  : "Active license regulated by the National Center for Non-Profit Sector.")}
            </p>
          </SurfaceCard>
        </div>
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
                        ? "وثيقة مفصح عنها وفق معايير المركز الوطني."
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
          {users.length === 0 ? (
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
                          {u.phone}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone="neutral">{getRoleLabel(u.user_type)}</Badge>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone={u.is_active ? "success" : "neutral"}>
                            {u.is_active
                              ? t("hr.status_active")
                              : isAr
                              ? "غير نشط"
                              : "Inactive"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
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
                onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("settings.user_role")}>
              <Select
                value={userForm.user_type}
                onChange={(e) =>
                  setUserForm({ ...userForm, user_type: e.target.value as UserRole })
                }
              >
                <option value="admin">{t("settings.role_admin")}</option>
                <option value="employee">{t("settings.role_employee")}</option>
                <option value="researcher">{t("settings.role_researcher")}</option>
                <option value="board_member">{t("settings.role_board_member")}</option>
              </Select>
            </Field>
          </div>

          <Field label={t("settings.password")} required>
            <Input
              type="password"
              dir="ltr"
              required
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              className="font-mono"
            />
          </Field>
        </form>
      </Drawer>
    </div>
  );
}
