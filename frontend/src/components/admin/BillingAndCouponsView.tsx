"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { formatArabicDate, toRiyadhIsoDate } from "../../lib/formatDate";
import { SarAmount } from "../../lib/formatMoney";
import { DataTable, type DataTableColumn, type DataTableFilter } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { useToast } from "../ui/ToastProvider";
import { OrgLogo } from "../ui/OrgLogo";
import { CreditCard, Receipt, Tag, Plus, RefreshCw, Trash2, Power, Users, Clock, Pencil, Printer } from "lucide-react";

type SubTab = "plans" | "invoices" | "coupons";
type DrawerKind = "plan" | "invoice" | "coupon" | null;

interface PlanItem {
  id: number;
  name: string;
  code: string;
  price_sar: number;
  billing_cycle: string;
  max_users: number;
  trial_days: number;
  description?: string | null;
  is_active: boolean;
}

interface InvoiceItem {
  id: number;
  invoice_number: string;
  total_sar: number;
  status: string;
  tenant?: { ngo_name?: string } | null;
}

interface CouponItem {
  id: number;
  code: string;
  title: string;
  discount_type: string;
  discount_value: number;
  used_count: number;
  max_uses: number;
  is_active: boolean;
}

interface TenantSummary {
  id: number;
  ngo_name: string;
}

const EMPTY_PLAN = { name: "", code: "", price_sar: "", billing_cycle: "annual", max_users: "", trial_days: "14", description: "" };
const EMPTY_INVOICE = { tenant_id: "", plan_id: "", subtotal_sar: "", coupon_code: "", payment_method: "bank_transfer", status: "paid" };
const EMPTY_COUPON = { code: "", title: "", discount_type: "percentage", discount_value: "", max_uses: "", expires_at: "" };

export function BillingAndCouponsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { showToast } = useToast();
  const tr = (ar: string, en: string) => (isAr ? ar : en);

  const [tab, setTab] = useState<SubTab>("plans");
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);

  const [planForm, setPlanForm] = useState(EMPTY_PLAN);
  const [invoiceForm, setInvoiceForm] = useState(EMPTY_INVOICE);
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON);

  const cycleLabel: Record<string, string> = {
    annual: tr("سنوي", "Annual"),
    semi_annual: tr("نصف سنوي", "Semi-annual"),
    monthly: tr("شهري", "Monthly"),
  };
  const cyclePer: Record<string, string> = {
    annual: tr("/ سنة", "/ year"),
    semi_annual: tr("/ 6 أشهر", "/ 6 months"),
    monthly: tr("/ شهر", "/ month"),
  };
  const currency = tr("ر.س", "SAR");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/billing");
      if (res?.success && res?.data) {
        setPlans(res.data.plans || []);
        setInvoices(res.data.invoices || []);
        setCoupons(res.data.coupons || []);
        setTenants(res.data.tenants || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const closeDrawer = () => {
    setDrawer(null);
    setEditingPlanId(null);
  };

  const submit = async (path: string, method: string, body: object, okMsg: string, after: () => void) => {
    try {
      setSubmitting(true);
      const res = await apiRequest(path, { method, body: JSON.stringify(body) });
      if (!res?.success) throw new Error(res?.message || tr("تعذّر الحفظ", "Failed"));
      showToast(okMsg, "success");
      after();
      closeDrawer();
      await load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const openNewPlan = () => {
    setPlanForm(EMPTY_PLAN);
    setEditingPlanId(null);
    setDrawer("plan");
  };

  const openEditPlan = (p: PlanItem) => {
    setPlanForm({
      name: p.name || "",
      code: p.code || "",
      price_sar: String(p.price_sar ?? ""),
      billing_cycle: p.billing_cycle || "annual",
      max_users: String(p.max_users ?? ""),
      trial_days: String(p.trial_days ?? ""),
      description: p.description || "",
    });
    setEditingPlanId(p.id);
    setDrawer("plan");
  };

  const savePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPlanId) {
      const rest = {
        name: planForm.name,
        price_sar: planForm.price_sar,
        billing_cycle: planForm.billing_cycle,
        max_users: planForm.max_users,
        trial_days: planForm.trial_days,
        description: planForm.description,
      };
      return submit(`/admin/plans/${editingPlanId}`, "PUT", rest, tr("تم تحديث الباقة", "Plan updated"), () => {});
    }
    return submit("/admin/plans", "POST", planForm, tr("تمت إضافة الباقة", "Plan created"), () => setPlanForm(EMPTY_PLAN));
  };

  const togglePlan = async (p: PlanItem) => {
    await apiRequest(`/admin/plans/${p.id}`, { method: "PUT", body: JSON.stringify({ is_active: !p.is_active }) });
    await load();
  };

  const saveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    return submit(
      "/admin/invoices",
      "POST",
      { ...invoiceForm, plan_id: invoiceForm.plan_id || null },
      tr("تم إصدار الفاتورة", "Invoice issued"),
      () => setInvoiceForm(EMPTY_INVOICE)
    );
  };

  const saveCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    return submit(
      "/admin/coupons",
      "POST",
      { ...couponForm, expires_at: couponForm.expires_at || null },
      tr("تم إنشاء كود الخصم", "Coupon created"),
      () => setCouponForm(EMPTY_COUPON)
    );
  };

  const toggleCoupon = async (id: number) => {
    await apiRequest(`/admin/coupons/${id}/toggle`, { method: "PUT" });
    await load();
  };

  const deleteCoupon = async (id: number) => {
    await apiRequest(`/admin/coupons/${id}`, { method: "DELETE" });
    showToast(tr("تم حذف الكود", "Coupon deleted"), "success");
    await load();
  };

  const primaryAction = {
    plans: { label: tr("باقة جديدة", "New plan"), onClick: openNewPlan },
    invoices: { label: tr("إصدار فاتورة", "Issue invoice"), onClick: () => setDrawer("invoice") },
    coupons: { label: tr("كود خصم جديد", "New coupon"), onClick: () => setDrawer("coupon") },
  }[tab];

  const formId = `billing-form-${drawer}`;
  const drawerTitle = {
    plan: editingPlanId ? tr("تعديل الباقة", "Edit plan") : tr("باقة جديدة", "New plan"),
    invoice: tr("إصدار فاتورة", "Issue invoice"),
    coupon: tr("كود خصم جديد", "New coupon"),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("الباقات والفواتير", "Plans & Billing")}
        subtitle={tr("خطط الاشتراك والفواتير الضريبية وأكواد الخصم", "Subscription plans, VAT invoices and coupons")}
        actions={
          <>
            <Button variant="secondary" size="icon" onClick={load} aria-label={tr("تحديث البيانات", "Refresh data")} title={tr("تحديث البيانات", "Refresh data")}>
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Button onClick={primaryAction.onClick}>
              <Plus className="w-4 h-4" />
              {primaryAction.label}
            </Button>
          </>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: "plans", label: tr("الباقات", "Plans"), icon: CreditCard, count: loading ? undefined : plans.length },
          { id: "invoices", label: tr("الفواتير", "Invoices"), icon: Receipt, count: loading ? undefined : invoices.length },
          { id: "coupons", label: tr("أكواد الخصم", "Coupons"), icon: Tag, count: loading ? undefined : coupons.length },
        ]}
      />

      {/* PLANS */}
      {tab === "plans" &&
        (loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-56 rounded-card border border-line bg-surface-muted/70 animate-pulse" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title={tr("لا توجد باقات", "No plans yet")}
            description={tr("أنشئ أول باقة اشتراك لتتمكن من إصدار الفواتير.", "Create your first plan to start invoicing.")}
            action={<Button onClick={openNewPlan}><Plus className="w-4 h-4" />{tr("باقة جديدة", "New plan")}</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-fr">
            {plans.map((p) => (
              <SurfaceCard key={p.id} className={`flex flex-col ${p.is_active ? "" : "opacity-70"}`}>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="brand">{cycleLabel[p.billing_cycle] || p.billing_cycle}</Badge>
                  <Badge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? tr("فعّالة", "Active") : tr("مخفية", "Hidden")}</Badge>
                </div>

                <h3 className="mt-4 text-base font-bold text-ink leading-snug break-words">{p.name}</h3>
                <p dir="ltr" className="mt-1 text-2xs font-mono text-ink-muted text-start">{p.code}</p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold text-brand tabular-nums">{Number(p.price_sar).toLocaleString("en-US")}</span>
                  <span className="text-sm font-semibold text-ink-soft">{currency}</span>
                  <span className="text-xs text-ink-muted">{cyclePer[p.billing_cycle]}</span>
                </div>

                <p className="mt-3 text-sm text-ink-muted leading-relaxed flex-1">{p.description}</p>

                <div className="mt-4 pt-4 border-t border-line flex items-center gap-4 text-xs text-ink-soft">
                  <span className="inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-ink-muted" />{tr(`حتى ${p.max_users} مستخدم`, `Up to ${p.max_users} users`)}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-ink-muted" />{tr(`تجربة ${p.trial_days} يوم`, `${p.trial_days}-day trial`)}</span>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <Button variant="secondary" size="sm" className="flex-1" onClick={() => openEditPlan(p)}>
                    <Pencil className="w-3.5 h-3.5" />{tr("تعديل", "Edit")}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => togglePlan(p)}>
                    <Power className="w-3.5 h-3.5" />{p.is_active ? tr("إخفاء", "Hide") : tr("تفعيل", "Activate")}
                  </Button>
                </div>
              </SurfaceCard>
            ))}
          </div>
        ))}

      {/* INVOICES (Unified DataTable) */}
      {tab === "invoices" && (
        <DataTable<any>
          data={invoices}
          loading={loading}
          getRowId={(inv) => inv.id}
          isAr={isAr}
          searchable
          searchPlaceholder={tr("بحث برقم الفاتورة أو اسم الجهة...", "Search invoice # or organization...")}
          searchFilter={(inv, q) =>
            String(inv.invoice_number || "").toLowerCase().includes(q) ||
            String(inv.tenant?.ngo_name || "").toLowerCase().includes(q)
          }
          filters={
            [
              {
                key: "status",
                label: tr("كل الحالات", "All statuses"),
                options: [
                  { value: "paid", label: tr("مدفوعة", "Paid") },
                  { value: "pending", label: tr("مستحقة", "Pending") },
                ],
                predicate: (inv, val) => (val === "paid" ? inv.status === "paid" : inv.status !== "paid"),
              },
            ] as DataTableFilter<any>[]
          }
          defaultSort={{ key: "due_date", dir: "desc" }}
          pageSize={15}
          emptyState={
            <EmptyState
              icon={Receipt}
              title={tr("لا توجد فواتير", "No invoices yet")}
              description={tr("ستظهر هنا الفواتير الضريبية الصادرة للجمعيات.", "Issued tax invoices will appear here.")}
              action={<Button onClick={() => setDrawer("invoice")}><Plus className="w-4 h-4" />{tr("إصدار فاتورة", "Issue invoice")}</Button>}
            />
          }
          columns={
            [
              {
                key: "invoice_number",
                header: tr("رقم الفاتورة", "Invoice #"),
                sticky: "start",
                nowrap: true,
                sortable: true,
                sortValue: (inv) => inv.invoice_number,
                mobileRole: "title",
                render: (inv) => <span className="font-mono font-semibold text-brand">{inv.invoice_number}</span>,
              },
              {
                key: "tenant",
                header: tr("الجهة", "Organization"),
                sortable: true,
                sortValue: (inv) => inv.tenant?.ngo_name || "",
                mobileRole: "subtitle",
                render: (inv) => (
                  <div className="flex items-center gap-2 max-w-[230px]">
                    <OrgLogo
                      logoUrl={(inv.tenant as { portal_logo_url?: string | null } | undefined)?.portal_logo_url}
                      name={inv.tenant?.ngo_name}
                      size="xs"
                    />
                    <span className="font-semibold text-ink block truncate" title={inv.tenant?.ngo_name || ""}>
                      {inv.tenant?.ngo_name || "—"}
                    </span>
                  </div>
                ),
              },
              {
                key: "due_date",
                header: tr("تاريخ الاستحقاق", "Due Date"),
                nowrap: true,
                sortable: true,
                sortValue: (inv) => inv.due_date || "",
                mobileRole: "field",
                render: (inv) => {
                  const dueStr = inv.due_date ? toRiyadhIsoDate(inv.due_date) : null;
                  return (
                    <span className="font-mono text-ink-soft">
                      {dueStr ? (isAr ? formatArabicDate(dueStr) : dueStr) : "—"}
                    </span>
                  );
                },
              },
              {
                key: "total_sar",
                header: tr("الإجمالي (شامل الضريبة)", "Total incl. VAT"),
                align: "end",
                nowrap: true,
                sortable: true,
                sortValue: (inv) => Number(inv.total_sar ?? 0),
                mobileRole: "field",
                render: (inv) => <SarAmount value={inv.total_sar} decimals={2} isAr={isAr} className="font-semibold text-ink" />,
              },
              {
                key: "status",
                header: tr("الحالة", "Status"),
                align: "center",
                nowrap: true,
                sortable: true,
                sortValue: (inv) => inv.status,
                mobileRole: "badge",
                render: (inv) => {
                  const dueStr = inv.due_date ? toRiyadhIsoDate(inv.due_date) : null;
                  const isOverdue = inv.status !== "paid" && dueStr && new Date(dueStr + "T23:59:59+03:00").getTime() < Date.now();
                  return (
                    <Badge tone={inv.status === "paid" ? "success" : isOverdue ? "danger" : "warning"}>
                      {inv.status === "paid" ? tr("مدفوعة", "Paid") : isOverdue ? tr("متأخرة", "Overdue") : tr("مستحقة", "Pending")}
                    </Badge>
                  );
                },
              },
            ] as DataTableColumn<any>[]
          }
          onRowClick={(inv) => setSelectedInvoice(inv)}
          renderRowActions={(inv) => ({
            primary: {
              id: "view",
              label: tr("عرض", "View"),
              onClick: () => setSelectedInvoice(inv),
            },
          })}
        />
      )}

      <Drawer
        open={selectedInvoice !== null}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice ? `${tr("تفاصيل الفاتورة", "Invoice Details")} ${selectedInvoice.invoice_number}` : ""}
        description={selectedInvoice?.tenant?.ngo_name || undefined}
      >
        {selectedInvoice && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 p-3.5 rounded-card bg-surface border border-line">
              <OrgLogo
                logoUrl={(selectedInvoice.tenant as { portal_logo_url?: string | null } | undefined)?.portal_logo_url}
                name={selectedInvoice.tenant?.ngo_name}
                size="md"
              />
              <div className="min-w-0">
                <div className="text-sm font-bold text-ink truncate">
                  {selectedInvoice.tenant?.ngo_name || "—"}
                </div>
                <div className="text-xs text-ink-muted font-mono">
                  {selectedInvoice.invoice_number}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-card bg-surface-muted border border-line">
              <div>
                <span className="text-ink-muted block">{tr("رقم الفاتورة", "Invoice #")}</span>
                <span className="font-mono font-semibold text-brand">{selectedInvoice.invoice_number}</span>
              </div>
              <div>
                <span className="text-ink-muted block">{tr("الحالة", "Status")}</span>
                <Badge tone={selectedInvoice.status === "paid" ? "success" : "warning"} className="mt-0.5">
                  {selectedInvoice.status === "paid" ? tr("مدفوعة", "Paid") : tr("مستحقة", "Pending")}
                </Badge>
              </div>
              <div>
                <span className="text-ink-muted block">{tr("الجهة", "Organization")}</span>
                <span className="font-semibold text-ink">{selectedInvoice.tenant?.ngo_name || "—"}</span>
              </div>
              <div>
                <span className="text-ink-muted block">{tr("تاريخ الاستحقاق", "Due Date")}</span>
                <span className="font-mono text-ink">
                  {selectedInvoice.due_date ? formatArabicDate(selectedInvoice.due_date) : "—"}
                </span>
              </div>
              <div className="col-span-2 pt-2 border-t border-line flex items-center justify-between">
                <span className="text-ink-muted font-semibold">{tr("الإجمالي (شامل الضريبة 15%)", "Total (incl. 15% VAT)")}</span>
                <SarAmount value={selectedInvoice.total_sar} decimals={2} isAr={isAr} className="text-base font-bold text-ink" />
              </div>
            </div>
            <div className="flex justify-end print:hidden">
              <Button type="button" variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>{tr("طباعة الفاتورة", "Print Invoice")}</span>
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      {/* COUPONS */}
      {tab === "coupons" &&
        (loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[0, 1].map((i) => (
              <div key={i} className="h-24 rounded-card border border-line bg-surface-muted/70 animate-pulse" />
            ))}
          </div>
        ) : coupons.length === 0 ? (
          <EmptyState
            icon={Tag}
            title={tr("لا توجد أكواد خصم", "No coupons yet")}
            description={tr("أنشئ كود خصم لحملاتك الترويجية.", "Create a code for your promotions.")}
            action={<Button onClick={() => setDrawer("coupon")}><Plus className="w-4 h-4" />{tr("كود خصم جديد", "New coupon")}</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {coupons.map((c) => (
              <SurfaceCard key={c.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-base text-brand">{c.code}</span>
                    <Badge tone={c.is_active ? "success" : "neutral"}>{c.is_active ? tr("نشط", "Active") : tr("معطّل", "Disabled")}</Badge>
                  </div>
                  <p className="text-sm text-ink-soft mt-1 truncate">
                    {c.title} · {c.discount_type === "percentage" ? `${c.discount_value}%` : `${c.discount_value} ${currency}`}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">{tr(`استُخدم ${c.used_count} من ${c.max_uses}`, `Used ${c.used_count} of ${c.max_uses}`)}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button variant="secondary" size="icon" onClick={() => toggleCoupon(c.id)} aria-label={tr("تبديل الحالة", "Toggle")} title={tr("تبديل الحالة", "Toggle")}>
                    <Power className="w-4 h-4" />
                  </Button>
                  <Button variant="danger-soft" size="icon" onClick={() => deleteCoupon(c.id)} aria-label={tr("حذف", "Delete")} title={tr("حذف", "Delete")}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </SurfaceCard>
            ))}
          </div>
        ))}

      {/* DRAWER FORMS */}
      <Drawer
        open={drawer !== null}
        onClose={closeDrawer}
        title={drawer ? drawerTitle[drawer] : ""}
        footer={
          <div className="flex gap-2">
            <Button type="submit" form={formId} disabled={submitting} className="flex-1">
              {tr("حفظ", "Save")}
            </Button>
            <Button variant="secondary" onClick={closeDrawer}>{tr("إلغاء", "Cancel")}</Button>
          </div>
        }
      >
        {drawer === "plan" && (
          <form id={formId} onSubmit={savePlan} className="space-y-4">
            <Field label={tr("اسم الباقة", "Plan name")} required>
              <Input required value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
            </Field>
            <Field label={tr("المعرّف", "Plan code")} required hint={tr("معرّف فريد بالأحرف الإنجليزية، لا يمكن تغييره لاحقاً.", "Unique identifier, cannot be changed later.")}>
              <Input required dir="ltr" disabled={!!editingPlanId} className="font-mono uppercase" value={planForm.code} onChange={(e) => setPlanForm({ ...planForm, code: e.target.value.toUpperCase() })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={`${tr("السعر", "Price")} (${currency})`} required>
                <Input required type="number" min={0} value={planForm.price_sar} onChange={(e) => setPlanForm({ ...planForm, price_sar: e.target.value })} />
              </Field>
              <Field label={tr("دورة الفوترة", "Billing cycle")}>
                <Select value={planForm.billing_cycle} onChange={(e) => setPlanForm({ ...planForm, billing_cycle: e.target.value })}>
                  <option value="annual">{cycleLabel.annual}</option>
                  <option value="semi_annual">{cycleLabel.semi_annual}</option>
                  <option value="monthly">{cycleLabel.monthly}</option>
                </Select>
              </Field>
              <Field label={tr("الحد الأقصى للمستخدمين", "Max users")}>
                <Input type="number" min={1} value={planForm.max_users} onChange={(e) => setPlanForm({ ...planForm, max_users: e.target.value })} />
              </Field>
              <Field label={tr("أيام التجربة", "Trial days")}>
                <Input type="number" min={0} max={90} value={planForm.trial_days} onChange={(e) => setPlanForm({ ...planForm, trial_days: e.target.value })} />
              </Field>
            </div>
            <Field label={tr("الوصف", "Description")}>
              <Textarea rows={3} maxLength={1000} value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} />
            </Field>
          </form>
        )}

        {drawer === "invoice" && (
          <form id={formId} onSubmit={saveInvoice} className="space-y-4">
            <Field label={tr("الجهة", "Organization")} required>
              <Select required value={invoiceForm.tenant_id} onChange={(e) => setInvoiceForm({ ...invoiceForm, tenant_id: e.target.value })}>
                <option value="">{tr("اختر الجهة", "Select")}</option>
                {tenants.map((t) => <option key={t.id} value={t.id}>{t.ngo_name}</option>)}
              </Select>
            </Field>
            <Field label={tr("الباقة", "Plan")}>
              <Select
                value={invoiceForm.plan_id}
                onChange={(e) => {
                  const p = plans.find((x) => String(x.id) === e.target.value);
                  setInvoiceForm({ ...invoiceForm, plan_id: e.target.value, subtotal_sar: p ? String(p.price_sar) : invoiceForm.subtotal_sar });
                }}
              >
                <option value="">{tr("بدون باقة", "No plan")}</option>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            <Field label={`${tr("المبلغ قبل الضريبة", "Subtotal")} (${currency})`} required hint={tr("تُضاف ضريبة القيمة المضافة 15% تلقائياً.", "15% VAT is added automatically.")}>
              <Input required type="number" min={0} value={invoiceForm.subtotal_sar} onChange={(e) => setInvoiceForm({ ...invoiceForm, subtotal_sar: e.target.value })} />
            </Field>
            <Field label={tr("كود الخصم", "Coupon code")}>
              <Input dir="ltr" className="font-mono" value={invoiceForm.coupon_code} onChange={(e) => setInvoiceForm({ ...invoiceForm, coupon_code: e.target.value.toUpperCase() })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("طريقة التحصيل", "Collection method")}>
                <Select value={invoiceForm.payment_method} onChange={(e) => setInvoiceForm({ ...invoiceForm, payment_method: e.target.value })}>
                  <option value="bank_transfer">{tr("تحويل بنكي", "Bank transfer")}</option>
                  <option value="cheque">{tr("شيك", "Cheque")}</option>
                  <option value="cash">{tr("نقدي", "Cash")}</option>
                </Select>
              </Field>
              <Field label={tr("الحالة", "Status")}>
                <Select value={invoiceForm.status} onChange={(e) => setInvoiceForm({ ...invoiceForm, status: e.target.value })}>
                  <option value="paid">{tr("مدفوعة", "Paid")}</option>
                  <option value="pending">{tr("معلّقة", "Pending")}</option>
                </Select>
              </Field>
            </div>
          </form>
        )}

        {drawer === "coupon" && (
          <form id={formId} onSubmit={saveCoupon} className="space-y-4">
            <Field label={tr("الكود", "Code")} required>
              <Input required dir="ltr" className="font-mono uppercase" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} />
            </Field>
            <Field label={tr("اسم الحملة", "Campaign")} required>
              <Input required value={couponForm.title} onChange={(e) => setCouponForm({ ...couponForm, title: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("نوع الخصم", "Type")}>
                <Select value={couponForm.discount_type} onChange={(e) => setCouponForm({ ...couponForm, discount_type: e.target.value })}>
                  <option value="percentage">{tr("نسبة %", "Percent %")}</option>
                  <option value="fixed">{tr("مبلغ ثابت", `Fixed ${currency}`)}</option>
                </Select>
              </Field>
              <Field label={tr("القيمة", "Value")} required>
                <Input required type="number" min={0} value={couponForm.discount_value} onChange={(e) => setCouponForm({ ...couponForm, discount_value: e.target.value })} />
              </Field>
              <Field label={tr("عدد مرات الاستخدام", "Max uses")}>
                <Input type="number" min={1} value={couponForm.max_uses} onChange={(e) => setCouponForm({ ...couponForm, max_uses: e.target.value })} />
              </Field>
              <Field label={tr("تاريخ الانتهاء", "Expires")}>
                <Input type="date" value={couponForm.expires_at} onChange={(e) => setCouponForm({ ...couponForm, expires_at: e.target.value })} />
              </Field>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
