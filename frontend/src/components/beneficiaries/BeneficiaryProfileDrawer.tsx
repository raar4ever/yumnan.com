"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { formatArabicDateTime } from "../../lib/formatDate";
import { Drawer } from "../ui/Drawer";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Field, Input, Select } from "../ui/Field";
import { CheckCircle2, Clock, FileText, Paperclip, Upload, UserPlus, Users, XCircle } from "lucide-react";

interface AttachmentItem {
  id?: string;
  label: string;
  file_name?: string;
  url: string;
  uploaded_at?: string;
  uploaded_by?: string;
  review_status?: "pending" | "approved" | "rejected";
  review_notes?: string | null;
  reviewed_by?: string | null;
}

interface DependentItem {
  id: number;
  dependent_name: string;
  relationship: string;
  national_id?: string | null;
  birth_date?: string | null;
}

interface TimelineEvent {
  date: string;
  type: string;
  title: string;
  details: string;
}

interface BeneficiarySummary {
  id: number;
  file_number: string;
  full_name: string;
  national_id: string;
  phone: string;
  city?: string | null;
  housing_type?: string | null;
  family_members_count?: number;
  attachments_json?: AttachmentItem[] | null;
  dependents?: DependentItem[];
}

export function BeneficiaryProfileDrawer({
  beneficiaryId,
  isAr,
  onClose,
  onUpdated,
}: {
  beneficiaryId: number | null;
  isAr: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const [beneficiary, setBeneficiary] = useState<BeneficiarySummary | null>(null);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Add family member form
  const [depForm, setDepForm] = useState({ full_name: "", relationship: "son", national_id: "" });
  const [savingDep, setSavingDep] = useState(false);

  // Reject document inline reason
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [reviewingDoc, setReviewingDoc] = useState(false);

  const loadTimeline = useCallback(async () => {
    if (!beneficiaryId) return;
    setLoading(true);
    try {
      const res = await apiRequest<{
        success?: boolean;
        data?: { beneficiary: BeneficiarySummary; events: TimelineEvent[] };
      }>(`/tenant/beneficiaries/${beneficiaryId}/timeline`);
      if (res?.success && res.data) {
        setBeneficiary(res.data.beneficiary);
        setEvents(res.data.events || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [beneficiaryId]);

  useEffect(() => {
    if (beneficiaryId) void loadTimeline();
  }, [beneficiaryId, loadTimeline]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!beneficiaryId || !file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (label.trim()) fd.append("label", label.trim());
      const res = await apiRequest<{ message?: string }>(`/tenant/beneficiaries/${beneficiaryId}/attachments`, {
        method: "POST",
        body: fd,
      });
      setFile(null);
      setLabel("");
      setFeedback({ ok: true, text: res?.message || tr("تم رفع المرفق بنجاح.", "Attachment uploaded.") });
      await loadTimeline();
      onUpdated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّر رفع المرفق.", "Upload failed.") });
    } finally {
      setUploading(false);
    }
  };

  const handleAddDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!beneficiaryId || !depForm.full_name.trim()) return;
    setSavingDep(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>(`/tenant/beneficiaries/${beneficiaryId}/dependents`, {
        method: "POST",
        body: JSON.stringify(depForm),
      });
      setDepForm({ full_name: "", relationship: "son", national_id: "" });
      setFeedback({ ok: true, text: res?.message || tr("تمت إضافة فرد الأسرة وتحديث العدد.", "Family member added.") });
      await loadTimeline();
      onUpdated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّرت إضافة فرد الأسرة.", "Failed to add member.") });
    } finally {
      setSavingDep(false);
    }
  };

  const handleReviewDoc = async (docId: string, decision: "approved" | "rejected", notes?: string) => {
    if (!beneficiaryId) return;
    if (decision === "rejected" && !notes?.trim()) {
      setFeedback({ ok: false, text: tr("يرجى كتابة سبب رفض المستند.", "Please enter a rejection reason.") });
      return;
    }
    setReviewingDoc(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>(
        `/tenant/beneficiaries/${beneficiaryId}/documents/${encodeURIComponent(docId)}/review`,
        {
          method: "POST",
          body: JSON.stringify({ decision, review_notes: notes?.trim() || null }),
        }
      );
      setRejectingDocId(null);
      setRejectReason("");
      setFeedback({ ok: true, text: res?.message || tr("تمت مراجعة المستند.", "Document reviewed.") });
      await loadTimeline();
      onUpdated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّرت مراجعة المستند.", "Review failed.") });
    } finally {
      setReviewingDoc(false);
    }
  };

  const housingLabel = (h?: string | null) => {
    const map: Record<string, string> = {
      owned: tr("ملك", "Owned"),
      rented: tr("إيجار", "Rented"),
      charity: tr("سكن خيري", "Charity Housing"),
      other: tr("أخرى", "Other"),
    };
    return h ? map[h] || h : tr("غير محدد", "Not specified");
  };

  const relLabel = (r: string) => {
    const map: Record<string, string> = {
      son: tr("ابن", "Son"),
      daughter: tr("ابنة", "Daughter"),
      spouse: tr("زوج / زوجة", "Spouse"),
      parent: tr("والد / والدة", "Parent"),
      other: tr("تابع", "Other"),
    };
    return map[r] || r;
  };

  return (
    <Drawer
      open={beneficiaryId !== null}
      onClose={onClose}
      title={beneficiary ? `${beneficiary.full_name} (${beneficiary.file_number})` : tr("ملف المستفيد", "Beneficiary File")}
      description={tr("البيانات وأفراد الأسرة والمستندات والخط الزمني", "Profile, family members, documents & timeline")}
      className="max-w-xl"
    >
      {loading && !beneficiary ? (
        <p className="text-xs text-ink-muted py-8 text-center">{tr("جاري التحميل...", "Loading...")}</p>
      ) : beneficiary ? (
        <div className="space-y-6">
          {feedback && (
            <div
              className={`p-2.5 rounded-control border text-xs font-medium ${
                feedback.ok
                  ? "bg-success-soft border-success/25 text-success"
                  : "bg-danger-soft border-danger/25 text-danger"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-card bg-surface-muted/50 border border-line text-xs">
            <div>
              <span className="text-ink-muted block">{tr("رقم الهوية", "National ID")}</span>
              <span className="font-mono font-semibold text-ink">{beneficiary.national_id}</span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("الجوال", "Phone")}</span>
              <span dir="ltr" className="font-mono font-semibold text-ink">{beneficiary.phone}</span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("المدينة", "City")}</span>
              <span className="font-semibold text-ink">{beneficiary.city || tr("غير محدد", "—")}</span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("نوع السكن", "Housing Type")}</span>
              <span className="font-semibold text-ink">{housingLabel(beneficiary.housing_type)}</span>
            </div>
          </div>

          {/* Family Members (Dependents) */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-brand" />
              <span>
                {tr(
                  `أفراد الأسرة (${beneficiary.dependents?.length || 0} تابع — إجمالي الأسرة: ${beneficiary.family_members_count ?? 1})`,
                  `Family Members (${beneficiary.dependents?.length || 0})`
                )}
              </span>
            </h4>

            <form onSubmit={handleAddDependent} className="p-3 rounded-card border border-line bg-surface-muted/30 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Field label={tr("الاسم", "Name")} required>
                  <Input
                    required
                    value={depForm.full_name}
                    onChange={(e) => setDepForm({ ...depForm, full_name: e.target.value })}
                  />
                </Field>
                <Field label={tr("صلة القرابة", "Relationship")}>
                  <Select
                    value={depForm.relationship}
                    onChange={(e) => setDepForm({ ...depForm, relationship: e.target.value })}
                  >
                    <option value="son">{tr("ابن", "Son")}</option>
                    <option value="daughter">{tr("ابنة", "Daughter")}</option>
                    <option value="spouse">{tr("زوج / زوجة", "Spouse")}</option>
                    <option value="parent">{tr("والد / والدة", "Parent")}</option>
                    <option value="other">{tr("تابع", "Other")}</option>
                  </Select>
                </Field>
                <Field label={tr("الهوية (اختياري)", "ID (optional)")}>
                  <Input
                    dir="ltr"
                    className="font-mono text-end"
                    value={depForm.national_id}
                    onChange={(e) => setDepForm({ ...depForm, national_id: e.target.value })}
                  />
                </Field>
              </div>
              <Button type="submit" size="sm" variant="secondary" disabled={savingDep}>
                <UserPlus className="w-3.5 h-3.5" />
                <span>{savingDep ? tr("جاري الحفظ...", "Saving...") : tr("إضافة فرد أسرة", "Add family member")}</span>
              </Button>
            </form>

            {Array.isArray(beneficiary.dependents) && beneficiary.dependents.length > 0 && (
              <div className="divide-y divide-line rounded-card border border-line bg-surface">
                {beneficiary.dependents.map((d) => (
                  <div key={d.id} className="p-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-ink">{d.dependent_name}</span>
                      <span className="text-ink-muted ms-2">({relLabel(d.relationship)})</span>
                    </div>
                    {d.national_id && <span className="font-mono text-ink-muted" dir="ltr">{d.national_id}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Attachments & Staff Document Review */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-brand" />
              <span>{tr("المرفقات والوثائق الثبوتية", "Attachments & Documents")}</span>
            </h4>
            <form onSubmit={handleUpload} className="p-3 rounded-card border border-line bg-surface-muted/30 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Field label={tr("وصف المرفق", "Document label")}>
                  <Input type="text" value={label} onChange={(e) => setLabel(e.target.value)} />
                </Field>
                <Field label={tr("الملف (PDF/JPG/PNG)", "File")}>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-ink-soft file:me-2 file:py-1.5 file:px-3 file:rounded-control file:border-0 file:bg-brand/10 file:text-brand file:font-semibold"
                  />
                </Field>
              </div>
              <Button type="submit" size="sm" variant="primary" disabled={uploading || !file}>
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? tr("جاري الرفع...", "Uploading...") : tr("رفع المرفق", "Upload")}</span>
              </Button>
            </form>

            {Array.isArray(beneficiary.attachments_json) && beneficiary.attachments_json.length > 0 ? (
              <div className="space-y-2">
                {beneficiary.attachments_json.map((att, idx) => {
                  const docId = String(att.id ?? idx);
                  const st = att.review_status || "pending";
                  return (
                    <div key={docId} className="p-3 rounded-control border border-line bg-surface space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 font-semibold text-brand hover:underline min-w-0"
                        >
                          <FileText className="w-4 h-4 shrink-0" />
                          <span className="truncate">{att.label || att.file_name}</span>
                        </a>
                        <Badge tone={st === "approved" ? "success" : st === "rejected" ? "danger" : "warning"}>
                          {st === "approved"
                            ? tr("معتمد", "Approved")
                            : st === "rejected"
                            ? tr("مرفوض", "Rejected")
                            : tr("قيد المراجعة", "Pending")}
                        </Badge>
                      </div>

                      {att.review_notes && (
                        <p className="text-2xs text-ink-soft">
                          {tr("ملاحظة المراجع:", "Review note:")} {att.review_notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="accent"
                          disabled={reviewingDoc}
                          onClick={() => handleReviewDoc(docId, "approved")}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{tr("اعتماد المستند", "Approve")}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={reviewingDoc}
                          onClick={() => {
                            setRejectingDocId(rejectingDocId === docId ? null : docId);
                            setRejectReason("");
                          }}
                        >
                          <XCircle className="w-3.5 h-3.5 text-danger" />
                          <span>{tr("رفض مع السبب", "Reject")}</span>
                        </Button>
                      </div>

                      {rejectingDocId === docId && (
                        <div className="flex items-center gap-2 pt-1">
                          <Input
                            placeholder={tr("اكتب سبب رفض المستند ليظهر للمستفيد", "Rejection reason")}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={reviewingDoc}
                            onClick={() => handleReviewDoc(docId, "rejected", rejectReason)}
                          >
                            {tr("تأكيد الرفض", "Confirm")}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">{tr("لا توجد مرفقات مرفوعة بعد.", "No attachments uploaded yet.")}</p>
            )}
          </div>

          {/* Chronological Timeline */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-brand" />
              <span>{tr("الملف الزمني للمستفيد", "Beneficiary Timeline")}</span>
            </h4>
            {events.length === 0 ? (
              <p className="text-xs text-ink-muted">{tr("لا توجد أحداث مسجلة.", "No timeline events.")}</p>
            ) : (
              <div className="space-y-2">
                {events.map((ev, idx) => (
                  <div key={idx} className="p-3 rounded-control bg-surface-muted/60 border border-line text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{ev.title}</span>
                      <span className="text-2xs text-ink-muted font-mono">
                        {ev.date ? formatArabicDateTime(ev.date) : "—"}
                      </span>
                    </div>
                    <p className="text-ink-soft mt-1">{ev.details}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}
