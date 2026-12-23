"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useToast } from "../ui/ToastProvider";
import { apiRequest } from "../../lib/api";
import { formatArabicDate } from "../../lib/formatDate";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { Field, Input, Textarea } from "../ui/Field";
import { RowActionMenu } from "../ui/RowActionMenu";
import {
  AlertTriangle,
  Building2,
  Clock,
  ExternalLink,
  FilePlus2,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";

export interface PlanOption {
  id: number;
  name: string;
  code: string;
  price_sar: number;
  billing_cycle: string;
}

export interface TenantData {
  id: number;
  ngo_name: string;
  license_number: string;
  domain_subdomain: string | null;
  national_address?: string | null;
  tax_number?: string | null;
  plan_id?: number | null;
  plan_name?: string | null;
  agreed_amount_sar?: number | null;
  is_demo?: boolean;
  admin_name?: string | null;
  admin_email?: string | null;
  admin_phone?: string | null;
  subscription_status: "active" | "suspended" | "pending" | "expired";
  is_activated: boolean;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  days_remaining: number;
  users_count: number;
  contracts_count?: number;
  latest_contract_number?: string | null;
  latest_payment_schedule?: "single" | "installments" | null;
  latest_installments_count?: number | null;
  latest_duration_months?: number | null;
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
  plans?: PlanOption[];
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
  plan_id: string;
  agreed_amount_sar: string;
  payment_schedule: "single" | "installments";
  installments_count: number;
  is_demo: boolean;
  admin_name: string;
  admin_email: string;
  admin_phone: string;
  admin_password: string;
  period_months: number;
  notes: string;
}

interface EditTenantForm {
  ngo_name: string;
  license_number: string;
  domain_subdomain: string;
  national_address: string;
  tax_number: string;
  plan_id: string;
  agreed_amount_sar: string;
  is_demo: boolean;
  admin_name: string;
  admin_email: string;
  admin_phone: string;
  notes: string;
}

type StatusFilter = "all" | "active" | "pending" | "suspended";
type DrawerKind = "create" | "edit" | "activate" | "generate_contract" | "suspend" | "logs" | null;
type BadgeTone = NonNullable<BadgeProps["tone"]>;

const EMPTY_CREATE_FORM: CreateTenantForm = {
  ngo_name: "",
  license_number: "",
  domain_subdomain: "",
  national_address: "",
  tax_number: "",
  plan_id: "",
  agreed_amount_sar: "",
  payment_schedule: "single",
  installments_count: 1,
  is_demo: false,
  admin_name: "",
  admin_email: "",
  admin_phone: "",
  admin_password: "",
  period_months: 12,
  notes: "",
};

const EMPTY_EDIT_FORM: EditTenantForm = {
  ngo_name: "",
  license_number: "",
  domain_subdomain: "",
  national_address: "",
  tax_number: "",
  plan_id: "",
  agreed_amount_sar: "",
  is_demo: false,
  admin_name: "",
  admin_email: "",
  admin_phone: "",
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
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("all");

  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [createForm, setCreateForm] = useState<CreateTenantForm>(EMPTY_CREATE_FORM);
  const [editForm, setEditForm] = useState<EditTenantForm>(EMPTY_EDIT_FORM);
  const [selectedTenant, setSelectedTenant] = useState<TenantData | null>(null);
  const [logs, setLogs] = useState<SubscriptionLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const [periodMonths, setPeriodMonths] = useState<number>(12);
  const [activatePlanId, setActivatePlanId] = useState<string>("");
  const [activateAmount, setActivateAmount] = useState<string>("");
  const [activateSchedule, setActivateSchedule] = useState<"single" | "installments">("single");
  const [activateInstallments, setActivateInstallments] = useState<number>(1);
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
      if (Array.isArray(res.plans)) {
        setPlans(res.plans);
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
        if (active && Array.isArray(res.plans)) {
          setPlans(res.plans);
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

  const handleOpenEdit = (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setEditForm({
      ngo_name: tenant.ngo_name || "",
      license_number: tenant.license_number || "",
      domain_subdomain: tenant.domain_subdomain || "",
      national_address: tenant.national_address || "",
      tax_number: tenant.tax_number || "",
      plan_id: tenant.plan_id ? String(tenant.plan_id) : "",
      agreed_amount_sar: tenant.agreed_amount_sar != null ? String(tenant.agreed_amount_sar) : "",
      is_demo: Boolean(tenant.is_demo),
      admin_name: tenant.admin_name || "",
      admin_email: tenant.admin_email || "",
      admin_phone: tenant.admin_phone || "",
      notes: "",
    });
    setDrawer("edit");
  };

  const handleOpenActivate = (tenant: TenantData) => {
    setSelectedTenant(tenant);
    const prevDuration = tenant.latest_duration_months;
    setPeriodMonths(prevDuration && [6, 12, 24].includes(prevDuration) ? prevDuration : 12);
    setActivatePlanId(tenant.plan_id ? String(tenant.plan_id) : "");
    setActivateAmount(tenant.agreed_amount_sar != null ? String(tenant.agreed_amount_sar) : "");
    const prevSchedule = tenant.latest_payment_schedule === "installments" ? "installments" : "single";
    setActivateSchedule(prevSchedule);
    setActivateInstallments(
      prevSchedule === "installments" ? Math.max(2, tenant.latest_installments_count ?? 2) : 1
    );
    setActivationNotes("");
    setDrawer("activate");
  };

  const handleOpenGenerateContract = (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setPeriodMonths(12);
    setActivateAmount(tenant.agreed_amount_sar != null ? String(tenant.agreed_amount_sar) : "");
    setActivateSchedule("installments");
    setActivateInstallments(4);
    setActivationNotes("");
    setDrawer("generate_contract");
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
      const res = await apiRequest<ApiResponse<unknown>>(`/admin/tenants/${selectedTenant.id}/activate-subscription`, {
        method: "POST",
        body: JSON.stringify({
          period_months: periodMonths,
          plan_id: activatePlanId ? Number(activatePlanId) : null,
          agreed_amount_sar: activateAmount !== "" ? Number(activateAmount) : null,
          payment_schedule: activateSchedule,
          installments_count: activateSchedule === "installments" ? activateInstallments : 1,
          notes: activationNotes,
        }),
      });
      closeDrawer();
      showToast(res.message || tr("تم تفعيل الاشتراك بنجاح", "Subscription activated"), "success");
      await fetchTenants();
    } catch (err: unknown) {
      console.error("Failed to activate", err);
      showToast(getErrorMessage(err, tr("تعذر تفعيل الاشتراك", "Activation failed")), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateContractSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    setSubmitting(true);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(`/admin/tenants/${selectedTenant.id}/generate-contract`, {
        method: "POST",
        body: JSON.stringify({
          agreed_amount_sar: activateAmount !== "" ? Number(activateAmount) : null,
          payment_schedule: activateSchedule,
          installments_count: activateSchedule === "installments" ? activateInstallments : 1,
          period_months: periodMonths,
          notes: activationNotes,
        }),
      });
      closeDrawer();
      showToast(res.message || tr("تم إصدار العقد والفواتير بنجاح", "Contract and invoices generated"), "success");
      await fetchTenants();
    } catch (err: unknown) {
      showToast(getErrorMessage(err, tr("تعذر إصدار العقد", "Failed to generate contract")), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    setSubmitting(true);
    try {
      await apiRequest<ApiResponse<unknown>>(`/admin/tenants/${selectedTenant.id}`, {
        method: "PUT",
        body: JSON.stringify({
          ...editForm,
          plan_id: editForm.plan_id ? Number(editForm.plan_id) : null,
          agreed_amount_sar: editForm.agreed_amount_sar !== "" ? Number(editForm.agreed_amount_sar) : null,
        }),
      });
      closeDrawer();
      showToast(tr("تم تحديث بيانات الجمعية وتسجيل العملية", "Organization updated and logged"), "success");
      await fetchTenants();
    } catch (err: unknown) {
      showToast(getErrorMessage(err, tr("تعذر تحديث بيانات الجمعية", "Update failed")), "error");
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
      const res = await apiRequest<ApiResponse<unknown>>("/admin/tenants", {
        method: "POST",
        body: JSON.stringify({
          ...createForm,
          plan_id: createForm.plan_id ? Number(createForm.plan_id) : null,
          agreed_amount_sar: createForm.agreed_amount_sar !== "" ? Number(createForm.agreed_amount_sar) : null,
          installments_count: createForm.payment_schedule === "installments" ? createForm.installments_count : 1,
        }),
      });
      closeDrawer();
      setCreateForm(EMPTY_CREATE_FORM);
      showToast(
        res.message || tr("تم تسجيل الجمعية وتفعيل اشتراكها بنجاح", "Organization created successfully"),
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
          description: tr("إنشاء حساب الجهة وتفعيل الاشتراك مع عقد وفاتورة تلقائية", "Create organization with automatic contract and invoice"),
        };
      case "edit":
        return {
          title: tr("تعديل بيانات الجمعية", "Edit organization"),
          description: selectedTenant?.ngo_name,
        };
      case "activate":
        return {
          title: t("subscription.modal_title_activate"),
          description: selectedTenant?.ngo_name,
        };
      case "generate_contract":
        return {
          title: tr("استكمال وإصدار العقد والفواتير", "Generate missing contract & invoices"),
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
    if (drawer === "edit") {
      return (
        <div className="flex gap-2">
          <Button type="submit" form="org-edit-form" variant="accent" disabled={submitting} className="flex-1">
            {submitting ? t("common.loading") : tr("حفظ التعديلات", "Save changes")}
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
    if (drawer === "generate_contract") {
      return (
        <div className="flex gap-2">
          <Button type="submit" form="org-generate-contract-form" variant="accent" disabled={submitting} className="flex-1">
            {submitting ? t("common.loading") : tr("إصدار العقد والفواتير", "Generate contract")}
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
                  <th className="py-3 px-4 text-start">{tr("الباقة / المبلغ المتفق", "Plan / Agreed")}</th>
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
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-ink leading-tight truncate">{item.ngo_name}</p>
                              {item.is_demo && (
                                <Badge tone="warning" className="text-[10px] shrink-0">
                                  {tr("نموذجية / اختبار", "Demo / Test")}
                                </Badge>
                              )}
                            </div>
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
                        <p className="text-xs font-semibold text-ink">{item.plan_name || tr("اتفاق مخصص", "Custom")}</p>
                        <p className="text-2xs font-mono text-ink-muted mt-0.5">
                          {item.agreed_amount_sar != null
                            ? `${Number(item.agreed_amount_sar).toLocaleString()} ${tr("ر.س", "SAR")}`
                            : tr("غير محدد", "Not set")}
                        </p>
                        {item.latest_contract_number ? (
                          <p dir="ltr" className="text-[10px] font-mono text-brand mt-0.5 text-start">
                            {item.latest_contract_number}
                            {item.latest_installments_count && item.latest_installments_count > 1
                              ? ` (${item.latest_installments_count}x)`
                              : ""}
                          </p>
                        ) : isActive ? (
                          <p className="text-[10px] font-semibold text-warning mt-0.5">
                            {tr("بدون عقد — اضغط للاستكمال", "No contract yet")}
                          </p>
                        ) : null}
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs text-ink-soft">
                        {item.subscription_start_at ? (isAr ? formatArabicDate(item.subscription_start_at) : item.subscription_start_at) : "—"}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-ink">
                        {item.subscription_end_at ? (isAr ? formatArabicDate(item.subscription_end_at) : item.subscription_end_at) : "—"}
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
                                label: tr("استكمال وإصدار العقد", "Generate contract"),
                                icon: <FilePlus2 className="w-3.5 h-3.5 text-accent" />,
                                onClick: () => handleOpenGenerateContract(item),
                                hidden: !isActive || (item.contracts_count ?? 0) > 0,
                              },
                              {
                                label: tr("تعديل البيانات", "Edit details"),
                                icon: <Pencil className="w-3.5 h-3.5 text-brand" />,
                                onClick: () => handleOpenEdit(item),
                              },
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
        className={drawer === "create" || drawer === "edit" ? "max-w-lg" : undefined}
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
                maxLength={10}
                inputMode="numeric"
                pattern="05[0-9]{8}"
                placeholder="05XXXXXXXX"
                onChange={(e) => setCreateForm({ ...createForm, admin_phone: sanitizeSaudiPhone(e.target.value) })}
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

            <Field label={tr("الباقة المرجعية", "Reference plan")}>
              <select
                value={createForm.plan_id}
                onChange={(e) => {
                  const pid = e.target.value;
                  const found = plans.find((p) => String(p.id) === pid);
                  setCreateForm((prev) => ({
                    ...prev,
                    plan_id: pid,
                    // Never overwrite a manually entered agreed amount; only pre-fill if empty
                    agreed_amount_sar:
                      prev.agreed_amount_sar.trim() === "" && found
                        ? String(found.price_sar)
                        : prev.agreed_amount_sar,
                  }));
                }}
                className="w-full h-10 rounded-control border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              >
                <option value="">{tr("اتفاق مخصص (بدون باقة محددة)", "Custom agreement")}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({Number(p.price_sar).toLocaleString()} {tr("ر.س", "SAR")})
                  </option>
                ))}
              </select>
            </Field>

            <Field label={tr("المبلغ المتفق عليه (ر.س)", "Agreed amount (SAR)")} required>
              <Input
                type="number"
                name="agreed_amount_sar"
                min={0}
                step="0.01"
                required
                dir="ltr"
                className="font-mono text-start"
                value={createForm.agreed_amount_sar}
                onChange={(e) => setCreateForm({ ...createForm, agreed_amount_sar: e.target.value })}
              />
              {(() => {
                const chosenPlan = plans.find((p) => String(p.id) === createForm.plan_id);
                if (!chosenPlan || String(chosenPlan.price_sar) === createForm.agreed_amount_sar.trim()) return null;
                return (
                  <button
                    type="button"
                    onClick={() => setCreateForm((prev) => ({ ...prev, agreed_amount_sar: String(chosenPlan.price_sar) }))}
                    className="mt-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                  >
                    {tr(
                      `استخدام سعر الباقة الافتراضي (${Number(chosenPlan.price_sar).toLocaleString()} ر.س)`,
                      `Use plan price (${Number(chosenPlan.price_sar).toLocaleString()} SAR)`
                    )}
                  </button>
                );
              })()}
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

            <Field label={tr("آلية السداد في العقد", "Payment schedule")}>
              <select
                value={createForm.payment_schedule}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    payment_schedule: e.target.value as "single" | "installments",
                    installments_count: e.target.value === "installments" ? 2 : 1,
                  })
                }
                className="w-full h-10 rounded-control border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              >
                <option value="single">{tr("دفعة واحدة", "Single payment")}</option>
                <option value="installments">{tr("دفعات مجدولة", "Scheduled installments")}</option>
              </select>
            </Field>

            {createForm.payment_schedule === "installments" && (
              <Field label={tr("عدد الدفعات", "Installments count")}>
                <Input
                  type="number"
                  min={2}
                  max={12}
                  className="font-mono"
                  value={createForm.installments_count}
                  onChange={(e) => setCreateForm({ ...createForm, installments_count: Number(e.target.value) })}
                />
              </Field>
            )}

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

            <label className="sm:col-span-2 flex items-center gap-2.5 p-3 rounded-control bg-surface-muted border border-line cursor-pointer">
              <input
                type="checkbox"
                checked={createForm.is_demo}
                onChange={(e) => setCreateForm({ ...createForm, is_demo: e.target.checked })}
                className="w-4 h-4 accent-brand rounded"
              />
              <span className="text-xs font-semibold text-ink">
                {tr("وسم كجمعية نموذجية أو اختبارية (تُستبعد من مؤشرات الإيراد الحقيقية)", "Mark as demo/test (excluded from real revenue KPIs)")}
              </span>
            </label>
          </form>
        )}

        {drawer === "edit" && selectedTenant && (
          <form id="org-edit-form" onSubmit={handleEditSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr("اسم الجمعية أو الوقف", "Organization name")} required className="sm:col-span-2">
              <Input
                type="text"
                required
                value={editForm.ngo_name}
                onChange={(e) => setEditForm({ ...editForm, ngo_name: e.target.value })}
              />
            </Field>

            <Field label={tr("رقم الترخيص (NCNP)", "License number")} required>
              <Input
                type="text"
                dir="ltr"
                required
                className="font-mono text-start"
                value={editForm.license_number}
                onChange={(e) => setEditForm({ ...editForm, license_number: e.target.value })}
              />
            </Field>

            <Field label={tr("معرّف البوابة", "Portal slug")}>
              <Input
                type="text"
                dir="ltr"
                className="font-mono text-start"
                value={editForm.domain_subdomain}
                onChange={(e) => setEditForm({ ...editForm, domain_subdomain: e.target.value })}
              />
            </Field>

            <Field label={tr("اسم المدير التنفيذي", "Admin name")}>
              <Input
                type="text"
                value={editForm.admin_name}
                onChange={(e) => setEditForm({ ...editForm, admin_name: e.target.value })}
              />
            </Field>

            <Field label={tr("بريد المدير الإلكتروني", "Admin email")}>
              <Input
                type="email"
                dir="ltr"
                className="font-mono text-start"
                value={editForm.admin_email}
                onChange={(e) => setEditForm({ ...editForm, admin_email: e.target.value })}
              />
            </Field>

            <Field label={tr("جوال المدير", "Admin phone")}>
              <Input
                type="tel"
                dir="ltr"
                className="font-mono text-start"
                value={editForm.admin_phone}
                maxLength={10}
                inputMode="numeric"
                pattern="05[0-9]{8}"
                placeholder="05XXXXXXXX"
                onChange={(e) => setEditForm({ ...editForm, admin_phone: sanitizeSaudiPhone(e.target.value) })}
              />
            </Field>

            <Field label={tr("الرقم الضريبي", "Tax number")}>
              <Input
                type="text"
                dir="ltr"
                className="font-mono text-start"
                value={editForm.tax_number}
                onChange={(e) => setEditForm({ ...editForm, tax_number: e.target.value })}
              />
            </Field>

            <Field label={tr("الباقة المرجعية", "Reference plan")}>
              <select
                value={editForm.plan_id}
                onChange={(e) => setEditForm({ ...editForm, plan_id: e.target.value })}
                className="w-full h-10 rounded-control border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              >
                <option value="">{tr("اتفاق مخصص", "Custom")}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={tr("المبلغ المتفق عليه (ر.س)", "Agreed amount (SAR)")}>
              <Input
                type="number"
                min={0}
                step="0.01"
                dir="ltr"
                className="font-mono text-start"
                value={editForm.agreed_amount_sar}
                onChange={(e) => setEditForm({ ...editForm, agreed_amount_sar: e.target.value })}
              />
            </Field>

            <label className="sm:col-span-2 flex items-center gap-2.5 p-3 rounded-control bg-surface-muted border border-line cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.is_demo}
                onChange={(e) => setEditForm({ ...editForm, is_demo: e.target.checked })}
                className="w-4 h-4 accent-brand rounded"
              />
              <span className="text-xs font-semibold text-ink">
                {tr("جمعية نموذجية أو اختبارية (مستبعدة من مؤشرات الإيراد الحقيقية)", "Demo/test organization (excluded from real KPIs)")}
              </span>
            </label>
          </form>
        )}

        {drawer === "activate" && selectedTenant && (
          <form id="org-activate-form" onSubmit={handleActivateSubmit} className="space-y-4">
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

            <Field label={tr("الباقة المرجعية", "Reference plan")}>
              <select
                value={activatePlanId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setActivatePlanId(pid);
                  const found = plans.find((p) => String(p.id) === pid);
                  // Never overwrite an already entered agreed amount
                  if (activateAmount.trim() === "" && found) {
                    setActivateAmount(String(found.price_sar));
                  }
                }}
                className="w-full h-10 rounded-control border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              >
                <option value="">{tr("اتفاق مخصص", "Custom agreement")}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({Number(p.price_sar).toLocaleString()} {tr("ر.س", "SAR")})
                  </option>
                ))}
              </select>
            </Field>

            <Field label={tr("المبلغ المتفق عليه (ر.س)", "Agreed amount (SAR)")} required>
              <Input
                type="number"
                min={0}
                step="0.01"
                required
                dir="ltr"
                className="font-mono text-start"
                value={activateAmount}
                onChange={(e) => setActivateAmount(e.target.value)}
              />
              {(() => {
                const chosenPlan = plans.find((p) => String(p.id) === activatePlanId);
                if (!chosenPlan || String(chosenPlan.price_sar) === activateAmount.trim()) return null;
                return (
                  <button
                    type="button"
                    onClick={() => setActivateAmount(String(chosenPlan.price_sar))}
                    className="mt-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                  >
                    {tr(
                      `استخدام سعر الباقة الافتراضي (${Number(chosenPlan.price_sar).toLocaleString()} ر.س)`,
                      `Use plan price (${Number(chosenPlan.price_sar).toLocaleString()} SAR)`
                    )}
                  </button>
                );
              })()}
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("آلية السداد", "Payment schedule")}>
                <select
                  value={activateSchedule}
                  onChange={(e) => {
                    const v = e.target.value as "single" | "installments";
                    setActivateSchedule(v);
                    setActivateInstallments(v === "installments" ? 2 : 1);
                  }}
                  className="w-full h-10 rounded-control border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                >
                  <option value="single">{tr("دفعة واحدة", "Single payment")}</option>
                  <option value="installments">{tr("دفعات مجدولة", "Installments")}</option>
                </select>
              </Field>

              {activateSchedule === "installments" && (
                <Field label={tr("عدد الدفعات", "Installments")}>
                  <Input
                    type="number"
                    min={2}
                    max={12}
                    className="font-mono"
                    value={activateInstallments}
                    onChange={(e) => setActivateInstallments(Number(e.target.value))}
                  />
                </Field>
              )}
            </div>

            <Field label={t("subscription.activation_notes")}>
              <Textarea
                rows={3}
                value={activationNotes}
                onChange={(e) => setActivationNotes(e.target.value)}
              />
            </Field>
          </form>
        )}

        {drawer === "generate_contract" && selectedTenant && (
          <form id="org-generate-contract-form" onSubmit={handleGenerateContractSubmit} className="space-y-4">
            <Field label={tr("المبلغ المتفق عليه (ر.س)", "Agreed amount (SAR)")} required>
              <Input
                type="number"
                min={1}
                step="0.01"
                required
                dir="ltr"
                className="font-mono text-start"
                value={activateAmount}
                onChange={(e) => setActivateAmount(e.target.value)}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("آلية السداد", "Payment schedule")}>
                <select
                  value={activateSchedule}
                  onChange={(e) => {
                    const v = e.target.value as "single" | "installments";
                    setActivateSchedule(v);
                    setActivateInstallments(v === "installments" ? 4 : 1);
                  }}
                  className="w-full h-10 rounded-control border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                >
                  <option value="single">{tr("دفعة واحدة", "Single payment")}</option>
                  <option value="installments">{tr("دفعات مجدولة", "Installments")}</option>
                </select>
              </Field>

              {activateSchedule === "installments" && (
                <Field label={tr("عدد الدفعات", "Installments")}>
                  <Input
                    type="number"
                    min={2}
                    max={12}
                    className="font-mono"
                    value={activateInstallments}
                    onChange={(e) => setActivateInstallments(Number(e.target.value))}
                  />
                </Field>
              )}
            </div>

            <Field label={tr("ملاحظات العقد", "Contract notes")}>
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
                          {log.start_date ? formatArabicDate(log.start_date) : "—"} ← {log.end_date ? formatArabicDate(log.end_date) : "—"}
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
