"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { DashboardSkeleton } from "../ui/DashboardSkeleton";
import { useToast } from "../ui/ToastProvider";
import {
  FileText,
  Receipt,
  Plus,
  RefreshCw,
  CheckCircle2,
  Printer,
  RotateCcw,
  X,
  Search,
} from "lucide-react";

type TabType = "contracts" | "receipts";

export function ContractsAndReceiptsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { showToast } = useToast();

  const [tab, setTab] = useState<TabType>("contracts");
  const [loading, setLoading] = useState(true);
  const [contracts, setContracts] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [receiptContract, setReceiptContract] = useState<any | null>(null);
  const [reverseTarget, setReverseTarget] = useState<any | null>(null);
  const [printContract, setPrintContract] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [contractForm, setContractForm] = useState({
    tenant_id: "",
    plan_id: "",
    contract_type: "new",
    agreed_amount_sar: "9600",
    duration_months: "12",
    start_date: new Date().toISOString().slice(0, 10),
    payment_schedule: "single",
    installments_count: "1",
    status: "draft",
    notes: "",
  });

  const [receiptForm, setReceiptForm] = useState({
    installment_id: "",
    amount_sar: "",
    payment_date: new Date().toISOString().slice(0, 10),
    payment_method: "bank_transfer",
    reference_number: "",
    notes: "",
  });

  const [reverseReason, setReverseReason] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/contracts");
      if (res?.success && res?.data) {
        setContracts(res.data.contracts || []);
        setReceipts(res.data.receipts || []);
        setTenants(res.data.tenants || []);
        setPlans(res.data.plans || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiRequest("/admin/contracts", {
        method: "POST",
        body: JSON.stringify({
          ...contractForm,
          plan_id: contractForm.plan_id || null,
          agreed_amount_sar: Number(contractForm.agreed_amount_sar) || 0,
          duration_months: Number(contractForm.duration_months) || 12,
          installments_count: contractForm.payment_schedule === "installments" ? Number(contractForm.installments_count) || 2 : 1,
        }),
      });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(isAr ? "تم إصدار العقد وجدول الدفعات والفواتير بنجاح" : "Contract issued", "success");
      setShowCreateModal(false);
      await load();
    } catch (err: any) {
      showToast(err?.message || (isAr ? "تعذر إصدار العقد" : "Failed"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleContractStatus = async (id: number, status: string) => {
    try {
      const res = await apiRequest(`/admin/contracts/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      if (res?.success) {
        showToast(isAr ? "تم تحديث حالة العقد" : "Contract status updated", "success");
        await load();
      }
    } catch {
      showToast(isAr ? "تعذر تحديث الحالة" : "Update failed", "error");
    }
  };

  const handleIssueReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptContract) return;
    try {
      setSubmitting(true);
      const res = await apiRequest("/admin/receipts", {
        method: "POST",
        body: JSON.stringify({
          contract_id: receiptContract.id,
          installment_id: receiptForm.installment_id || null,
          amount_sar: Number(receiptForm.amount_sar),
          payment_date: receiptForm.payment_date,
          payment_method: receiptForm.payment_method,
          reference_number: receiptForm.reference_number || null,
          notes: receiptForm.notes || null,
        }),
      });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(isAr ? "تم إصدار سند القبض وتحديث رصيد العقد" : "Receipt issued", "success");
      setReceiptContract(null);
      setReceiptForm({
        installment_id: "",
        amount_sar: "",
        payment_date: new Date().toISOString().slice(0, 10),
        payment_method: "bank_transfer",
        reference_number: "",
        notes: "",
      });
      await load();
    } catch (err: any) {
      showToast(err?.message || (isAr ? "تعذر إصدار السند" : "Failed"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverseReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget || !reverseReason.trim()) return;
    try {
      setSubmitting(true);
      const res = await apiRequest(`/admin/receipts/${reverseTarget.id}/reverse`, {
        method: "POST",
        body: JSON.stringify({ reason: reverseReason.trim() }),
      });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(isAr ? "تم إصدار سند عكسي وتحديث الرصيد" : "Reversal receipt issued", "success");
      setReverseTarget(null);
      setReverseReason("");
      await load();
    } catch (err: any) {
      showToast(err?.message || (isAr ? "تعذر عكس السند" : "Failed"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const statusMeta: Record<string, { ar: string; en: string; cls: string }> = {
    draft: { ar: "مسودة", en: "Draft", cls: "bg-zinc-100 text-zinc-700 border-zinc-200" },
    pending_signature: { ar: "بانتظار التوقيع", en: "Pending Signature", cls: "bg-amber-50 text-amber-800 border-amber-200" },
    signed: { ar: "موقّع", en: "Signed", cls: "bg-sky-50 text-sky-800 border-sky-200" },
    active: { ar: "سارٍ", en: "Active", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    expired: { ar: "منتهٍ", en: "Expired", cls: "bg-zinc-100 text-zinc-500 border-zinc-200" },
    cancelled: { ar: "ملغي", en: "Cancelled", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  };

  const filteredContracts = contracts.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      String(c.contract_number || "").toLowerCase().includes(q) ||
      String(c.tenant?.ngo_name || "").toLowerCase().includes(q)
    );
  });

  if (loading && contracts.length === 0 && receipts.length === 0) {
    return <DashboardSkeleton cards={3} rows={5} />;
  }

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-white text-xs text-ink focus:outline-none focus:border-brand";

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "إدارة العقود وسندات الدفعات" : "Contracts & Payment Receipts"}
        subtitle={
          isAr
            ? "دورة تعاقدية ومالية مترابطة: عقد مرقّم، جدول دفعات، فواتير ضريبية، وسندات قبض غير قابلة للحذف."
            : "End-to-end contracts, installment schedules, tax invoices, and immutable payment receipts."
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              className="p-2 rounded-xl bg-white border border-line hover:bg-surface-muted text-ink-soft cursor-pointer"
              title={isAr ? "تحديث" : "Refresh"}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? "إنشاء عقد جديد" : "New Contract"}</span>
            </button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white rounded-2xl border border-line shadow-2xs">
        <button
          type="button"
          onClick={() => setTab("contracts")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "contracts" ? "bg-brand text-white" : "text-ink-soft hover:bg-surface-muted"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isAr ? `العقود (${contracts.length})` : `Contracts (${contracts.length})`}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("receipts")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "receipts" ? "bg-brand text-white" : "text-ink-soft hover:bg-surface-muted"
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          <span>{isAr ? `سندات القبض (${receipts.length})` : `Payment Receipts (${receipts.length})`}</span>
        </button>
      </div>

      {/* TAB 1: CONTRACTS */}
      {tab === "contracts" && (
        <SurfaceCard>
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? "بحث برقم العقد أو اسم الجمعية..." : "Search contract # or organization..."}
                className={`${inputClass} ps-9`}
              />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputClass} sm:w-48`}>
              <option value="all">{isAr ? "كل الحالات" : "All Statuses"}</option>
              {Object.entries(statusMeta).map(([k, v]) => (
                <option key={k} value={k}>{isAr ? v.ar : v.en}</option>
              ))}
            </select>
          </div>

          {filteredContracts.length === 0 ? (
            <div className="py-12 text-center text-xs text-ink-muted">
              {isAr ? "لا توجد عقود مسجلة بعد. عند تفعيل أي جمعية بمبلغ متفق عليه يُنشأ العقد تلقائياً." : "No contracts recorded yet."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead>
                  <tr className="border-b border-line text-ink-muted font-semibold">
                    <th className="py-3 px-2 text-start">{isAr ? "رقم العقد" : "Contract #"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "المنظمة" : "Organization"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "الفترة" : "Period"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "القيمة / المدفوع / المتبقي" : "Total / Paid / Remaining"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "الحالة" : "Status"}</th>
                    <th className="py-3 px-2 text-end">{isAr ? "إجراءات" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredContracts.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-muted/50">
                      <td className="py-3 px-2 font-mono font-bold text-brand">
                        {c.contract_number}
                        <div className="text-[10px] text-ink-muted font-normal">{c.contract_type}</div>
                      </td>
                      <td className="py-3 px-2">
                        <div className="font-bold text-ink">{c.tenant?.ngo_name || "—"}</div>
                        <div className="text-[11px] text-ink-muted">{c.plan?.name || (isAr ? "اتفاق مخصص" : "Custom")}</div>
                      </td>
                      <td className="py-3 px-2 font-mono text-[11px] text-ink-soft" dir="ltr">
                        {c.start_date} → {c.end_date}
                      </td>
                      <td className="py-3 px-2 font-mono">
                        <div className="font-bold text-ink">{Number(c.total_amount_sar).toLocaleString()} {isAr ? "ر.س" : "SAR"}</div>
                        <div className="text-[11px] text-success">
                          {isAr ? "مدفوع:" : "Paid:"} {Number(c.paid_sar).toLocaleString()} |{" "}
                          <span className="text-warning">{isAr ? "متبقي:" : "Due:"} {Number(c.remaining_sar).toLocaleString()}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusMeta[c.status]?.cls || ""}`}>
                          {isAr ? statusMeta[c.status]?.ar || c.status : statusMeta[c.status]?.en || c.status}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          {c.status !== "active" && c.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => handleContractStatus(c.id, "active")}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold cursor-pointer"
                            >
                              {isAr ? "اعتماد وتفعيل" : "Activate"}
                            </button>
                          )}
                          {c.remaining_sar > 0 && c.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => {
                                setReceiptContract(c);
                                setReceiptForm((prev) => ({
                                  ...prev,
                                  installment_id: c.next_installment ? String(c.next_installment.id) : "",
                                  amount_sar: String(c.next_installment ? c.next_installment.amount_sar - c.next_installment.paid_amount_sar : c.remaining_sar),
                                }));
                              }}
                              className="px-2.5 py-1 rounded-lg bg-brand hover:bg-brand-hover text-white text-[11px] font-bold cursor-pointer"
                            >
                              {isAr ? "سند قبض" : "Issue Receipt"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPrintContract(c)}
                            className="p-1.5 rounded-lg border border-line bg-white hover:bg-surface-muted text-ink-soft cursor-pointer"
                            title={isAr ? "عرض / طباعة PDF" : "View / Print PDF"}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      )}

      {/* TAB 2: IMMUTABLE PAYMENT RECEIPTS */}
      {tab === "receipts" && (
        <SurfaceCard>
          {receipts.length === 0 ? (
            <div className="py-12 text-center text-xs text-ink-muted">
              {isAr ? "لا توجد سندات قبض مسجلة بعد." : "No payment receipts recorded yet."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead>
                  <tr className="border-b border-line text-ink-muted font-semibold">
                    <th className="py-3 px-2 text-start">{isAr ? "رقم السند" : "Receipt #"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "المنظمة / العقد" : "Org / Contract"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "المبلغ" : "Amount"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "الطريقة والمرجع" : "Method / Ref"}</th>
                    <th className="py-3 px-2 text-start">{isAr ? "التاريخ" : "Date"}</th>
                    <th className="py-3 px-2 text-end">{isAr ? "إجراء" : "Action"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {receipts.map((r) => {
                    const isRev = r.receipt_type === "reversal";
                    return (
                      <tr key={r.id} className={isRev ? "bg-rose-50/40" : ""}>
                        <td className="py-3 px-2 font-mono font-bold text-brand">
                          {r.receipt_number}
                          <div className="text-[10px] font-sans text-ink-muted">
                            {isRev ? (isAr ? "سند عكسي" : "Reversal") : (isAr ? "سند قبض" : "Receipt")}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="font-bold text-ink">{r.tenant?.ngo_name || "—"}</div>
                          <div className="text-[11px] font-mono text-ink-muted">{r.contract?.contract_number || "—"}</div>
                        </td>
                        <td className={`py-3 px-2 font-mono font-black ${isRev ? "text-danger" : "text-success"}`}>
                          {isRev ? "-" : "+"}{Number(r.amount_sar).toLocaleString()} {isAr ? "ر.س" : "SAR"}
                        </td>
                        <td className="py-3 px-2 text-ink-soft">
                          <div>{r.payment_method}</div>
                          <div className="text-[11px] font-mono text-ink-muted">{r.reference_number || "—"}</div>
                        </td>
                        <td className="py-3 px-2 font-mono text-ink-muted">{String(r.payment_date).slice(0, 10)}</td>
                        <td className="py-3 px-2 text-end">
                          {!isRev && (
                            <button
                              type="button"
                              onClick={() => setReverseTarget(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{isAr ? "سند عكسي" : "Reverse"}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      )}

      {/* Modal: Create Contract */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-line shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-ink">{isAr ? "إنشاء عقد اشتراك جديد" : "Create Contract"}</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 text-ink-muted cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateContract} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "المنظمة" : "Organization"}</label>
                <select required value={contractForm.tenant_id} onChange={(e) => setContractForm({ ...contractForm, tenant_id: e.target.value })} className={inputClass}>
                  <option value="">{isAr ? "اختر الجمعية / الوقف" : "Select organization"}</option>
                  {tenants.map((t) => <option key={t.id} value={t.id}>{t.ngo_name} ({t.license_number})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "الباقة" : "Plan"}</label>
                <select
                  value={contractForm.plan_id}
                  onChange={(e) => {
                    const p = plans.find((x) => String(x.id) === e.target.value);
                    setContractForm({ ...contractForm, plan_id: e.target.value, agreed_amount_sar: p ? String(p.price_sar) : contractForm.agreed_amount_sar });
                  }}
                  className={inputClass}
                >
                  <option value="">{isAr ? "اتفاق مخصص" : "Custom"}</option>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.price_sar})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "المبلغ المتفق عليه (قبل الضريبة)" : "Agreed Amount (SAR)"}</label>
                <input required type="number" min={0} value={contractForm.agreed_amount_sar} onChange={(e) => setContractForm({ ...contractForm, agreed_amount_sar: e.target.value })} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "المدة (بالأشهر)" : "Duration (Months)"}</label>
                <input required type="number" min={1} max={60} value={contractForm.duration_months} onChange={(e) => setContractForm({ ...contractForm, duration_months: e.target.value })} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "تاريخ البداية" : "Start Date"}</label>
                <input required type="date" value={contractForm.start_date} onChange={(e) => setContractForm({ ...contractForm, start_date: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "طريقة السداد" : "Payment Schedule"}</label>
                <select value={contractForm.payment_schedule} onChange={(e) => setContractForm({ ...contractForm, payment_schedule: e.target.value })} className={inputClass}>
                  <option value="single">{isAr ? "دفعة واحدة" : "Single Payment"}</option>
                  <option value="installments">{isAr ? "دفعات مجدولة" : "Installments"}</option>
                </select>
              </div>
              {contractForm.payment_schedule === "installments" && (
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "عدد الدفعات" : "Installments Count"}</label>
                  <input type="number" min={2} max={12} value={contractForm.installments_count} onChange={(e) => setContractForm({ ...contractForm, installments_count: e.target.value })} className={`${inputClass} font-mono`} />
                </div>
              )}
              <div className="sm:col-span-2">
                <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold cursor-pointer">
                  {isAr ? "إصدار العقد وجدول الدفعات والفاتورة" : "Issue Contract & Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Issue Payment Receipt */}
      {receiptContract && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-line shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-ink">
                {isAr ? `إصدار سند قبض — ${receiptContract.contract_number}` : `Issue Receipt — ${receiptContract.contract_number}`}
              </h3>
              <button type="button" onClick={() => setReceiptContract(null)} className="p-1 text-ink-muted cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleIssueReceipt} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "المبلغ المستلم (ر.س)" : "Amount Received (SAR)"}</label>
                <input required type="number" min={1} step="0.01" value={receiptForm.amount_sar} onChange={(e) => setReceiptForm({ ...receiptForm, amount_sar: e.target.value })} className={`${inputClass} font-mono`} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "تاريخ الاستلام" : "Payment Date"}</label>
                  <input required type="date" value={receiptForm.payment_date} onChange={(e) => setReceiptForm({ ...receiptForm, payment_date: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "طريقة الدفع" : "Method"}</label>
                  <select value={receiptForm.payment_method} onChange={(e) => setReceiptForm({ ...receiptForm, payment_method: e.target.value })} className={inputClass}>
                    <option value="bank_transfer">{isAr ? "تحويل بنكي" : "Bank Transfer"}</option>
                    <option value="mada">{isAr ? "مدى" : "Mada"}</option>
                    <option value="apple_pay">Apple Pay</option>
                    <option value="cash">{isAr ? "نقداً" : "Cash"}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">{isAr ? "رقم المرجع / الحوالة" : "Reference Number"}</label>
                <input type="text" dir="ltr" value={receiptForm.reference_number} onChange={(e) => setReceiptForm({ ...receiptForm, reference_number: e.target.value })} className={`${inputClass} font-mono`} />
              </div>
              <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-bold cursor-pointer">
                {isAr ? "تأكيد وإصدار سند القبض" : "Confirm & Issue Receipt"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reverse Receipt */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-line shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-danger">
                {isAr ? `إصدار سند عكسي لـ ${reverseTarget.receipt_number}` : `Reverse ${reverseTarget.receipt_number}`}
              </h3>
              <button type="button" onClick={() => setReverseTarget(null)} className="p-1 text-ink-muted cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-ink-soft">
              {isAr ? "لا تُحذف سندات القبض حفاظاً على الأثر المحاسبي. سيُصدر سند عكسي مرتبط به." : "Receipts cannot be deleted. A linked reversal receipt will be created."}
            </p>
            <form onSubmit={handleReverseReceipt} className="space-y-3">
              <textarea required rows={3} value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} placeholder={isAr ? "سبب العكس / الإلغاء..." : "Reason for reversal..."} className={inputClass} />
              <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-danger text-white text-xs font-bold cursor-pointer">
                {isAr ? "تأكيد إصدار السند العكسي" : "Confirm Reversal"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Contract Preview Modal */}
      {printContract && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-line shadow-2xl w-full max-w-2xl p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <h3 className="text-lg font-black text-brand">
                  {isAr ? "عقد اشتراك واستضافة سحابية — منصة يمنان" : "Yumnan SaaS Subscription Contract"}
                </h3>
                <div className="text-xs font-mono text-ink-muted">{printContract.contract_number}</div>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-xs font-bold cursor-pointer">
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isAr ? "طباعة / PDF" : "Print / PDF"}</span>
                </button>
                <button type="button" onClick={() => setPrintContract(null)} className="p-1.5 text-ink-muted cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-xl bg-canvas border border-line">
                <div className="text-ink-muted">{isAr ? "الطرف الأول (مزوّد الخدمة)" : "Provider"}</div>
                <div className="font-bold text-ink mt-1">{printContract.terms_snapshot?.provider_name || "شركة فلك القوت (7055666817)"}</div>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-line">
                <div className="text-ink-muted">{isAr ? "الطرف الثاني (العميل)" : "Client"}</div>
                <div className="font-bold text-ink mt-1">{printContract.tenant?.ngo_name} — {printContract.tenant?.license_number}</div>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-canvas border border-line text-xs space-y-2">
              <div className="flex justify-between"><span>{isAr ? "المبلغ المتفق عليه:" : "Agreed Amount:"}</span><strong className="font-mono">{Number(printContract.agreed_amount_sar).toLocaleString()} ر.س</strong></div>
              <div className="flex justify-between"><span>{isAr ? "ضريبة القيمة المضافة:" : "VAT:"}</span><strong className="font-mono">{Number(printContract.vat_sar).toLocaleString()} ر.س</strong></div>
              <div className="flex justify-between border-t border-line pt-2 text-sm"><span className="font-bold">{isAr ? "الإجمالي المستحق:" : "Total:"}</span><strong className="font-mono text-brand">{Number(printContract.total_amount_sar).toLocaleString()} ر.س</strong></div>
              <div className="flex justify-between"><span>{isAr ? "المدة:" : "Period:"}</span><strong className="font-mono">{printContract.start_date} → {printContract.end_date} ({printContract.duration_months} شهر)</strong></div>
            </div>
            <p className="text-xs text-ink-soft leading-relaxed">
              {printContract.terms_snapshot?.scope}
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-800 pt-2 border-t border-line">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? "نسخة موثّقة آلياً ومرتبطة بسجل الإدارة وجدول الدفعات." : "Automatically documented and linked to admin audit log."}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
