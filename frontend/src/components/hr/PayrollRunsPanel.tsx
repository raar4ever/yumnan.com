"use client";
import { nowRiyadhMonth } from "../../lib/formatDate";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Drawer } from "../ui/Drawer";
import { Field, Input, Select } from "../ui/Field";
import { CheckCircle2, FileCheck2, Plus, RefreshCw } from "lucide-react";

interface PayrollRunRow {
  id: number;
  payroll_month: string;
  status: "draft" | "approved" | "paid";
  employees_count: number;
  gross_salaries: number;
  employee_gosi: number;
  employer_gosi: number;
  eosb_provision: number;
  absence_deductions?: number;
  net_salaries: number;
  payment_reference: string | null;
  journal_entry?: { id: number; entry_number: string } | null;
}

export function PayrollRunsPanel({ isAr, currency }: { isAr: boolean; currency: string }) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const [runs, setRuns] = useState<PayrollRunRow[]>([]);
  const [month, setMonth] = useState(nowRiyadhMonth());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [payModal, setPayModal] = useState<{
    id: number;
    month: string;
    net: number;
    payment_method: "wps" | "bank_transfer" | "cash";
    payment_reference: string;
  } | null>(null);

  const loadRuns = useCallback(async () => {
    try {
      const res = await apiRequest<{ success?: boolean; data?: PayrollRunRow[] }>("/tenant/hr/payroll-runs");
      if (res?.success && Array.isArray(res.data)) setRuns(res.data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const handleCreateDraft = async () => {
    try {
      setBusy(true);
      setFeedback(null);
      const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/hr/payroll-runs", {
        method: "POST",
        body: JSON.stringify({ month }),
      });
      setFeedback({ ok: true, text: res?.message || tr("تم إنشاء مسودة المسير", "Draft created") });
      await loadRuns();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّر إنشاء المسودة", "Failed") });
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (id: number) => {
    try {
      setBusy(true);
      setFeedback(null);
      const res = await apiRequest<{ success?: boolean; message?: string }>(`/tenant/hr/payroll-runs/${id}/approve`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setFeedback({ ok: true, text: res?.message || tr("تم اعتماد المسير وترحيل القيد", "Approved & posted") });
      await loadRuns();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّر الاعتماد", "Failed") });
    } finally {
      setBusy(false);
    }
  };

  const handleMarkPaidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal || !payModal.payment_reference.trim()) return;
    try {
      setBusy(true);
      setFeedback(null);
      const res = await apiRequest<{ success?: boolean; message?: string }>(`/tenant/hr/payroll-runs/${payModal.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          payment_method: payModal.payment_method,
          payment_reference: payModal.payment_reference.trim(),
        }),
      });
      setPayModal(null);
      setFeedback({ ok: true, text: res?.message || tr("تم توثيق الصرف بنجاح", "Marked as paid") });
      await loadRuns();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّر توثيق الصرف", "Failed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-ink">
            {tr("سجل مسيرات الرواتب الشهرية (مسودة ← اعتماد وترحيل ← مدفوع)", "Monthly Payroll Runs (Draft → Approved → Paid)")}
          </h4>
          <p className="text-xs text-ink-muted mt-0.5">
            {tr("يمنع تكرار نفس الشهر ويحسب تلقائياً حصة صاحب العمل (11.75%) ومخصص نهاية الخدمة (EOSB).", "Prevents duplicate months; auto-calculates employer GOSI (11.75%) and EOSB provision.")}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-9 px-3 rounded-control border border-line bg-surface text-xs font-mono text-ink"
          />
          <Button size="sm" variant="accent" disabled={busy} onClick={handleCreateDraft}>
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("مسودة مسير", "New Draft")}</span>
          </Button>
          <Button size="icon" variant="secondary" onClick={loadRuns} aria-label="refresh">
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {feedback && (
        <div className={`p-3 rounded-control border text-xs font-semibold ${feedback.ok ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-rose-50 border-rose-200 text-rose-800"}`}>
          {feedback.text}
        </div>
      )}

      {runs.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center">
          {tr("لا توجد مسيرات رواتب مسجلة بعد. أنشئ مسودة للشهر الحالي للبدء.", "No payroll runs yet. Create a draft for the current month.")}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="bg-surface-muted text-ink-muted font-semibold border-b border-line">
                <th className="py-2.5 px-3 text-start">{tr("الشهر", "Month")}</th>
                <th className="py-2.5 px-3 text-start">{tr("الموظفون", "Staff")}</th>
                <th className="py-2.5 px-3 text-start">{tr("الإجمالي", "Gross")}</th>
                <th className="py-2.5 px-3 text-start">{tr("تأمينات (موظف/منشأة)", "GOSI (Emp/Er)")}</th>
                <th className="py-2.5 px-3 text-start">{tr("مخصص نهاية الخدمة", "EOSB")}</th>
                <th className="py-2.5 px-3 text-start">{tr("خصم الغياب", "Absence Ded.")}</th>
                <th className="py-2.5 px-3 text-start">{tr("الصافي", "Net")}</th>
                <th className="py-2.5 px-3 text-start">{tr("الحالة / القيد", "Status / JE")}</th>
                <th className="py-2.5 px-3 text-end">{tr("إجراء", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {runs.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-3 font-mono font-bold text-brand">{r.payroll_month}</td>
                  <td className="py-2.5 px-3 font-mono">{r.employees_count}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold">
                    {Number(r.gross_salaries).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-ink-soft">
                    {Number(r.employee_gosi).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {Number(r.employer_gosi).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-ink-soft">
                    {Number(r.eosb_provision).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-rose-700">
                    {Number(r.absence_deductions ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-success">
                    {Number(r.net_salaries).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge tone={r.status === "paid" ? "success" : r.status === "approved" ? "info" : "warning"}>
                        {r.status === "paid" ? tr("مدفوع", "Paid") : r.status === "approved" ? tr("معتمد", "Approved") : tr("مسودة", "Draft")}
                      </Badge>
                      {r.journal_entry?.entry_number && (
                        <Badge tone="neutral" className="font-mono text-[10px]">{r.journal_entry.entry_number}</Badge>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-end">
                    {r.status === "draft" && (
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={async () => {
                            try {
                              setBusy(true);
                              setFeedback(null);
                              const res = await apiRequest<{ message?: string }>(`/tenant/hr/payroll-runs/${r.id}/recalculate`, {
                                method: "POST",
                                body: JSON.stringify({}),
                              });
                              setFeedback({ ok: true, text: res?.message || tr("تمت إعادة الاحتساب", "Recalculated") });
                              await loadRuns();
                            } catch (err: unknown) {
                              setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّر الاحتساب", "Failed") });
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{tr("إعادة احتساب", "Recalculate")}</span>
                        </Button>
                        <Button size="sm" variant="accent" disabled={busy} onClick={() => handleApprove(r.id)}>
                          <FileCheck2 className="w-3.5 h-3.5" />
                          <span>{tr("اعتماد وترحيل", "Approve")}</span>
                        </Button>
                      </div>
                    )}
                    {r.status === "approved" && (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busy}
                        onClick={() =>
                          setPayModal({
                            id: r.id,
                            month: r.payroll_month,
                            net: Number(r.net_salaries),
                            payment_method: "wps",
                            payment_reference: "",
                          })
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{tr("توثيق الصرف", "Mark Paid")}</span>
                      </Button>
                    )}
                    {r.status === "paid" && (
                      <span dir="ltr" className="text-[11px] font-mono text-ink-muted">{r.payment_reference || "—"}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={payModal !== null}
        onClose={() => setPayModal(null)}
        title={tr("توثيق سداد مسير الرواتب", "Record Payroll Payment")}
        description={
          payModal
            ? tr(
                `مسير شهر ${payModal.month} — الصافي: ${payModal.net.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`,
                `Month ${payModal.month} — Net: ${payModal.net.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
              )
            : undefined
        }
        className="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setPayModal(null)}>
              {tr("إلغاء", "Cancel")}
            </Button>
            <Button
              type="submit"
              form="payroll-mark-paid-form"
              variant="primary"
              disabled={busy || !payModal?.payment_reference.trim()}
            >
              {busy ? tr("جارٍ الحفظ...", "Saving...") : tr("تأكيد السداد", "Confirm Payment")}
            </Button>
          </div>
        }
      >
        {payModal && (
          <form id="payroll-mark-paid-form" onSubmit={handleMarkPaidSubmit} className="space-y-4">
            <Field label={tr("طريقة السداد", "Payment method")} required>
              <Select
                value={payModal.payment_method}
                onChange={(e) =>
                  setPayModal({
                    ...payModal,
                    payment_method: e.target.value as "wps" | "bank_transfer" | "cash",
                  })
                }
              >
                <option value="wps">{tr("نظام حماية الأجور (مُدد / WPS)", "WPS / Mudad")}</option>
                <option value="bank_transfer">{tr("تحويل بنكي مباشر", "Direct Bank Transfer")}</option>
                <option value="cash">{tr("نقدي", "Cash")}</option>
              </Select>
            </Field>
            <Field label={tr("مرجع الحوالة / ملف حماية الأجور", "Transfer / WPS Reference")} required>
              <Input
                type="text"
                required
                dir="ltr"
                className="font-mono text-start"
                value={payModal.payment_reference}
                onChange={(e) =>
                  setPayModal({ ...payModal, payment_reference: e.target.value })
                }
              />
            </Field>
          </form>
        )}
      </Drawer>
    </SurfaceCard>
  );
}
