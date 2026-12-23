"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { formatArabicDateTime } from "../../lib/formatDate";
import { Drawer } from "../ui/Drawer";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Field, Input } from "../ui/Field";
import { Clock, FileText, Paperclip, Upload } from "lucide-react";

interface AttachmentItem {
  label: string;
  url: string;
  uploaded_at?: string;
  uploaded_by?: string;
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
  attachments_json?: AttachmentItem[] | null;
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
  const [feedback, setFeedback] = useState<string | null>(null);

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
      setFeedback(res?.message || tr("تم رفع المرفق بنجاح.", "Attachment uploaded."));
      await loadTimeline();
      onUpdated?.();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : tr("تعذّر رفع المرفق.", "Upload failed."));
    } finally {
      setUploading(false);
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

  return (
    <Drawer
      open={beneficiaryId !== null}
      onClose={onClose}
      title={beneficiary ? `${beneficiary.full_name} (${beneficiary.file_number})` : tr("ملف المستفيد", "Beneficiary File")}
      description={tr("البيانات الأساسية، المرفقات الرسمية، والملف الزمني للمساعدات.", "Profile details, attachments, and chronological aid timeline.")}
      className="max-w-xl"
    >
      {loading && !beneficiary ? (
        <p className="text-xs text-ink-muted py-8 text-center">{tr("جاري التحميل...", "Loading...")}</p>
      ) : beneficiary ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-card bg-surface-muted/50 border border-line text-xs">
            <div>
              <span className="text-ink-muted block">{tr("رقم الهوية", "National ID")}</span>
              <span className="font-mono font-bold text-ink">{beneficiary.national_id}</span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("الجوال", "Phone")}</span>
              <span dir="ltr" className="font-mono font-bold text-ink">{beneficiary.phone}</span>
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

          {/* Attachments */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-ink flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-brand" />
              <span>{tr("المرفقات والوثائق الثبوتية", "Attachments & Supporting Documents")}</span>
            </h4>
            {feedback && (
              <div className="p-2.5 rounded-control bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                {feedback}
              </div>
            )}
            <form onSubmit={handleUpload} className="p-3 rounded-card border border-line bg-surface-muted/30 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Field label={tr("وصف المرفق", "Document label")}>
                  <Input type="text" value={label} onChange={(e) => setLabel(e.target.value)} />
                </Field>
                <Field label={tr("ملف (PDF / صورة)", "File (PDF / Image)")} required>
                  <Input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </Field>
              </div>
              <Button type="submit" size="sm" disabled={!file || uploading}>
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? tr("جاري الرفع...", "Uploading...") : tr("رفع مرفق", "Upload Attachment")}</span>
              </Button>
            </form>

            {Array.isArray(beneficiary.attachments_json) && beneficiary.attachments_json.length > 0 ? (
              <div className="space-y-1.5">
                {beneficiary.attachments_json.map((att, idx) => (
                  <a
                    key={idx}
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-control border border-line hover:border-brand/50 bg-surface text-xs"
                  >
                    <span className="flex items-center gap-2 font-semibold text-ink truncate">
                      <FileText className="w-3.5 h-3.5 text-brand shrink-0" />
                      {att.label}
                    </span>
                    <span className="text-2xs text-ink-muted font-mono shrink-0">
                      {formatArabicDateTime(att.uploaded_at)}
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-2xs text-ink-muted">{tr("لا توجد مرفقات محفوظة بعد.", "No attachments uploaded yet.")}</p>
            )}
          </div>

          {/* Chronological Timeline */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-ink flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-brand" />
              <span>{tr("الملف الزمني للمستفيد", "Beneficiary Timeline")}</span>
            </h4>
            <div className="space-y-2.5 border-s-2 border-brand/25 ps-3.5">
              {events.map((ev, idx) => (
                <div key={idx} className="p-3 rounded-control border border-line bg-surface space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink">{ev.title}</span>
                    <Badge tone="neutral" className="font-mono text-[10px]">
                      {formatArabicDateTime(ev.date)}
                    </Badge>
                  </div>
                  <p className="text-2xs text-ink-soft">{ev.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}
