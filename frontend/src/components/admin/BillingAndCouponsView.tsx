"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { useToast } from "../ui/ToastProvider";
import {
  CreditCard,
  Receipt,
  Tag,
  Plus,
  RefreshCw,
  Trash2,
  Power,
} from "lucide-react";

type SubTab = "plans" | "invoices" | "coupons";

export function BillingAndCouponsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { showToast } = useToast();

  const [tab, setTab] = useState<SubTab>("plans");
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);

  // Forms
  const [newPlan, setNewPlan] = useState({ name: "", code: "", price_sar: "9600", billing_cycle: "annual", max_users: "50", description: "" });
  const [newInvoice, setNewInvoice] = useState({ tenant_id: "", plan_id: "", subtotal_sar: "9600", coupon_code: "", payment_method: "bank_transfer", status: "paid" });
  const [newCoupon, setNewCoupon] = useState({ code: "", title: "", discount_type: "percentage", discount_value: "15", max_uses: "100", expires_at: "" });
  const [submitting, setSubmitting] = useState(false);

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

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiRequest("/admin/plans", { method: "POST", body: JSON.stringify(newPlan) });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(isAr ? "تمت إضافة الباقة بنجاح" : "Plan created", "success");
      setNewPlan({ name: "", code: "", price_sar: "9600", billing_cycle: "annual", max_users: "50", description: "" });
      await load();
    } catch (err: any) {
      showToast(err?.message || "Error", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiRequest("/admin/invoices", {
        method: "POST",
        body: JSON.stringify({
          ...newInvoice,
          plan_id: newInvoice.plan_id || null,
        }),
      });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(isAr ? "تم إصدار الفاتورة الضريبية بنجاح" : "Invoice issued", "success");
      setNewInvoice({ tenant_id: "", plan_id: "", subtotal_sar: "9600", coupon_code: "", payment_method: "bank_transfer", status: "paid" });
      await load();
    } catch (err: any) {
      showToast(err?.message || "Error", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiRequest("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          ...newCoupon,
          expires_at: newCoupon.expires_at || null,
        }),
      });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(isAr ? "تم إنشاء كود الخصم بنجاح" : "Coupon created", "success");
      setNewCoupon({ code: "", title: "", discount_type: "percentage", discount_value: "15", max_uses: "100", expires_at: "" });
      await load();
    } catch (err: any) {
      showToast(err?.message || "Error", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleCoupon = async (id: number) => {
    await apiRequest(`/admin/coupons/${id}/toggle`, { method: "PUT" });
    await load();
  };

  const handleDeleteCoupon = async (id: number) => {
    await apiRequest(`/admin/coupons/${id}`, { method: "DELETE" });
    showToast(isAr ? "تم حذف الكوبون" : "Coupon deleted", "success");
    await load();
  };

  const inputClass =
    "w-full px-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:border-[#1A365D]";

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "الباقات والفواتير وأكواد الخصم" : "Plans, Invoices & Coupons"}
        subtitle={
          isAr
            ? "إدارة خطط الاشتراك، الفواتير الضريبية (VAT 15%)، والحملات الترويجية للمنصة."
            : "Manage SaaS pricing plans, VAT invoices, and promotional discount codes."
        }
        actions={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isAr ? "تحديث" : "Refresh"}</span>
          </button>
        }
      />

      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white rounded-2xl border border-zinc-200/80 shadow-2xs">
        {[
          { id: "plans" as SubTab, label: isAr ? `الباقات (${plans.length})` : `Plans (${plans.length})`, icon: CreditCard },
          { id: "invoices" as SubTab, label: isAr ? `الفواتير (${invoices.length})` : `Invoices (${invoices.length})`, icon: Receipt },
          { id: "coupons" as SubTab, label: isAr ? `أكواد الخصم (${coupons.length})` : `Coupons (${coupons.length})`, icon: Tag },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tab === item.id ? "bg-[#1A365D] text-white" : "text-zinc-600 hover:bg-zinc-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* PLANS */}
      {tab === "plans" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            {plans.map((p) => (
              <SurfaceCard key={p.id}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="text-sm font-black text-zinc-900">{p.name}</div>
                    <div className="text-[11px] font-mono text-zinc-400">{p.code}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                    {p.billing_cycle}
                  </span>
                </div>
                <div className="text-2xl font-black font-mono text-[#1A365D] my-3">
                  {Number(p.price_sar).toLocaleString()} <span className="text-xs font-semibold text-zinc-500">{isAr ? "ر.س" : "SAR"}</span>
                </div>
                <p className="text-xs text-zinc-500 leading-relaxed">{p.description}</p>
                <div className="mt-4 pt-3 border-t border-zinc-100 text-[11px] text-zinc-500 flex justify-between">
                  <span>{isAr ? `حتى ${p.max_users} مستخدم` : `Up to ${p.max_users} users`}</span>
                  <span>{isAr ? `تجربة ${p.trial_days} يوم` : `${p.trial_days}d trial`}</span>
                </div>
              </SurfaceCard>
            ))}
          </div>

          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#1A365D]" />
              <span>{isAr ? "إضافة باقة جديدة" : "Add New Plan"}</span>
            </h3>
            <form onSubmit={handleCreatePlan} className="space-y-3">
              <input required value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} placeholder={isAr ? "اسم الباقة" : "Plan name"} className={inputClass} />
              <input required dir="ltr" value={newPlan.code} onChange={(e) => setNewPlan({ ...newPlan, code: e.target.value })} placeholder="PLAN-CODE" className={`${inputClass} font-mono`} />
              <div className="grid grid-cols-2 gap-2">
                <input required type="number" value={newPlan.price_sar} onChange={(e) => setNewPlan({ ...newPlan, price_sar: e.target.value })} placeholder="SAR" className={`${inputClass} font-mono`} />
                <select value={newPlan.billing_cycle} onChange={(e) => setNewPlan({ ...newPlan, billing_cycle: e.target.value })} className={inputClass}>
                  <option value="annual">{isAr ? "سنوي" : "Annual"}</option>
                  <option value="semi_annual">{isAr ? "نصف سنوي" : "Semi-Annual"}</option>
                  <option value="monthly">{isAr ? "شهري" : "Monthly"}</option>
                </select>
              </div>
              <textarea rows={2} value={newPlan.description} onChange={(e) => setNewPlan({ ...newPlan, description: e.target.value })} placeholder={isAr ? "وصف مختصر" : "Description"} className={inputClass} />
              <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-bold cursor-pointer">
                {isAr ? "حفظ الباقة" : "Save Plan"}
              </button>
            </form>
          </SurfaceCard>
        </div>
      )}

      {/* INVOICES */}
      {tab === "invoices" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SurfaceCard>
              <h3 className="text-sm font-bold text-zinc-900 mb-4">{isAr ? "سجل الفواتير الضريبية" : "Tax Invoices"}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 font-semibold">
                      <th className="py-2.5 px-2 text-start">{isAr ? "رقم الفاتورة" : "Invoice #"}</th>
                      <th className="py-2.5 px-2 text-start">{isAr ? "المنظمة" : "Organization"}</th>
                      <th className="py-2.5 px-2 text-start">{isAr ? "الإجمالي شامل الضريبة" : "Total (VAT)"}</th>
                      <th className="py-2.5 px-2 text-end">{isAr ? "الحالة" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {invoices.length === 0 ? (
                      <tr><td colSpan={4} className="py-8 text-center text-zinc-400">{isAr ? "لا توجد فواتير مسجلة بعد." : "No invoices yet."}</td></tr>
                    ) : (
                      invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2.5 px-2 font-mono font-bold text-[#1A365D]">{inv.invoice_number}</td>
                          <td className="py-2.5 px-2 font-semibold text-zinc-800">{inv.tenant?.ngo_name || "—"}</td>
                          <td className="py-2.5 px-2 font-mono font-bold text-zinc-900">
                            {Number(inv.total_sar).toLocaleString()} {isAr ? "ر.س" : "SAR"}
                          </td>
                          <td className="py-2.5 px-2 text-end">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${inv.status === "paid" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                              {inv.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-4">{isAr ? "إصدار فاتورة اشتراك" : "Issue Invoice"}</h3>
            <form onSubmit={handleCreateInvoice} className="space-y-3">
              <select required value={newInvoice.tenant_id} onChange={(e) => setNewInvoice({ ...newInvoice, tenant_id: e.target.value })} className={inputClass}>
                <option value="">{isAr ? "اختر الجمعية / الوقف" : "Select organization"}</option>
                {tenants.map((t) => <option key={t.id} value={t.id}>{t.ngo_name}</option>)}
              </select>
              <select value={newInvoice.plan_id} onChange={(e) => {
                const p = plans.find((x) => String(x.id) === e.target.value);
                setNewInvoice({ ...newInvoice, plan_id: e.target.value, subtotal_sar: p ? String(p.price_sar) : newInvoice.subtotal_sar });
              }} className={inputClass}>
                <option value="">{isAr ? "اختر الباقة (اختياري)" : "Select plan"}</option>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.price_sar})</option>)}
              </select>
              <input required type="number" value={newInvoice.subtotal_sar} onChange={(e) => setNewInvoice({ ...newInvoice, subtotal_sar: e.target.value })} placeholder={isAr ? "المبلغ قبل الضريبة" : "Subtotal SAR"} className={`${inputClass} font-mono`} />
              <input dir="ltr" value={newInvoice.coupon_code} onChange={(e) => setNewInvoice({ ...newInvoice, coupon_code: e.target.value })} placeholder={isAr ? "كود خصم (اختياري)" : "Coupon code"} className={`${inputClass} font-mono`} />
              <div className="grid grid-cols-2 gap-2">
                <select value={newInvoice.payment_method} onChange={(e) => setNewInvoice({ ...newInvoice, payment_method: e.target.value })} className={inputClass}>
                  <option value="bank_transfer">{isAr ? "تحويل بنكي" : "Bank Transfer"}</option>
                  <option value="moyasar">Moyasar</option>
                  <option value="mada">{isAr ? "مدى" : "Mada"}</option>
                </select>
                <select value={newInvoice.status} onChange={(e) => setNewInvoice({ ...newInvoice, status: e.target.value })} className={inputClass}>
                  <option value="paid">{isAr ? "مدفوعة" : "Paid"}</option>
                  <option value="pending">{isAr ? "معلقة" : "Pending"}</option>
                </select>
              </div>
              <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                {isAr ? "إصدار الفاتورة (+15% VAT)" : "Issue VAT Invoice"}
              </button>
            </form>
          </SurfaceCard>
        </div>
      )}

      {/* COUPONS */}
      {tab === "coupons" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SurfaceCard>
              <h3 className="text-sm font-bold text-zinc-900 mb-4">{isAr ? "أكواد الخصم والحملات" : "Marketing Coupons"}</h3>
              <div className="space-y-2.5">
                {coupons.length === 0 ? (
                  <div className="py-8 text-center text-xs text-zinc-400">{isAr ? "لا توجد أكواد خصم بعد." : "No coupons yet."}</div>
                ) : (
                  coupons.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm text-[#1A365D]">{c.code}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.is_active ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-600"}`}>
                            {c.is_active ? (isAr ? "نشط" : "Active") : (isAr ? "معطّل" : "Disabled")}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-600 mt-0.5">
                          {c.title} — {c.discount_type === "percentage" ? `${c.discount_value}%` : `${c.discount_value} SAR`} ({c.used_count}/{c.max_uses})
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => handleToggleCoupon(c.id)} className="p-2 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-600 cursor-pointer" title="Toggle">
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDeleteCoupon(c.id)} className="p-2 rounded-lg bg-white border border-zinc-200 hover:bg-rose-50 text-rose-600 cursor-pointer" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-4">{isAr ? "إنشاء كود خصم جديد" : "Create Coupon"}</h3>
            <form onSubmit={handleCreateCoupon} className="space-y-3">
              <input required dir="ltr" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} placeholder="RAMADAN20" className={`${inputClass} font-mono`} />
              <input required value={newCoupon.title} onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })} placeholder={isAr ? "اسم الحملة" : "Campaign title"} className={inputClass} />
              <div className="grid grid-cols-2 gap-2">
                <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className={inputClass}>
                  <option value="percentage">{isAr ? "نسبة (%)" : "Percent (%)"}</option>
                  <option value="fixed">{isAr ? "مبلغ ثابت" : "Fixed SAR"}</option>
                </select>
                <input required type="number" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} className={`${inputClass} font-mono`} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={newCoupon.max_uses} onChange={(e) => setNewCoupon({ ...newCoupon, max_uses: e.target.value })} placeholder={isAr ? "الحد الأقصى" : "Max uses"} className={`${inputClass} font-mono`} />
                <input type="date" value={newCoupon.expires_at} onChange={(e) => setNewCoupon({ ...newCoupon, expires_at: e.target.value })} className={inputClass} />
              </div>
              <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-bold cursor-pointer">
                {isAr ? "حفظ كود الخصم" : "Save Coupon"}
              </button>
            </form>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}
