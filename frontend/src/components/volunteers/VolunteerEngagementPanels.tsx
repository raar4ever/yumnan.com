"use client";
import { todayRiyadhIso } from "../../lib/formatDate";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Field, Input, Select } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { CheckCircle2, Clock, Handshake, Plus, UserCheck, XCircle } from "lucide-react";

export interface VolunteerRegistrationItem {
  id: number;
  opportunity_id?: number | null;
  opportunity_title?: string | null;
  full_name: string;
  national_id?: string | null;
  phone: string;
  email?: string | null;
  skills?: string | null;
  status: string;
  created_at?: string;
}

export interface VolunteerAttendanceItem {
  id: number;
  opportunity_id?: number | null;
  opportunity_title?: string | null;
  volunteer_name: string;
  volunteer_phone?: string | null;
  attendance_date: string;
  hours_logged: number;
  notes?: string | null;
}

export interface PartnershipItem {
  id: number;
  partner_name: string;
  partner_type: string;
  agreement_date?: string | null;
  expiry_date?: string | null;
  status: string;
  notes?: string | null;
}

export function VolunteerEngagementPanels({
  isAr,
  opportunities,
  registrations,
  attendanceLogs,
  partnerships,
  onChanged,
}: {
  isAr: boolean;
  opportunities: Array<{ id: number; title: string }>;
  registrations: VolunteerRegistrationItem[];
  attendanceLogs: VolunteerAttendanceItem[];
  partnerships: PartnershipItem[];
  onChanged: () => void;
}) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { data: master, getReferenceOptions, quickCreateReference } = useMasterData();
  const [attForm, setAttForm] = useState({
    opportunity_id: "",
    volunteer_name: "",
    volunteer_phone: "",
    attendance_date: todayRiyadhIso(),
    hours_logged: "4",
    notes: "",
  });
  const [partForm, setPartForm] = useState({
    partner_name: "",
    partner_type: "nonprofit",
    agreement_date: todayRiyadhIso(),
    expiry_date: "",
    notes: "",
  });
  const [savingAtt, setSavingAtt] = useState(false);
  const [savingPart, setSavingPart] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleRegStatus = async (id: number, status: "approved" | "rejected") => {
    try {
      await apiRequest(`/tenant/volunteers/registrations/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      setFeedback(status === "approved" ? tr("تم قبول طلب المتطوع.", "Volunteer approved.") : tr("تم رفض الطلب.", "Rejected."));
      onChanged();
    } catch {
      // ignore
    }
  };

  const handleAddAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAtt(true);
    setFeedback(null);
    try {
      await apiRequest("/tenant/volunteers/attendance", {
        method: "POST",
        body: JSON.stringify({
          opportunity_id: attForm.opportunity_id ? Number(attForm.opportunity_id) : null,
          volunteer_name: attForm.volunteer_name,
          volunteer_phone: attForm.volunteer_phone || null,
          attendance_date: attForm.attendance_date,
          hours_logged: Number(attForm.hours_logged) || 1,
          notes: attForm.notes || null,
        }),
      });
      setAttForm({
        opportunity_id: "",
        volunteer_name: "",
        volunteer_phone: "",
        attendance_date: todayRiyadhIso(),
        hours_logged: "4",
        notes: "",
      });
      setFeedback(tr("تم توثيق حضور المتطوع وساعاته بنجاح.", "Attendance logged."));
      onChanged();
    } finally {
      setSavingAtt(false);
    }
  };

  const handleAddPartnership = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPart(true);
    setFeedback(null);
    try {
      await apiRequest("/tenant/volunteers/partnerships", {
        method: "POST",
        body: JSON.stringify({
          partner_name: partForm.partner_name,
          partner_type: partForm.partner_type,
          agreement_date: partForm.agreement_date || null,
          expiry_date: partForm.expiry_date || null,
          notes: partForm.notes || null,
        }),
      });
      setPartForm({
        partner_name: "",
        partner_type: "nonprofit",
        agreement_date: todayRiyadhIso(),
        expiry_date: "",
        notes: "",
      });
      setFeedback(tr("تمت إضافة الشراكة المجتمعية بنجاح.", "Partnership added."));
      onChanged();
    } finally {
      setSavingPart(false);
    }
  };

  const partnerTypeLabel = (pt: string) => {
    const m: Record<string, string> = {
      government: tr("جهة حكومية", "Government"),
      private: tr("قطاع خاص", "Private"),
      nonprofit: tr("قطاع غير ربحي", "Nonprofit"),
      academic: tr("جهة أكاديمية", "Academic"),
    };
    return m[pt] || pt;
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3 rounded-control bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      {/* 1. Public Volunteer Registrations */}
      <SurfaceCard className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-brand" />
            <span>{tr("طلبات التسجيل التطوعي من البوابة العامة", "Public Volunteer Registrations")}</span>
          </h3>
          <Badge tone="neutral" className="font-mono">{registrations.length}</Badge>
        </div>
        {registrations.length === 0 ? (
          <p className="text-xs text-ink-muted py-3 text-center">
            {tr("لا توجد طلبات تطوع واردة من البوابة العامة بعد.", "No public volunteer registrations yet.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-muted/60 text-ink-muted font-semibold">
                  <th className="py-2 px-3 text-start">{tr("المتطوع", "Volunteer")}</th>
                  <th className="py-2 px-3 text-start">{tr("الجوال", "Phone")}</th>
                  <th className="py-2 px-3 text-start">{tr("الفرصة / المهارات", "Opportunity / Skills")}</th>
                  <th className="py-2 px-3 text-start">{tr("الحالة", "Status")}</th>
                  <th className="py-2 px-3 text-end">{tr("إجراء", "Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {registrations.map((reg) => (
                  <tr key={reg.id}>
                    <td className="py-2.5 px-3 font-semibold text-ink">{reg.full_name}</td>
                    <td className="py-2.5 px-3 font-mono" dir="ltr">{reg.phone}</td>
                    <td className="py-2.5 px-3 text-ink-soft">
                      {reg.opportunity_title || tr("تطوع عام", "General")}
                      {reg.skills ? ` — ${reg.skills}` : ""}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge tone={reg.status === "approved" ? "success" : reg.status === "rejected" ? "danger" : "warning"}>
                        {reg.status === "approved" ? tr("مقبول", "Approved") : reg.status === "rejected" ? tr("مرفوض", "Rejected") : tr("قيد المراجعة", "Pending")}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-end">
                      {reg.status === "pending" && (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button size="sm" variant="accent" onClick={() => handleRegStatus(reg.id, "approved")}>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{tr("قبول", "Approve")}</span>
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleRegStatus(reg.id, "rejected")}>
                            <XCircle className="w-3.5 h-3.5 text-danger" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>

      {/* 2. Volunteer Attendance & Hours Log */}
      <SurfaceCard className="space-y-4">
        <h3 className="text-sm font-bold text-ink flex items-center gap-2">
          <Clock className="w-4 h-4 text-brand" />
          <span>{tr("سجل حضور المتطوعين والساعات المنجزة", "Volunteer Attendance & Hours Log")}</span>
        </h3>
        <form onSubmit={handleAddAttendance} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3 rounded-card bg-surface-muted/40 border border-line">
          <Field label={tr("المتطوع", "Volunteer")} required>
            <SearchableSelect
              options={Array.from(
                new Map(
                  [
                    ...master.volunteers.map((v) => [v.full_name, { value: v.full_name, label: v.full_name, sublabel: v.phone || undefined }] as const),
                    ...registrations.map((r) => [r.full_name, { value: r.full_name, label: r.full_name, sublabel: r.phone || undefined }] as const),
                  ]
                ).values()
              )}
              value={attForm.volunteer_name}
              onChange={(val, opt) =>
                setAttForm({
                  ...attForm,
                  volunteer_name: val,
                  volunteer_phone: opt?.sublabel || attForm.volunteer_phone,
                })
              }
              placeholder={tr("اختر المتطوع...", "Select volunteer...")}
              isAr={isAr}
              required
            />
          </Field>
          <Field label={tr("الفرصة التطوعية", "Opportunity")}>
            <Select value={attForm.opportunity_id} onChange={(e) => setAttForm({ ...attForm, opportunity_id: e.target.value })}>
              <option value="">{tr("عام", "General")}</option>
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>{o.title}</option>
              ))}
            </Select>
          </Field>
          <Field label={tr("التاريخ", "Date")} required>
            <Input type="date" required value={attForm.attendance_date} onChange={(e) => setAttForm({ ...attForm, attendance_date: e.target.value })} className="font-mono" />
          </Field>
          <Field label={tr("الساعات", "Hours")} required>
            <Input type="number" step="0.5" min="0.5" required value={attForm.hours_logged} onChange={(e) => setAttForm({ ...attForm, hours_logged: e.target.value })} className="font-mono" />
          </Field>
          <div className="flex items-end">
            <Button type="submit" size="sm" disabled={savingAtt} className="w-full">
              <Plus className="w-3.5 h-3.5" />
              <span>{tr("توثيق الحضور", "Log Hours")}</span>
            </Button>
          </div>
        </form>
        {attendanceLogs.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-muted/60 text-ink-muted font-semibold">
                  <th className="py-2 px-3 text-start">{tr("المتطوع", "Volunteer")}</th>
                  <th className="py-2 px-3 text-start">{tr("الفرصة", "Opportunity")}</th>
                  <th className="py-2 px-3 text-start">{tr("التاريخ", "Date")}</th>
                  <th className="py-2 px-3 text-end">{tr("الساعات", "Hours")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {attendanceLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 px-3 font-semibold text-ink">{a.volunteer_name}</td>
                    <td className="py-2 px-3 text-ink-soft">{a.opportunity_title || tr("عام", "General")}</td>
                    <td className="py-2 px-3 font-mono">{a.attendance_date}</td>
                    <td className="py-2 px-3 text-end font-mono font-bold text-brand">{a.hours_logged}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>

      {/* 3. Community Partnerships */}
      <SurfaceCard className="space-y-4">
        <h3 className="text-sm font-bold text-ink flex items-center gap-2">
          <Handshake className="w-4 h-4 text-brand" />
          <span>{tr("الشراكات المجتمعية واتفاقيات التعاون", "Community Partnerships")}</span>
        </h3>
        <form onSubmit={handleAddPartnership} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3 rounded-card bg-surface-muted/40 border border-line">
          <Field label={tr("الجهة الشريكة", "Partner")} required>
            <SearchableSelect
              options={getReferenceOptions("volunteer_partner", undefined, "name_ar")}
              value={partForm.partner_name}
              onChange={(val) => setPartForm({ ...partForm, partner_name: val })}
              placeholder={tr("اختر الشريك...", "Select partner...")}
              isAr={isAr}
              required
              onQuickCreate={(name) => quickCreateReference("volunteer_partner", name, undefined, "name_ar")}
            />
          </Field>
          <Field label={tr("نوع الشريك", "Partner Type")}>
            <Select value={partForm.partner_type} onChange={(e) => setPartForm({ ...partForm, partner_type: e.target.value })}>
              <option value="nonprofit">{tr("قطاع غير ربحي", "Nonprofit")}</option>
              <option value="government">{tr("جهة حكومية", "Government")}</option>
              <option value="private">{tr("قطاع خاص", "Private")}</option>
              <option value="academic">{tr("جهة أكاديمية", "Academic")}</option>
            </Select>
          </Field>
          <Field label={tr("تاريخ الاتفاقية", "Agreement Date")}>
            <Input type="date" value={partForm.agreement_date} onChange={(e) => setPartForm({ ...partForm, agreement_date: e.target.value })} className="font-mono" />
          </Field>
          <Field label={tr("تاريخ الانتهاء", "Expiry Date")}>
            <Input type="date" value={partForm.expiry_date} onChange={(e) => setPartForm({ ...partForm, expiry_date: e.target.value })} className="font-mono" />
          </Field>
          <div className="flex items-end">
            <Button type="submit" size="sm" disabled={savingPart} className="w-full">
              <Plus className="w-3.5 h-3.5" />
              <span>{tr("إضافة شراكة", "Add Partner")}</span>
            </Button>
          </div>
        </form>
        {partnerships.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-muted/60 text-ink-muted font-semibold">
                  <th className="py-2 px-3 text-start">{tr("الجهة الشريكة", "Partner")}</th>
                  <th className="py-2 px-3 text-start">{tr("النوع", "Type")}</th>
                  <th className="py-2 px-3 text-start">{tr("تاريخ التوقيع", "Signed")}</th>
                  <th className="py-2 px-3 text-start">{tr("الانتهاء", "Expires")}</th>
                  <th className="py-2 px-3 text-start">{tr("الحالة", "Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {partnerships.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-3 font-semibold text-ink">{p.partner_name}</td>
                    <td className="py-2 px-3 text-ink-soft">{partnerTypeLabel(p.partner_type)}</td>
                    <td className="py-2 px-3 font-mono">{p.agreement_date || "—"}</td>
                    <td className="py-2 px-3 font-mono">{p.expiry_date || "—"}</td>
                    <td className="py-2 px-3">
                      <Badge tone={p.status === "active" ? "success" : "neutral"}>
                        {p.status === "active" ? tr("سارية", "Active") : p.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
