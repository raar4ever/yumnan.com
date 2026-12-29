"use client";
import { offsetRiyadhIso, todayRiyadhIso } from "../../lib/formatDate";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Drawer } from "../ui/Drawer";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { Calendar, CheckCircle2, Plus, ShieldCheck } from "lucide-react";

interface DeadlineRow {
  id: number;
  title: string;
  category: string;
  due_date: string;
  status: "pending" | "completed" | "overdue";
  owner_name: string | null;
  evidence_url: string | null;
  notes: string | null;
}

const CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  license: { ar: "ترخيص الجمعية", en: "NGO License" },
  general_assembly: { ar: "الجمعية العمومية", en: "General Assembly" },
  financial_statements: { ar: "القوائم المالية المدققة", en: "Audited Financials" },
  ncnp_report: { ar: "تقارير المركز الوطني", en: "NCNP Reports" },
  other: { ar: "التزام آخر", en: "Other" },
};

export function ComplianceCalendarPanel({
  isAr,
  hasStandards,
  onSeeded,
}: {
  isAr: boolean;
  hasStandards: boolean;
  onSeeded: () => void;
}) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { data: master, getReferenceOptions, quickCreateReference } = useMasterData();
  const [deadlines, setDeadlines] = useState<DeadlineRow[]>([]);
  const [openModal, setOpenModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    category: "ncnp_report",
    due_date: todayRiyadhIso(),
    owner_user_id: "",
    owner_name: "",
    regulatory_body_id: "",
    evidence_url: "",
    notes: "",
  });

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ success?: boolean; data?: DeadlineRow[] }>("/tenant/governance/deadlines");
      if (res?.success && Array.isArray(res.data)) setDeadlines(res.data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSeed = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/compliance-tracker/seed-ncnp", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setFeedback(res?.message || tr("تم تحميل معايير المركز الوطني", "NCNP standards loaded"));
      onSeeded();
    } finally {
      setSeeding(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest("/tenant/governance/deadlines", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          owner_user_id: form.owner_user_id ? Number(form.owner_user_id) : null,
          regulatory_body_id: form.regulatory_body_id ? Number(form.regulatory_body_id) : null,
        }),
      });
      setOpenModal(false);
      setForm({
        title: "",
        category: "ncnp_report",
        due_date: todayRiyadhIso(),
        owner_user_id: "",
        owner_name: "",
        regulatory_body_id: "",
        evidence_url: "",
        notes: "",
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleMarkDone = async (id: number) => {
    await apiRequest(`/tenant/governance/deadlines/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status: "completed" }),
    });
    await load();
  };

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
        <div>
          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
            <Calendar className="w-4 h-4 text-brand" />
            <span>{tr("تقويم الالتزامات", "Compliance Calendar")}</span>
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            {tr("متابعة مواعيد الترخيص، الجمعية العمومية، القوائم المالية، وتقارير المركز الوطني.", "Track license renewals, general assembly, audited financials, and NCNP filings.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!hasStandards && (
            <Button size="sm" variant="accent" disabled={seeding} onClick={handleSeed}>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{seeding ? tr("جارٍ التهيئة...", "Loading...") : tr("تحميل معايير المركز الوطني", "Load NCNP Standards")}</span>
            </Button>
          )}
          <Button size="sm" onClick={() => setOpenModal(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("إضافة التزام", "Add Obligation")}</span>
          </Button>
        </div>
      </div>

      {(() => {
        const today = todayRiyadhIso();
        const in30 = offsetRiyadhIso(30);
        const urgent = deadlines.filter((d) => d.status !== "completed" && d.due_date <= in30);
        if (urgent.length === 0) return null;
        return (
          <div className="p-3 rounded-control bg-amber-50 border border-amber-200 text-xs text-amber-950 font-semibold">
            {tr(
              `تنبيه مواعيد الامتثال: يوجد ${urgent.length} التزام مستحق خلال 30 يوماً أو متأخر (${urgent.map((u) => `${u.title} — ${u.due_date}`).join("، ")}).`,
              `Compliance Alert: ${urgent.length} obligation(s) due within 30 days or overdue.`
            )}
          </div>
        );
      })()}

      {feedback && (
        <div className="p-3 rounded-control bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      {deadlines.length === 0 ? (
        <div className="py-6 px-4 text-center rounded-control border border-dashed border-line bg-surface-muted/30 space-y-3">
          <p className="text-xs text-ink-muted">
            {tr("لا توجد التزامات مجدولة بعد. أضف موعد تجديد الترخيص أو اجتماع الجمعية العمومية القادم.", "No compliance obligations scheduled yet.")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button size="sm" onClick={() => setOpenModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>{tr("إضافة التزام", "Add Obligation")}</span>
            </Button>
            {!hasStandards && (
              <Button size="sm" variant="secondary" disabled={seeding} onClick={handleSeed}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{seeding ? tr("جارٍ التهيئة...", "Loading...") : tr("تحميل معايير المركز الوطني", "Load NCNP Standards")}</span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {deadlines.map((d) => {
            const cat = CATEGORY_LABELS[d.category] ?? CATEGORY_LABELS.other;
            const isOverdue = d.status !== "completed" && d.due_date < todayRiyadhIso();
            return (
              <div key={d.id} className="p-3.5 rounded-card border border-line bg-surface-muted/40 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <Badge tone="info">{isAr ? cat.ar : cat.en}</Badge>
                  <Badge tone={d.status === "completed" ? "success" : isOverdue ? "danger" : "warning"}>
                    {d.status === "completed"
                      ? tr("مكتمل", "Completed")
                      : isOverdue
                      ? tr("متأخر", "Overdue")
                      : tr("قيد المتابعة", "Pending")}
                  </Badge>
                </div>
                <h4 className="text-xs font-bold text-ink">{d.title}</h4>
                <div className="flex items-center justify-between text-2xs text-ink-muted font-mono">
                  <span>{tr("الاستحقاق:", "Due:")} {d.due_date}</span>
                  <span>{d.owner_name || "—"}</span>
                </div>
                {d.status !== "completed" && (
                  <div className="pt-2 border-t border-line flex justify-end">
                    <Button size="sm" variant="secondary" onClick={() => handleMarkDone(d.id)}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{tr("تحديد كمكتمل", "Mark Completed")}</span>
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Drawer
        open={openModal}
        onClose={() => setOpenModal(false)}
        title={tr("إضافة التزام في تقويم الامتثال", "Add Compliance Obligation")}
        className="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpenModal(false)}>
              {tr("إلغاء", "Cancel")}
            </Button>
            <Button type="submit" form="add-deadline-form" disabled={busy}>
              {busy ? tr("جارٍ الحفظ...", "Saving...") : tr("حفظ الالتزام", "Save")}
            </Button>
          </div>
        }
      >
        <form id="add-deadline-form" onSubmit={handleAdd} className="space-y-4">
          <Field label={tr("عنوان الالتزام", "Title")} required>
            <Input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("التصنيف", "Category")}>
              <Select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="license">{tr("ترخيص الجمعية", "NGO License")}</option>
                <option value="general_assembly">{tr("الجمعية العمومية", "General Assembly")}</option>
                <option value="financial_statements">{tr("القوائم المالية المدققة", "Audited Financials")}</option>
                <option value="ncnp_report">{tr("تقارير المركز الوطني", "NCNP Reports")}</option>
                <option value="other">{tr("أخرى", "Other")}</option>
              </Select>
            </Field>
            <Field label={tr("تاريخ الاستحقاق", "Due Date")} required>
              <Input
                type="date"
                required
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="font-mono"
              />
            </Field>
          </div>
          <Field label={tr("الجهة الرقابية", "Regulatory Body")}>
            <SearchableSelect
              options={getReferenceOptions("regulatory_body", undefined, "id")}
              value={form.regulatory_body_id}
              onChange={(val) => setForm({ ...form, regulatory_body_id: val })}
              placeholder={tr("اختر الجهة الرقابية...", "Select regulatory body...")}
              isAr={isAr}
              onQuickCreate={(name) => quickCreateReference("regulatory_body", name, undefined, "id")}
            />
          </Field>
          <Field label={tr("مالك الالتزام (المستخدم / الموظف)", "Owner")}>
            <SearchableSelect
              options={[
                ...master.users.map((u) => ({
                  value: String(u.id),
                  label: u.name,
                  sublabel: u.email,
                })),
                ...master.employees
                  .filter((emp) => !master.users.some((u) => u.name === emp.full_name))
                  .map((emp) => ({
                    value: `emp:${emp.id}`,
                    label: emp.full_name,
                    sublabel: emp.job_title,
                  })),
              ]}
              value={form.owner_user_id}
              onChange={(val, opt) =>
                setForm({
                  ...form,
                  owner_user_id: val.startsWith("emp:") ? "" : val,
                  owner_name: opt?.label || "",
                })
              }
              placeholder={tr("اختر المسؤول...", "Select owner...")}
              isAr={isAr}
            />
          </Field>
          <Field label={tr("رابط الدليل / المستند (اختياري)", "Evidence URL (optional)")}>
            <Input
              type="text"
              dir="ltr"
              value={form.evidence_url}
              onChange={(e) => setForm({ ...form, evidence_url: e.target.value })}
              className="font-mono"
            />
          </Field>
          <Field label={tr("ملاحظات", "Notes")}>
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>
    </SurfaceCard>
  );
}
