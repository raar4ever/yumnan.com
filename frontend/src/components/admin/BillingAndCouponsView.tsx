"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { useToast } from "../ui/ToastProvider";
import { CreditCard, Receipt, Tag, Plus, RefreshCw, Trash2, Power, Users, Clock, Pencil } from "lucide-react";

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
        subtitle={tr("خطط الاشتراك، الفواتير الضريبية (VAT 15%)، وأكواد الخصم.", "Subscription plans, VAT invoices and discount codes.")}
        actions={
          <>
            <Button variant="secondary" size="icon" onClick={load} aria-label={tr("تحديث", "Refresh")} title={tr("تحديث", "Refresh")}>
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
          { id: "plans", label: tr("الباقات", "Plans"), icon: CreditCard, count: plans.length },
          { id: "invoices", label: tr("الفواتير", "Invoices"), icon: Receipt, count: invoices.length },
          { id: "coupons", label: tr("أكواد الخصم", "Coupons"), icon: Tag, count: coupons.length },
        ]}
      />

      {/* PLANS */}
      {tab === "plans" &&
        (plans.length === 0 ? (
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
                  <span className="text-3xl font-black text-brand tabular-nums">{Number(p.price_sar).toLocaleString("en-US")}</span>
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

      {/* INVOICES */}
      {tab === "invoices" &&
        (invoices.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={tr("لا توجد فواتير", "No invoices yet")}
            description={tr("ستظهر هنا الفواتير الضريبية الصادرة للجمعيات.", "Issued tax invoices will appear here.")}
            action={<Button onClick={() => setDrawer("invoice")}><Plus className="w-4 h-4" />{tr("إصدار فاتورة", "Issue invoice")}</Button>}
          />
        ) : (
          <SurfaceCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-muted text-ink-muted text-xs font-semibold">
                    <th className="py-3 px-4 text-start">{tr("رقم الفاتورة", "Invoice #")}</th>
                    <th className="py-3 px-4 text-start">{tr("الجهة", "Organization")}</th>
                    <th className="py-3 px-4 text-start">{tr("تاريخ الاستحقاق", "Due Date")}</th>
                    <th className="py-3 px-4 text-start">{tr("الإجمالي (شامل الضريبة)", "Total incl. VAT")}</th>
                    <th className="py-3 px-4 text-end">{tr("الحالة", "Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {invoices.map((inv: any) => {
                    const dueStr = inv.due_date ? String(inv.due_date).slice(0, 10) : null;
                    const isOverdue =
                      inv.status !== "paid" &&
                      dueStr &&
                      new Date(dueStr + "T23:59:59").getTime() < Date.now();
                    return (
                      <tr key={inv.id} className="hover:bg-surface-muted/60">
                        <td className="py-3 px-4 font-mono font-bold text-brand">{inv.invoice_number}</td>
                        <td className="py-3 px-4 font-semibold text-ink">{inv.tenant?.ngo_name || "—"}</td>
                        <td className="py-3 px-4 font-mono text-xs text-ink-soft" dir="ltr">
                          {dueStr || "—"}
                          {isOverdue && (
                            <span className="ms-2 inline-block px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-sans text-[10px] font-bold">
                              {tr("متأخرة", "Overdue")}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-bold text-ink tabular-nums">{Number(inv.total_sar).toLocaleString("en-US")} {currency}</td>
                        <td className="py-3 px-4 text-end">
                          <Badge tone={inv.status === "paid" ? "success" : isOverdue ? "danger" : "warning"}>
                            {inv.status === "paid"
                              ? tr("مدفوعة", "Paid")
                              : isOverdue
                              ? tr("متأخرة", "Overdue")
                              : tr("مستحقة", "Pending")}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        ))}

      {/* COUPONS */}
      {tab === "coupons" &&
        (coupons.length === 0 ? (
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
                    <span className="font-mono font-black text-base text-brand">{c.code}</span>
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
              <Field label={tr("طريقة الدفع", "Payment")}>
                <Select value={invoiceForm.payment_method} onChange={(e) => setInvoiceForm({ ...invoiceForm, payment_method: e.target.value })}>
                  <option value="bank_transfer">{tr("تحويل بنكي", "Bank transfer")}</option>
                  <option value="moyasar">Moyasar</option>
                  <option value="mada">{tr("مدى", "Mada")}</option>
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
