"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { formatArabicDateTime } from "../../lib/formatDate";
import { Drawer } from "../ui/Drawer";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Field, Input, Select } from "../ui/Field";
import { CheckCircle2, Clock, ExternalLink, Eye, FileText, MapPin, Paperclip, Printer, QrCode, Trash2, Upload, UserPlus, Users, X, XCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { QrCodeImage } from "../ui/QrCodeImage";
import { BarcodeSvg } from "../ui/BarcodeSvg";
import { OrgLogo, useActiveOrg } from "../ui/OrgLogo";

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "https://api.yumnan.com/api/v1").replace(/\/api\/v1\/?$/, "");

function resolveAttachmentUrl(rawUrl?: string | null): string {
  if (!rawUrl) return "";
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  if (rawUrl.startsWith("/")) return `${API_ORIGIN}${rawUrl}`;
  return `${API_ORIGIN}/${rawUrl}`;
}

function isImageAttachment(url: string, fileName?: string): boolean {
  const target = `${url} ${fileName || ""}`.toLowerCase();
  return /\.(jpe?g|png|webp|gif|bmp)(\?|$|\s)/.test(target);
}

function isPdfAttachment(url: string, fileName?: string): boolean {
  const target = `${url} ${fileName || ""}`.toLowerCase();
  return /\.pdf(\?|$|\s)/.test(target);
}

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
  id_document_url?: string | null;
  id_document_name?: string | null;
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
  application_number?: string | null;
  application_date_gregorian?: string | null;
  application_date_hijri?: string | null;
  full_name: string;
  birth_date?: string | null;
  nationality?: string | null;
  is_social_security_registered?: boolean;
  national_id: string;
  phone: string;
  secondary_phone?: string | null;
  city?: string | null;
  district?: string | null;
  street?: string | null;
  building_number?: string | null;
  nearby_landmark?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;
  location_map_url?: string | null;
  housing_type?: string | null;
  housing_other_details?: string | null;
  monthly_income?: number;
  monthly_rent_amount?: number;
  requested_aid_type?: string | null;
  requested_aid_other_details?: string | null;
  sons_count?: number;
  daughters_count?: number;
  family_members_count?: number;
  declaration_accepted?: boolean;
  applicant_name?: string | null;
  applicant_signature?: string | null;
  received_at?: string | null;
  attachments_json?: AttachmentItem[] | null;
  dependents?: DependentItem[];
}

export function BeneficiaryProfileDrawer({
  beneficiaryId,
  isAr,
  readOnly = false,
  onClose,
  onUpdated,
}: {
  beneficiaryId: number | null;
  isAr: boolean;
  readOnly?: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { user } = useAuth();
  const isManager =
    !readOnly &&
    ["admin", "super_admin", "director"].includes(
      String(user?.user_type || "").toLowerCase()
    );
  const activeOrg = useActiveOrg();
  const [beneficiary, setBeneficiary] = useState<BeneficiarySummary | null>(null);
  const [showFamilyCard, setShowFamilyCard] = useState(false);
  const [activeDeliveriesCount, setActiveDeliveriesCount] = useState<number>(0);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingFile, setDeletingFile] = useState(false);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Add family member form
  const [depForm, setDepForm] = useState({ full_name: "", relationship: "son", national_id: "" });
  const [depIdFile, setDepIdFile] = useState<File | null>(null);
  const [savingDep, setSavingDep] = useState(false);

  // Reject document inline reason
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [reviewingDoc, setReviewingDoc] = useState(false);

  // In-dashboard expanded preview lightbox
  const [previewDoc, setPreviewDoc] = useState<{
    id: string;
    label: string;
    fileName?: string;
    url: string;
    status: "pending" | "approved" | "rejected";
  } | null>(null);

  const loadTimeline = useCallback(async () => {
    if (!beneficiaryId) return;
    setLoading(true);
    try {
      const res = await apiRequest<{
        success?: boolean;
        data?: { beneficiary: BeneficiarySummary; events: TimelineEvent[]; active_deliveries_count?: number };
      }>(`/tenant/beneficiaries/${beneficiaryId}/timeline`);
      if (res?.success && res.data) {
        setBeneficiary(res.data.beneficiary);
        setEvents(res.data.events || []);
        setActiveDeliveriesCount(Number(res.data.active_deliveries_count || 0));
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
      const fd = new FormData();
      fd.append("full_name", depForm.full_name.trim());
      fd.append("relationship", depForm.relationship);
      if (depForm.national_id.trim()) fd.append("national_id", depForm.national_id.trim());
      if (depIdFile) fd.append("id_document", depIdFile);
      const res = await apiRequest<{ message?: string }>(`/tenant/beneficiaries/${beneficiaryId}/dependents`, {
        method: "POST",
        body: fd,
      });
      setDepForm({ full_name: "", relationship: "son", national_id: "" });
      setDepIdFile(null);
      setFeedback({ ok: true, text: res?.message || tr("تمت إضافة فرد الأسرة وتحديث العدد.", "Family member added.") });
      await loadTimeline();
      onUpdated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : tr("تعذّرت إضافة فرد الأسرة.", "Failed to add member.") });
    } finally {
      setSavingDep(false);
    }
  };

  const handleDeleteClick = () => {
    if (!beneficiary) return;
    setFeedback(null);
    if (activeDeliveriesCount > 0) {
      setDeleteConfirmOpen(false);
      setFeedback({
        ok: false,
        text: tr(
          `لا يمكن حذف ملف العائلة (${beneficiary.file_number}) لوجود ${activeDeliveriesCount} تسليم غير معكوس. يرجى عكس التسليمات من قسم التوزيع والتسليم أولاً.`,
          `Cannot delete family file (${beneficiary.file_number}) because it has ${activeDeliveriesCount} non-reversed deliveries.`
        ),
      });
      return;
    }
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDeleteFamily = async () => {
    if (!beneficiaryId || !beneficiary) return;
    setDeletingFile(true);
    setFeedback(null);
    try {
      await apiRequest<{ message?: string }>(`/tenant/beneficiaries/${beneficiaryId}`, {
        method: "DELETE",
      });
      setDeleteConfirmOpen(false);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("yumnan:distribution-updated"));
        try {
          localStorage.setItem("yumnan:dist-updated-at", String(Date.now()));
          if (typeof BroadcastChannel !== "undefined") {
            const ch = new BroadcastChannel("yumnan-distribution-sync");
            ch.postMessage({ type: "sync", ts: Date.now() });
            ch.close();
          }
        } catch {
          // ignore
        }
      }
      onUpdated?.();
      onClose();
    } catch (err: unknown) {
      setDeleteConfirmOpen(false);
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : tr("تعذّر حذف ملف العائلة.", "Failed to delete family file."),
      });
    } finally {
      setDeletingFile(false);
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
      with_relatives: tr("عند أقارب", "With Relatives"),
      charity: tr("سكن خيري", "Charity Housing"),
      other: tr("أخرى", "Other"),
    };
    return h ? map[h] || h : tr("غير محدد", "Not specified");
  };

  const aidTypeLabel = (a?: string | null) => {
    const map: Record<string, string> = {
      food_basket: tr("سلة غذائية", "Food Basket"),
      financial_cash: tr("مساعدة مالية", "Financial Aid"),
      rent_relief: tr("دعم إيجار وسكن", "Rent Relief"),
      medical_support: tr("دعم علاجي", "Medical Support"),
      educational: tr("دعم تعليمي", "Educational Support"),
      emergency: tr("مساعدة طارئة", "Emergency Aid"),
      other: tr("أخرى", "Other"),
    };
    return a ? map[a] || a : tr("غير محدد", "Not specified");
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
      title={beneficiary ? `${beneficiary.full_name} — رقم العائلة / الملف: ${beneficiary.file_number}` : tr("ملف العائلة / المستفيد", "Family File")}
      description={tr("بطاقة العائلة والبيانات وأفراد الأسرة والمستندات والخط الزمني", "Family card, profile, members, documents & timeline")}
      className="max-w-xl"
    >
      {loading && !beneficiary ? (
        <p className="text-xs text-ink-muted py-8 text-center">{tr("جاري التحميل...", "Loading...")}</p>
      ) : beneficiary ? (
        <div className="space-y-6">
          {/* Printable Family Card Toggle & Manager Delete File (Items 3 & 13) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-soft">
              {tr("رقم العائلة / الملف:", "Family / File No.:")}{" "}
              <strong className="font-mono text-brand">{beneficiary.file_number}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={() => setShowFamilyCard((v) => !v)}>
                <QrCode className="w-3.5 h-3.5" />
                <span>{showFamilyCard ? tr("إخفاء بطاقة العائلة", "Hide Family Card") : tr("بطاقة العائلة للطباعة", "Printable Family Card")}</span>
              </Button>
              {isManager && (
                <Button type="button" size="sm" variant="danger" disabled={deletingFile} onClick={handleDeleteClick}>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingFile ? tr("جاري الحذف...", "Deleting...") : tr("حذف الملف", "Delete File")}</span>
                </Button>
              )}
            </div>
          </div>

          {deleteConfirmOpen && (
            <div className="p-3.5 rounded-control border border-rose-300 bg-rose-50 text-rose-950 text-xs space-y-2.5">
              <p className="font-bold">
                {tr(
                  `تأكيد حذف ملف العائلة (${beneficiary.file_number} — ${beneficiary.full_name}) نهائياً؟`,
                  `Permanently delete family file (${beneficiary.file_number})?`
                )}
              </p>
              <p className="text-[11px] text-rose-800">
                {tr("سيُحذف الملف وأفراد الأسرة المرتبطون به ولا يمكن التراجع عن هذا الإجراء.", "This action cannot be undone.")}
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => setDeleteConfirmOpen(false)} disabled={deletingFile}>
                  {tr("إلغاء", "Cancel")}
                </Button>
                <Button type="button" size="sm" variant="danger" onClick={handleConfirmDeleteFamily} disabled={deletingFile}>
                  {deletingFile ? tr("جاري الحذف...", "Deleting...") : tr("تأكيد الحذف النهائي", "Confirm Delete")}
                </Button>
              </div>
            </div>
          )}

          {showFamilyCard && (
            <div className="p-4 rounded-card border-2 border-brand/30 bg-white text-center space-y-3">
              <div className="flex items-center justify-center gap-2">
                <OrgLogo logoUrl={activeOrg?.portal_logo_url} name={activeOrg?.ngo_name} size="sm" />
                <span className="text-sm font-bold text-ink">{activeOrg?.ngo_name || "بطاقة العائلة"}</span>
              </div>
              <div>
                <p className="text-base font-bold text-ink">{beneficiary.full_name}</p>
                <p className="text-xs text-ink-muted">
                  رقم العائلة / الملف: <strong className="font-mono text-brand">{beneficiary.file_number}</strong>
                  {" · "}الأفراد: <strong className="font-mono">{beneficiary.family_members_count ?? 1}</strong>
                </p>
              </div>
              <div className="flex justify-center">
                <QrCodeImage value={beneficiary.file_number} size={148} />
              </div>
              <div className="px-2">
                <BarcodeSvg value={beneficiary.file_number} />
              </div>
              <div className="print:hidden pt-1">
                <Button type="button" size="sm" variant="primary" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>{tr("طباعة بطاقة العائلة", "Print Family Card")}</span>
                </Button>
              </div>
            </div>
          )}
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
            {beneficiary.application_number && (
              <div>
                <span className="text-ink-muted block">{tr("رقم الطلب", "Application No.")}</span>
                <span className="font-mono font-semibold text-brand">{beneficiary.application_number}</span>
              </div>
            )}
            {(beneficiary.application_date_hijri || beneficiary.application_date_gregorian) && (
              <div>
                <span className="text-ink-muted block">{tr("تاريخ التقديم", "Submitted Date")}</span>
                <span className="font-semibold text-ink">
                  {beneficiary.application_date_hijri || beneficiary.application_date_gregorian}
                </span>
              </div>
            )}
            <div>
              <span className="text-ink-muted block">{tr("رقم الهوية", "National ID")}</span>
              <span className="font-mono font-semibold text-ink"><bdi dir="ltr">{beneficiary.national_id}</bdi></span>
            </div>
            {!readOnly && (
              <div>
                <span className="text-ink-muted block">{tr("البريد الإلكتروني", "Email")}</span>
                <span className="font-mono font-semibold text-ink">
                  {(beneficiary as any).email ? <bdi dir="ltr">{(beneficiary as any).email}</bdi> : tr("غير مسجل", "—")}
                </span>
              </div>
            )}
            <div>
              <span className="text-ink-muted block">{tr("الجوال الأساسي", "Primary Phone")}</span>
              <span className="font-mono font-semibold text-ink"><bdi dir="ltr">{beneficiary.phone}</bdi></span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("الجوال البديل", "Secondary Phone")}</span>
              <span className="font-mono font-semibold text-ink">
                {beneficiary.secondary_phone ? <bdi dir="ltr">{beneficiary.secondary_phone}</bdi> : tr("غير مسجل", "—")}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("تاريخ الميلاد", "Birth Date")}</span>
              <span className="font-mono font-semibold text-ink">
                {beneficiary.birth_date ? <bdi dir="ltr">{String(beneficiary.birth_date).slice(0, 10)}</bdi> : tr("غير محدد", "—")}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("الجنسية", "Nationality")}</span>
              <span className="font-semibold text-ink">{beneficiary.nationality || tr("غير محدد", "—")}</span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("الضمان الاجتماعي", "Social Security")}</span>
              <span className="font-semibold text-ink">
                {beneficiary.is_social_security_registered ? tr("نعم — مسجل", "Yes") : tr("لا", "No")}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("نوع المساعدة المطلوبة", "Requested Aid")}</span>
              <span className="font-semibold text-ink">
                {aidTypeLabel(beneficiary.requested_aid_type)}
                {beneficiary.requested_aid_other_details ? ` (${beneficiary.requested_aid_other_details})` : ""}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("الأسرة", "Family")}</span>
              <span className="font-semibold text-ink">
                {tr("الإجمالي", "Total")}: {beneficiary.family_members_count ?? 1}
                {(beneficiary.sons_count || beneficiary.daughters_count) ? (
                  <span className="text-ink-muted text-[11px] block">
                    ({tr("أولاد", "Sons")}: {beneficiary.sons_count ?? 0} | {tr("بنات", "Daughters")}: {beneficiary.daughters_count ?? 0})
                  </span>
                ) : null}
              </span>
            </div>
            <div className="col-span-2">
              <span className="text-ink-muted block">{tr("العنوان التفصيلي", "Full Address")}</span>
              <span className="font-semibold text-ink">
                {[beneficiary.city, beneficiary.district, beneficiary.street, beneficiary.building_number ? `مبنى ${beneficiary.building_number}` : null, beneficiary.nearby_landmark]
                  .filter(Boolean)
                  .join(" — ") || tr("غير محدد", "—")}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("نوع السكن", "Housing Type")}</span>
              <span className="font-semibold text-ink">
                {housingLabel(beneficiary.housing_type)}
                {beneficiary.housing_other_details ? ` (${beneficiary.housing_other_details})` : ""}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">{tr("الدخل / الإيجار الشهري", "Income / Rent")}</span>
              <span className="font-mono font-semibold text-ink">
                <bdi dir="ltr" className="inline-block tabular-nums">
                  {Number(beneficiary.monthly_income ?? 0).toLocaleString()} / {Number(beneficiary.monthly_rent_amount ?? 0).toLocaleString()}
                </bdi>{" "}
                {tr("ر.س", "SAR")}
              </span>
            </div>

            {/* Housing Coordinates & Google Maps Link (Always visible for NGO Staff & Distributor) */}
            <div className="col-span-2 pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-ink-soft font-medium">
                  <MapPin className="w-3.5 h-3.5 text-brand" />
                  <span>{tr("إحداثيات وموقع السكن (للجمعية والمندوب)", "Housing Coordinates & Map (Staff & Distributor)")}</span>
                </span>
                <p className="font-mono text-[11px] text-ink-muted" dir="ltr">
                  {beneficiary.location_lat != null && beneficiary.location_lng != null
                    ? `${Number(beneficiary.location_lat).toFixed(6)}, ${Number(beneficiary.location_lng).toFixed(6)}`
                    : tr("لم يُحدد موقع السكن على الخريطة بعد", "Location not pinned yet")}
                </p>
              </div>
              {beneficiary.location_map_url && (
                <a
                  href={beneficiary.location_map_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-brand font-semibold hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{tr("فتح في خرائط Google", "Open in Google Maps")}</span>
                </a>
              )}
            </div>

            {/* Mandatory Declaration & Electronic Signature */}
            <div className="col-span-2 pt-2 border-t border-line space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                <span>
                  {tr("مقدم الطلب والإقرار", "Applicant & Declaration")}:{" "}
                  <strong className="text-ink">{beneficiary.applicant_name || beneficiary.full_name}</strong>
                </span>
                <Badge tone={beneficiary.declaration_accepted ? "success" : "neutral"}>
                  {beneficiary.declaration_accepted ? tr("تم الإقرار بصحة البيانات", "Declaration Accepted") : tr("لم يُقرّ بعد", "Not Declared")}
                </Badge>
              </div>
              {beneficiary.applicant_signature ? (
                <img
                  src={beneficiary.applicant_signature}
                  alt="توقيع مقدم الطلب"
                  className="h-20 bg-white border border-line rounded-control p-1 object-contain"
                />
              ) : (
                <p className="text-[11px] text-ink-muted">{tr("لم يُرفق توقيع إلكتروني بعد.", "No electronic signature on file.")}</p>
              )}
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

            {!readOnly && (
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-control border border-dashed border-line bg-surface text-[11px] font-medium text-ink-soft hover:border-brand cursor-pointer">
                    <Paperclip className="w-3 h-3 text-brand" />
                    <span className="truncate max-w-[200px]">
                      {depIdFile ? depIdFile.name : tr("إرفاق هوية الفرد (اختياري)", "Attach member ID (optional)")}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={(e) => setDepIdFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                  <Button type="submit" size="sm" variant="secondary" disabled={savingDep}>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{savingDep ? tr("جاري الحفظ...", "Saving...") : tr("إضافة فرد أسرة", "Add family member")}</span>
                  </Button>
                </div>
              </form>
            )}

            {Array.isArray(beneficiary.dependents) && beneficiary.dependents.length > 0 && (
              <div className="divide-y divide-line rounded-card border border-line bg-surface">
                {beneficiary.dependents.map((d) => (
                  <div key={d.id} className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-ink">{d.dependent_name}</span>
                      <span className="text-ink-muted ms-2">({relLabel(d.relationship)})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {d.national_id && <span className="font-mono text-ink-muted" dir="ltr">{d.national_id}</span>}
                      {d.id_document_url && (
                        <a
                          href={resolveAttachmentUrl(d.id_document_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>{tr("صورة الهوية", "ID Doc")}</span>
                        </a>
                      )}
                    </div>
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
            {!readOnly && (
              <form onSubmit={handleUpload} className="p-3 rounded-card border border-line bg-surface-muted/30 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Field label={tr("وصف المرفق", "Document label")}>
                    <Input type="text" value={label} onChange={(e) => setLabel(e.target.value)} />
                  </Field>
                  <Field label={tr("الملف (PDF/JPG/PNG — حتى 5 ميجابايت)", "File")}>
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-control border border-line bg-surface text-xs font-semibold text-brand hover:bg-brand/5 cursor-pointer w-full justify-center">
                      <Upload className="w-3.5 h-3.5" />
                      <span className="truncate">{file ? file.name : tr("اختر ملفاً للرفع", "Choose file")}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  </Field>
                </div>
                <Button type="submit" size="sm" variant="primary" disabled={uploading || !file}>
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? tr("جاري الرفع...", "Uploading...") : tr("رفع المرفق", "Upload")}</span>
                </Button>
              </form>
            )}

            {Array.isArray(beneficiary.attachments_json) && beneficiary.attachments_json.length > 0 ? (
              <div className="space-y-2.5">
                {beneficiary.attachments_json.map((att, idx) => {
                  const docId = String(att.id ?? idx);
                  const st = att.review_status || "pending";
                  const fullUrl = resolveAttachmentUrl(att.url);
                  const isImg = isImageAttachment(fullUrl, att.file_name);
                  const isPdf = isPdfAttachment(fullUrl, att.file_name);
                  return (
                    <div key={docId} className="p-3 rounded-control border border-line bg-surface space-y-2.5 text-xs">
                      <div className="flex items-start gap-3">
                        {/* Inline Thumbnail (Image or PDF badge) */}
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              id: docId,
                              label: att.label || att.file_name || tr("مستند", "Document"),
                              fileName: att.file_name,
                              url: fullUrl,
                              status: st,
                            })
                          }
                          className="w-16 h-16 rounded-control border border-line bg-surface-muted overflow-hidden flex items-center justify-center shrink-0 hover:border-brand transition-colors cursor-pointer group relative"
                          title={tr("اضغط للمعاينة المكبرة", "Click to preview")}
                        >
                          {isImg ? (
                            <img
                              src={fullUrl}
                              alt={att.label || att.file_name || "مرفق"}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-brand gap-0.5">
                              <FileText className="w-6 h-6" />
                              <span className="text-[9px] font-mono font-bold uppercase">
                                {isPdf ? "PDF" : "FILE"}
                              </span>
                            </div>
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  id: docId,
                                  label: att.label || att.file_name || tr("مستند", "Document"),
                                  fileName: att.file_name,
                                  url: fullUrl,
                                  status: st,
                                })
                              }
                              className="font-semibold text-brand hover:underline truncate text-start cursor-pointer"
                            >
                              {att.label || att.file_name}
                            </button>
                            <Badge tone={st === "approved" ? "success" : st === "rejected" ? "danger" : "warning"}>
                              {st === "approved"
                                ? tr("معتمد", "Approved")
                                : st === "rejected"
                                ? tr("مرفوض", "Rejected")
                                : tr("قيد المراجعة", "Pending")}
                            </Badge>
                          </div>
                          {att.file_name && (
                            <p className="text-[11px] text-ink-muted break-all leading-snug" dir="ltr">
                              {att.file_name}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  id: docId,
                                  label: att.label || att.file_name || tr("مستند", "Document"),
                                  fileName: att.file_name,
                                  url: fullUrl,
                                  status: st,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{tr("معاينة مكبرة", "Preview")}</span>
                            </button>
                            <a
                              href={fullUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-ink hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{tr("فتح في نافذة جديدة", "Open in new tab")}</span>
                            </a>
                          </div>
                        </div>
                      </div>

                      {att.review_notes && (
                        <p className="text-2xs text-ink-soft">
                          {tr("ملاحظة المراجع:", "Review note:")} {att.review_notes}
                        </p>
                      )}

                      {!readOnly && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line/60">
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
                      )}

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

      {/* Full-Screen In-Dashboard Document Preview Modal (Images & PDFs) */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-surface border border-line rounded-card shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-line bg-surface-muted flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-ink truncate">{previewDoc.label}</h3>
                {previewDoc.fileName && (
                  <p className="text-[11px] font-mono text-ink-muted break-all" dir="ltr">
                    {previewDoc.fileName}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!readOnly && previewDoc.status !== "approved" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    disabled={reviewingDoc}
                    onClick={async () => {
                      await handleReviewDoc(previewDoc.id, "approved");
                      setPreviewDoc(null);
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{tr("اعتماد المستند", "Approve")}</span>
                  </Button>
                )}
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-control border border-line bg-surface text-xs font-semibold text-ink hover:bg-line/30"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{tr("فتح خارجياً", "Open")}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-control border border-line bg-surface text-ink-muted hover:text-ink cursor-pointer"
                  aria-label={tr("إغلاق", "Close")}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-zinc-900/95 flex items-center justify-center overflow-auto min-h-[60vh] p-3">
              {isImageAttachment(previewDoc.url, previewDoc.fileName) ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.label}
                  className="max-w-full max-h-[75vh] object-contain rounded shadow-lg"
                />
              ) : isPdfAttachment(previewDoc.url, previewDoc.fileName) ? (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.label}
                  className="w-full h-[75vh] bg-white rounded border-0"
                />
              ) : (
                <div className="text-center text-white space-y-3 p-6">
                  <FileText className="w-12 h-12 mx-auto opacity-80" />
                  <p className="text-sm font-medium">{previewDoc.fileName || previewDoc.label}</p>
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-brand text-brand-fg text-xs font-semibold"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{tr("تحميل / فتح الملف", "Download / Open File")}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
