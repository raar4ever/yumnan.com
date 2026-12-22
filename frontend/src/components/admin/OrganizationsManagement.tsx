"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useToast } from "../ui/ToastProvider";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Textarea } from "../ui/Field";
import { RowActionMenu } from "../ui/RowActionMenu";
import {
  AlertTriangle,
  Building2,
  Clock,
  ExternalLink,
  History,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";

export interface TenantData {
  id: number;
  ngo_name: string;
  license_number: string;
  domain_subdomain: string | null;
  subscription_status: "active" | "suspended" | "pending" | "expired";
  is_activated: boolean;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  days_remaining: number;
  users_count: number;
  created_at: string;
}

export interface SubscriptionLog {
  id: number;
  action: string;
  period_months: number | null;
  start_date: string | null;
  end_date: string | null;
  performer_name: string;
  notes: string | null;
  created_at: string;
}

interface OrganizationsManagementProps {
  onInspectTenant?: (tenant: TenantData) => void;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface TenantDetailPayload {
  logs?: SubscriptionLog[];
}

interface CreateTenantForm {
  ngo_name: string;
  license_number: string;
  domain_subdomain: string;
  national_address: string;
  tax_number: string;
  admin_name: string;
  admin_email: string;
  admin_phone: string;
  admin_password: string;
  period_months: number;
  notes: string;
}

type StatusFilter = "all" | "active" | "pending" | "suspended";
type DrawerKind = "create" | "activate" | "suspend" | "logs" | null;
type BadgeTone = NonNullable<BadgeProps["tone"]>;

const EMPTY_CREATE_FORM: CreateTenantForm = {
  ngo_name: "",
  license_number: "",
  domain_subdomain: "",
  national_address: "",
  tax_number: "",
  admin_name: "",
  admin_email: "",
  admin_phone: "",
  admin_password: "",
  period_months: 12,
  notes: "",
};

const PERIOD_OPTIONS = [6, 12, 24] as const;

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function OrganizationsManagement({ onInspectTenant }: OrganizationsManagementProps) {
  const { t, locale } = useLanguage();
  const { showToast } = useToast();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);

  const [tenants, setTenants] = useState<TenantData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("all");

  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [createForm, setCreateForm] = useState<CreateTenantForm>(EMPTY_CREATE_FORM);
  const [selectedTenant, setSelectedTenant] = useState<TenantData | null>(null);
  const [logs, setLogs] = useState<SubscriptionLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const [periodMonths, setPeriodMonths] = useState<number>(12);
  const [activationNotes, setActivationNotes] = useState<string>("");
  const [suspendReason, setSuspendReason] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const fetchTenants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ApiResponse<TenantData[]>>("/admin/tenants");
      if (res.success && Array.isArray(res.data)) {
        setTenants(res.data);
      }
    } catch (err: unknown) {
      console.error("Failed to fetch tenants", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await apiRequest<ApiResponse<TenantData[]>>("/admin/tenants");
        if (active && res.success && Array.isArray(res.data)) {
          setTenants(res.data);
        }
      } catch (err: unknown) {
        console.error("Failed to fetch tenants", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const closeDrawer = () => {
    setDrawer(null);
  };

  const handleOpenCreate = () => {
    setCreateForm(EMPTY_CREATE_FORM);
    setDrawer("create");
  };

  const handleOpenActivate = (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setPeriodMonths(12);
    setActivationNotes("");
    setDrawer("activate");
  };

  const handleOpenSuspend = (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setSuspendReason("");
    setDrawer("suspend");
  };

  const handleOpenLogs = async (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setLogs([]);
    setLogsLoading(true);
    setDrawer("logs");
    try {
      const res = await apiRequest<ApiResponse<TenantDetailPayload>>(`/admin/tenants/${tenant.id}`);
      if (res.success && Array.isArray(res.data?.logs)) {
        setLogs(res.data.logs);
      }
    } catch (err: unknown) {
      console.error("Failed to load logs", err);
    } finally {
      setLogsLoading(false);
    }
  };

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    setSubmitting(true);
    try {
      await apiRequest<ApiResponse<unknown>>(`/admin/tenants/${selectedTenant.id}/activate-subscription`, {
        method: "POST",
        body: JSON.stringify({
          period_months: periodMonths,
          notes: activationNotes,
        }),
      });
      closeDrawer();
      showToast(tr("تم تفعيل الاشتراك بنجاح", "Subscription activated"), "success");
      await fetchTenants();
    } catch (err: unknown) {
      console.error("Failed to activate", err);
      showToast(getErrorMessage(err, tr("تعذر تفعيل الاشتراك", "Activation failed")), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    setSubmitting(true);
    try {
      await apiRequest<ApiResponse<unknown>>(`/admin/tenants/${selectedTenant.id}/suspend-subscription`, {
        method: "POST",
        body: JSON.stringify({
          reason: suspendReason,
        }),
      });
      closeDrawer();
      showToast(tr("تم إيقاف الاشتراك", "Subscription suspended"), "success");
      await fetchTenants();
    } catch (err: unknown) {
      console.error("Failed to suspend", err);
      showToast(getErrorMessage(err, tr("تعذر إيقاف الاشتراك", "Suspension failed")), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest<ApiResponse<unknown>>("/admin/tenants", {
        method: "POST",
        body: JSON.stringify(createForm),
      });
      closeDrawer();
      setCreateForm(EMPTY_CREATE_FORM);
      showToast(
        tr("تم تسجيل الجمعية وتفعيل اشتراكها بنجاح", "Organization created and activated successfully"),
        "success"
      );
      await fetchTenants();
    } catch (err: unknown) {
      showToast(getErrorMessage(err, tr("فشل تسجيل الجمعية", "Failed to create organization")), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTenants = tenants.filter((item) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      item.ngo_name.toLowerCase().includes(query) ||
      item.license_number.toLowerCase().includes(query);

    if (filterStatus === "active") return matchesSearch && item.subscription_status === "active" && item.is_activated;
    if (filterStatus === "pending") return matchesSearch && (item.subscription_status === "pending" || !item.is_activated);
    if (filterStatus === "suspended") return matchesSearch && item.subscription_status === "suspended";

    return matchesSearch;
  });

  const totalCount = tenants.length;
  const activeCount = tenants.filter((item) => item.subscription_status === "active" && item.is_activated).length;
  const pendingCount = tenants.filter((item) => item.subscription_status === "pending" || !item.is_activated).length;
  const suspendedCount = tenants.filter((item) => item.subscription_status === "suspended").length;

  const getTenantStatusMeta = (item: TenantData): { label: string; tone: BadgeTone } => {
    if (item.subscription_status === "suspended") {
      return { label: t("subscription.suspended"), tone: "danger" };
    }
    if (item.subscription_status === "expired") {
      return { label: tr("منتهي", "Expired"), tone: "neutral" };
    }
    if (item.subscription_status === "active" && item.is_activated) {
      return { label: t("subscription.active"), tone: "success" };
    }
    return { label: t("subscription.pending"), tone: "warning" };
  };

  const getLogActionMeta = (action: string): { label: string; tone: BadgeTone } => {
    const normalized = action.toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      activated: { label: tr("تفعيل الاشتراك", "Activated"), tone: "success" },
      activate: { label: tr("تفعيل الاشتراك", "Activated"), tone: "success" },
      reactivated: { label: tr("إعادة التفعيل", "Reactivated"), tone: "success" },
      renewed: { label: tr("تجديد الاشتراك", "Renewed"), tone: "success" },
      extended: { label: tr("تمديد الاشتراك", "Extended"), tone: "info" },
      suspended: { label: tr("إيقاف الاشتراك", "Suspended"), tone: "danger" },
      suspend: { label: tr("إيقاف الاشتراك", "Suspended"), tone: "danger" },
      expired: { label: tr("انتهاء الاشتراك", "Expired"), tone: "warning" },
      created: { label: tr("إنشاء الحساب", "Created"), tone: "brand" },
    };
    return map[normalized] ?? { label: tr("تحديث الاشتراك", "Subscription update"), tone: "neutral" };
  };

  const periodLabels: Record<(typeof PERIOD_OPTIONS)[number], string> = {
    6: t("subscription.period_6_months"),
    12: t("subscription.period_1_year"),
    24: t("subscription.period_2_years"),
  };

  const drawerMeta = (() => {
    switch (drawer) {
      case "create":
        return {
          title: tr("تسجيل جمعية جديدة", "Register organization"),
          description: tr("إنشاء حساب الجهة وتفعيل الاشتراك مباشرة", "Create organization account and activate subscription"),
        };
      case "activate":
        return {
          title: t("subscription.modal_title_activate"),
          description: selectedTenant?.ngo_name,
        };
      case "suspend":
        return {
          title: t("subscription.modal_title_suspend"),
          description: selectedTenant?.ngo_name,
        };
      case "logs":
        return {
          title: t("admin.audit_logs"),
          description: selectedTenant?.ngo_name,
        };
      default:
        return { title: "", description: undefined };
    }
  })();

  const drawerFooter = (() => {
    if (drawer === "create") {
      return (
        <div className="flex gap-2">
          <Button type="submit" form="org-create-form" variant="accent" disabled={submitting} className="flex-1">
            {submitting ? t("common.loading") : tr("إنشاء وتفعيل", "Create & activate")}
          </Button>
          <Button variant="secondary" onClick={closeDrawer}>
            {t("common.cancel")}
          </Button>
        </div>
      );
    }
    if (drawer === "activate") {
      return (
        <div className="flex gap-2">
          <Button type="submit" form="org-activate-form" variant="accent" disabled={submitting} className="flex-1">
            {submitting ? t("common.loading") : t("common.confirm")}
          </Button>
          <Button variant="secondary" onClick={closeDrawer}>
            {t("common.cancel")}
          </Button>
        </div>
      );
    }
    if (drawer === "suspend") {
      return (
        <div className="flex gap-2">
          <Button type="submit" form="org-suspend-form" variant="danger" disabled={submitting} className="flex-1">
            {submitting ? t("common.loading") : t("common.confirm")}
          </Button>
          <Button variant="secondary" onClick={closeDrawer}>
            {t("common.cancel")}
          </Button>
        </div>
      );
    }
    if (drawer === "logs") {
      return (
        <Button variant="secondary" onClick={closeDrawer} className="w-full">
          {tr("إغلاق", "Close")}
        </Button>
      );
    }
    return undefined;
  })();

  const kpiCards: Array<{
    id: StatusFilter;
    label: string;
    value: number;
    subtext: string;
    icon: React.ReactNode;
    tone: "navy" | "emerald" | "amber" | "rose";
  }> = [
    {
      id: "all",
      label: t("admin.total_ngos"),
      value: totalCount,
      subtext: t("common.all"),
      icon: <Building2 className="w-5 h-5" />,
      tone: "navy",
    },
    {
      id: "active",
      label: t("admin.active_subscriptions"),
      value: activeCount,
      subtext: t("subscription.active"),
      icon: <ShieldCheck className="w-5 h-5" />,
      tone: "emerald",
    },
    {
      id: "pending",
      label: t("admin.pending_activations"),
      value: pendingCount,
      subtext: t("subscription.pending"),
      icon: <Clock className="w-5 h-5" />,
      tone: "amber",
    },
    {
      id: "suspended",
      label: t("admin.suspended_ngos"),
      value: suspendedCount,
      subtext: t("subscription.suspended"),
      icon: <AlertTriangle className="w-5 h-5" />,
      tone: "rose",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("subscription.license_management")}
        subtitle={t("subscription.license_management_desc")}
        actions={
          <>
            <Button onClick={handleOpenCreate}>
              <Plus className="w-4 h-4" />
              {tr("تسجيل جمعية", "Register organization")}
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchTenants}
              disabled={loading}
              aria-label={t("common.refresh")}
              title={t("common.refresh")}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => setFilterStatus(card.id)}
            className={`text-start w-full rounded-card transition-shadow cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              filterStatus === card.id ? "ring-2 ring-brand" : ""
            }`}
          >
            <KpiCard
              label={card.label}
              value={card.value}
              subtext={card.subtext}
              icon={card.icon}
              tone={card.tone}
            />
          </button>
        ))}
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <Tabs
          value={filterStatus}
          onChange={setFilterStatus}
          items={[
            { id: "all", label: t("common.all"), count: totalCount },
            { id: "active", label: t("subscription.active"), count: activeCount },
            { id: "pending", label: t("subscription.pending"), count: pendingCount },
            { id: "suspended", label: t("subscription.suspended"), count: suspendedCount },
          ]}
        />

        <Field label={t("common.search")} className="w-full md:w-72">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr("الاسم أو رقم الترخيص", "Name or license")}
              className="ps-9"
            />
          </div>
        </Field>
      </div>

      {/* Main Content */}
      {loading ? (
        <SurfaceCard className="py-14 text-center">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
          <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
        </SurfaceCard>
      ) : filteredTenants.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={tenants.length === 0 ? tr("لا توجد جمعيات مسجلة", "No organizations yet") : t("common.empty_state")}
          description={
            tenants.length === 0
              ? tr("ابدأ بتسجيل أول جمعية أو وقف وتفعيل اشتراكها.", "Register your first organization to get started.")
              : tr("جرّب تعديل البحث أو اختيار تصنيف آخر.", "Try adjusting your search or status filter.")
          }
          action={
            tenants.length === 0 ? (
              <Button onClick={handleOpenCreate}>
                <Plus className="w-4 h-4" />
                {tr("تسجيل جمعية", "Register organization")}
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery("");
                  setFilterStatus("all");
                }}
              >
                {tr("عرض الكل", "Show all")}
              </Button>
            )
          }
        />
      ) : (
        <SurfaceCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-sm">
              <thead>
                <tr className="bg-surface-muted text-ink-muted text-xs font-semibold border-b border-line">
                  <th className="py-3 px-4 text-start">{t("admin.ngo_name")}</th>
                  <th className="py-3 px-4 text-start">{t("admin.license_no")}</th>
                  <th className="py-3 px-4 text-start">{t("subscription.status_label")}</th>
                  <th className="py-3 px-4 text-start">{t("subscription.start_date")}</th>
                  <th className="py-3 px-4 text-start">{t("subscription.end_date")}</th>
                  <th className="py-3 px-4 text-start">{t("subscription.days_remaining")}</th>
                  <th className="py-3 px-4 text-end">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredTenants.map((item) => {
                  const isActive = item.subscription_status === "active" && item.is_activated;
                  const statusMeta = getTenantStatusMeta(item);

                  return (
                    <tr key={item.id} className="hover:bg-surface-muted/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-control bg-brand/10 text-brand flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-ink leading-tight truncate">{item.ngo_name}</p>
                            <p dir="ltr" className="text-2xs text-ink-muted font-mono mt-0.5 text-start">
                              {item.domain_subdomain || "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-semibold text-ink-soft text-xs">
                        {item.license_number}
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs text-ink-soft">
                        {item.subscription_start_at || "—"}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-ink">
                        {item.subscription_end_at || "—"}
                      </td>

                      <td className="py-3.5 px-4">
                        {isActive ? (
                          <Badge tone="neutral" className="font-mono tabular-nums">
                            {item.days_remaining} {t("common.days")}
                          </Badge>
                        ) : (
                          <span className="text-ink-muted font-mono text-xs">0</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-end">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="accent" size="sm" onClick={() => handleOpenActivate(item)}>
                            {t("subscription.activate_button")}
                          </Button>

                          <RowActionMenu
                            actions={[
                              {
                                label: t("admin.inspect_ngo"),
                                icon: <ExternalLink className="w-3.5 h-3.5 text-info" />,
                                onClick: () => onInspectTenant?.(item),
                                hidden: !onInspectTenant,
                              },
                              {
                                label: t("admin.audit_logs"),
                                icon: <History className="w-3.5 h-3.5 text-ink-muted" />,
                                onClick: () => handleOpenLogs(item),
                              },
                              {
                                label: t("subscription.suspend_button"),
                                icon: <AlertTriangle className="w-3.5 h-3.5 text-danger" />,
                                onClick: () => handleOpenSuspend(item),
                                tone: "danger",
                                hidden: !isActive,
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}

      {/* Drawers */}
      <Drawer
        open={drawer !== null}
        onClose={closeDrawer}
        title={drawerMeta.title}
        description={drawerMeta.description}
        footer={drawerFooter}
        className={drawer === "create" ? "max-w-lg" : undefined}
      >
        {drawer === "create" && (
          <form id="org-create-form" onSubmit={handleCreateTenant} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr("اسم الجمعية أو الوقف", "Organization name")} required className="sm:col-span-2">
              <Input
                type="text"
                name="ngo_name"
                required
                value={createForm.ngo_name}
                onChange={(e) => setCreateForm({ ...createForm, ngo_name: e.target.value })}
              />
            </Field>

            <Field label={tr("رقم الترخيص (NCNP)", "License number")} required>
              <Input
                type="text"
                name="license_number"
                dir="ltr"
                required
                className="font-mono text-start"
                value={createForm.license_number}
                onChange={(e) => setCreateForm({ ...createForm, license_number: e.target.value })}
              />
            </Field>

            <Field label={tr("معرّف البوابة", "Portal slug")} required>
              <Input
                type="text"
                name="domain_subdomain"
                dir="ltr"
                required
                className="font-mono text-start"
                value={createForm.domain_subdomain}
                onChange={(e) => setCreateForm({ ...createForm, domain_subdomain: e.target.value })}
              />
            </Field>

            <Field label={tr("اسم المدير التنفيذي", "Admin name")} required>
              <Input
                type="text"
                name="admin_name"
                required
                value={createForm.admin_name}
                onChange={(e) => setCreateForm({ ...createForm, admin_name: e.target.value })}
              />
            </Field>

            <Field label={tr("البريد الإلكتروني للمدير", "Admin email")} required>
              <Input
                type="email"
                name="admin_email"
                dir="ltr"
                required
                className="font-mono text-start"
                value={createForm.admin_email}
                onChange={(e) => setCreateForm({ ...createForm, admin_email: e.target.value })}
              />
            </Field>

            <Field label={tr("جوال المدير", "Admin phone")} required>
              <Input
                type="tel"
                name="admin_phone"
                dir="ltr"
                required
                className="font-mono text-start"
                value={createForm.admin_phone}
                onChange={(e) => setCreateForm({ ...createForm, admin_phone: e.target.value })}
              />
            </Field>

            <Field
              label={tr("كلمة المرور الابتدائية", "Initial password")}
              hint={tr("8 أحرف على الأقل", "At least 8 characters")}
              required
            >
              <Input
                type="password"
                name="admin_password"
                dir="ltr"
                required
                minLength={8}
                className="font-mono text-start"
                value={createForm.admin_password}
                onChange={(e) => setCreateForm({ ...createForm, admin_password: e.target.value })}
              />
            </Field>

            <Field label={tr("مدة الاشتراك (أشهر)", "Period (months)")}>
              <Input
                type="number"
                name="period_months"
                min={1}
                max={60}
                className="font-mono"
                value={createForm.period_months}
                onChange={(e) => setCreateForm({ ...createForm, period_months: Number(e.target.value) })}
              />
            </Field>

            <Field label={tr("الرقم الضريبي", "Tax number")}>
              <Input
                type="text"
                name="tax_number"
                dir="ltr"
                className="font-mono text-start"
                value={createForm.tax_number}
                onChange={(e) => setCreateForm({ ...createForm, tax_number: e.target.value })}
              />
            </Field>
          </form>
        )}

        {drawer === "activate" && selectedTenant && (
          <form id="org-activate-form" onSubmit={handleActivateSubmit} className="space-y-5">
            <Field label={t("subscription.period_months")}>
              <div className="grid grid-cols-3 gap-2">
                {PERIOD_OPTIONS.map((months) => (
                  <Button
                    key={months}
                    variant={periodMonths === months ? "accent" : "secondary"}
                    size="sm"
                    onClick={() => setPeriodMonths(months)}
                    className="h-10"
                  >
                    {periodLabels[months]}
                  </Button>
                ))}
              </div>
            </Field>

            <Field label={t("subscription.activation_notes")}>
              <Textarea
                rows={3}
                value={activationNotes}
                onChange={(e) => setActivationNotes(e.target.value)}
              />
            </Field>
          </form>
        )}

        {drawer === "suspend" && selectedTenant && (
          <form id="org-suspend-form" onSubmit={handleSuspendSubmit} className="space-y-4">
            <Field label={t("subscription.suspension_reason")} required>
              <Textarea
                required
                rows={4}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
              />
            </Field>
          </form>
        )}

        {drawer === "logs" && selectedTenant && (
          <div className="space-y-3">
            {logsLoading ? (
              <div className="py-12 text-center">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-brand" />
                <p className="text-xs text-ink-muted">{t("common.loading")}</p>
              </div>
            ) : logs.length === 0 ? (
              <EmptyState icon={History} title={t("admin.history_empty")} />
            ) : (
              logs.map((log) => {
                const actionMeta = getLogActionMeta(log.action);
                return (
                  <SurfaceCard key={log.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={actionMeta.tone}>{actionMeta.label}</Badge>
                      {(log.start_date || log.end_date) && (
                        <span dir="ltr" className="text-2xs text-ink-muted font-mono">
                          {log.start_date || "—"} → {log.end_date || "—"}
                        </span>
                      )}
                    </div>
                    {log.period_months && (
                      <p className="text-xs text-ink-soft font-semibold">
                        {t("subscription.period_months")}: {log.period_months}
                      </p>
                    )}
                    {log.notes && <p className="text-xs text-ink-muted leading-relaxed">{log.notes}</p>}
                    <p className="text-2xs text-ink-muted font-mono">
                      {t("admin.performer")}: {log.performer_name}
                    </p>
                  </SurfaceCard>
                );
              })
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
