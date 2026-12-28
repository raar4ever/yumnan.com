"use client";
import { formatArabicDate, offsetRiyadhIso } from "../../lib/formatDate";
import { DataTable, type DataTableColumn } from "../ui/DataTable";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { Tabs, type TabItem } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { OrgLogo, useActiveOrg } from "../ui/OrgLogo";
import {
  Mail,
  Inbox,
  Send,
  ShieldAlert,
  Clock,
  RefreshCw,
  Plus,
  Search,
  X,
  FileText,
  Building2,
  Lock,
  CheckCircle2,
  AlertCircle,
  Printer,
  Share2,
  QrCode,
} from "lucide-react";

type CorrespondenceDirection = "inward" | "outward" | "internal";
type DirectionFilter = "all" | CorrespondenceDirection;
type ConfidentialityLevel = "normal" | "secret" | "top_secret";
type UrgencyLevel = "normal" | "urgent" | "immediate";
type CorrespondenceStatus =
  | "draft"
  | "sent"
  | "received"
  | "under_review"
  | "referred"
  | "replied"
  | "archived"
  | "completed";

type DepartmentKey =
  | "dept_financial_affairs"
  | "dept_social_programs"
  | "dept_resource_dev"
  | "dept_volunteering"
  | "dept_hr_admin"
  | "dept_executive_mgmt";

interface CorrespondenceItem {
  id: number;
  reference_number: string;
  tracking_number?: string;
  direction: CorrespondenceDirection;
  category: string;
  subject: string;
  external_party: string;
  confidentiality_level: ConfidentialityLevel;
  urgency_level: UrgencyLevel;
  correspondence_date: string;
  due_date: string | null;
  summary: string | null;
  action_required: string | null;
  assigned_department: string | null;
  assigned_to: string | null;
  letter_content: string | null;
  signatory_title: string | null;
  signatory_name: string | null;
  attachment_url: string | null;
  status: CorrespondenceStatus;
}

interface CorrespondenceResponse {
  records: CorrespondenceItem[];
  metrics: {
    total_correspondence: number;
    inward_count: number;
    outward_count: number;
    urgent_count: number;
    pending_action_count: number;
  };
}

interface CreateFormState {
  reference_number: string;
  direction: CorrespondenceDirection;
  category: string;
  subject: string;
  external_party: string;
  confidentiality_level: ConfidentialityLevel;
  urgency_level: UrgencyLevel;
  correspondence_date: string;
  due_date: string;
  action_required: string;
  assigned_department: DepartmentKey;
  assigned_to: string;
  summary: string;
  letter_content: string;
  signatory_title: string;
  signatory_name: string;
}

interface ReferFormState {
  assigned_department: DepartmentKey;
  assigned_to: string;
  action_required: string;
  due_date: string;
  notes: string;
}

const DEPARTMENT_KEYS: readonly DepartmentKey[] = [
  "dept_financial_affairs",
  "dept_social_programs",
  "dept_resource_dev",
  "dept_volunteering",
  "dept_hr_admin",
  "dept_executive_mgmt",
];

const KNOWN_DEPARTMENTS: ReadonlySet<string> = new Set<string>(DEPARTMENT_KEYS);

const CATEGORY_KEYS = [
  "official_letter",
  "administrative_decision",
  "regulatory_circular",
  "internal_memo",
  "partnership_mou",
  "financial_report",
] as const;

const STATUS_TONES: Record<string, NonNullable<BadgeProps["tone"]>> = {
  completed: "success",
  replied: "success",
  referred: "brand",
  sent: "info",
  received: "info",
  registered: "warning",
  under_review: "warning",
  draft: "neutral",
  archived: "neutral",
};

function getDateOffset(days: number): string {
  return offsetRiyadhIso(days);
}

function generateReferenceNumber(): string {
  return `CORR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function createInitialForm(): CreateFormState {
  return {
    reference_number: generateReferenceNumber(),
    direction: "inward",
    category: "official_letter",
    subject: "",
    external_party: "",
    confidentiality_level: "normal",
    urgency_level: "normal",
    correspondence_date: getDateOffset(0),
    due_date: getDateOffset(7),
    action_required: "",
    assigned_department: "dept_financial_affairs",
    assigned_to: "",
    summary: "",
    letter_content: "",
    signatory_title: "ceo_signature",
    signatory_name: "",
  };
}

function createInitialReferForm(rec?: CorrespondenceItem): ReferFormState {
  return {
    assigned_department: "dept_financial_affairs",
    assigned_to: rec?.assigned_to || "",
    action_required: rec?.action_required || "",
    due_date: rec?.due_date || getDateOffset(7),
    notes: "",
  };
}

export function CorrespondenceView() {
  const activeOrg = useActiveOrg();
  const { locale, t } = useLanguage();
  const { data: master, getReferenceOptions, quickCreateReference } = useMasterData();
  const isAr = locale === "ar";
  const tr = useCallback((ar: string, en: string) => (isAr ? ar : en), [isAr]);

  const [data, setData] = useState<CorrespondenceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("all");

  // Print Official Letter Preview
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedForPrint, setSelectedForPrint] = useState<CorrespondenceItem | null>(null);

  // Referral Drawer
  const [isReferModalOpen, setIsReferModalOpen] = useState(false);
  const [selectedForReferral, setSelectedForReferral] = useState<CorrespondenceItem | null>(null);
  const [referSubmitting, setReferSubmitting] = useState(false);
  const [referForm, setReferForm] = useState<ReferFormState>(() => createInitialReferForm());

  // New Record Drawer
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<CreateFormState>(createInitialForm);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/correspondence");
      if (res && res.data) {
        setData(res.data as CorrespondenceResponse);
      }
    } catch (err) {
      console.error("Failed to load correspondence:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/tenant/correspondence")
      .then((res) => {
        if (active && res && res.data) {
          setData(res.data as CorrespondenceResponse);
        }
      })
      .catch((err) => {
        console.error("Failed to load correspondence:", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isPrintModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsPrintModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isPrintModalOpen]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      if (attachmentFile) {
        const fd = new FormData();
        Object.entries(form as Record<string, any>).forEach(([k, v]) => {
          if (v !== null && v !== undefined && v !== "") fd.append(k, String(v));
        });
        fd.append("attachment_file", attachmentFile);
        await apiRequest("/tenant/correspondence", {
          method: "POST",
          body: fd,
        });
      } else {
        await apiRequest("/tenant/correspondence", {
          method: "POST",
          body: JSON.stringify(form),
        });
      }
      setIsModalOpen(false);
      setAttachmentFile(null);
      setForm(createInitialForm());
      await fetchData();
    } catch (err) {
      console.error("Failed to record correspondence:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForReferral) return;
    try {
      setReferSubmitting(true);
      const deptTranslated =
        t(`correspondence.${referForm.assigned_department}`) || referForm.assigned_department;
      await apiRequest(`/tenant/correspondence/${selectedForReferral.id}/refer`, {
        method: "POST",
        body: JSON.stringify({
          assigned_department: deptTranslated,
          assigned_to: referForm.assigned_to,
          action_required: referForm.action_required,
          due_date: referForm.due_date,
          notes: referForm.notes,
        }),
      });
      setIsReferModalOpen(false);
      setSelectedForReferral(null);
      await fetchData();
    } catch (err) {
      console.error("Failed to refer transaction:", err);
    } finally {
      setReferSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id: number, newStatus: CorrespondenceStatus) => {
    try {
      await apiRequest(`/tenant/correspondence/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: newStatus }),
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const openPrintModal = (rec: CorrespondenceItem) => {
    setSelectedForPrint(rec);
    setIsPrintModalOpen(true);
  };

  const openReferModal = (rec: CorrespondenceItem) => {
    setSelectedForReferral(rec);
    setReferForm(createInitialReferForm(rec));
    setIsReferModalOpen(true);
  };

  const closeReferModal = useCallback(() => {
    setIsReferModalOpen(false);
    setSelectedForReferral(null);
  }, []);

  const records = useMemo(() => data?.records ?? [], [data?.records]);

  const directionCounts = useMemo(() => {
    let inward = 0;
    let outward = 0;
    let internal = 0;
    let urgent = 0;
    let pending = 0;
    for (const rec of records) {
      if (rec.direction === "inward") inward += 1;
      else if (rec.direction === "outward") outward += 1;
      else internal += 1;

      if (
        rec.urgency_level === "urgent" ||
        rec.urgency_level === "immediate" ||
        rec.confidentiality_level === "top_secret" ||
        rec.confidentiality_level === "secret"
      ) {
        urgent += 1;
      }
      if (!["completed", "closed", "archived"].includes(rec.status)) {
        pending += 1;
      }
    }
    return { all: records.length, inward, outward, internal, urgent, pending };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      const matchesSearch =
        !q ||
        rec.subject.toLowerCase().includes(q) ||
        (rec.reference_number || "").toLowerCase().includes(q) ||
        (rec.tracking_number || "").toLowerCase().includes(q) ||
        (rec.external_party || "").toLowerCase().includes(q) ||
        (rec.assigned_department || "").toLowerCase().includes(q);
      const matchesDir = directionFilter === "all" || rec.direction === directionFilter;
      return matchesSearch && matchesDir;
    });
  }, [records, searchQuery, directionFilter]);

  const tabItems: TabItem<DirectionFilter>[] = useMemo(
    () => [
      { id: "all", label: t("common.all"), count: directionCounts.all },
      { id: "inward", label: t("correspondence.dir_inward"), icon: Inbox, count: directionCounts.inward },
      { id: "outward", label: t("correspondence.dir_outward"), icon: Send, count: directionCounts.outward },
      { id: "internal", label: t("correspondence.dir_internal"), icon: FileText, count: directionCounts.internal },
    ],
    [t, directionCounts]
  );

  const formatDepartment = (dept: string | null): string => {
    if (!dept) return "-";
    return KNOWN_DEPARTMENTS.has(dept) ? t(`correspondence.${dept}`) : dept;
  };

  const formatSignatoryTitle = (title: string | null): string => {
    if (!title || title === "ceo_signature") {
      return tr("المدير التنفيذي", "Chief Executive Officer");
    }
    return title;
  };

  const getStatusLabel = (status: string): string => {
    const key = `correspondence.status_${status}`;
    const translated = t(key);
    if (translated && translated !== key) return translated;
    const fallbacks: Record<string, string> = {
      draft: tr("مسودة", "Draft"),
      sent: tr("مرسلة", "Sent"),
      received: tr("مستلمة", "Received"),
      registered: tr("مسجلة (قيد الإجراء)", "Registered"),
      under_review: tr("قيد الإجراء", "Under Review"),
      referred: tr("محالة", "Referred"),
      replied: tr("تم الرد", "Replied"),
      archived: tr("مؤرشفة", "Archived"),
      completed: tr("منجزة", "Completed"),
    };
    return fallbacks[status] ?? tr("غير محدد", "Unknown");
  };

  const getStatusTone = (status: string): NonNullable<BadgeProps["tone"]> => {
    return STATUS_TONES[status as CorrespondenceStatus] ?? "neutral";
  };

  const renderDirectionBadge = (dir: CorrespondenceDirection) => {
    if (dir === "inward") {
      return (
        <Badge tone="info">
          <Inbox className="w-3 h-3" />
          {t("correspondence.dir_inward")}
        </Badge>
      );
    }
    if (dir === "outward") {
      return (
        <Badge tone="success">
          <Send className="w-3 h-3" />
          {t("correspondence.dir_outward")}
        </Badge>
      );
    }
    return (
      <Badge tone="brand">
        <FileText className="w-3 h-3" />
        {t("correspondence.dir_internal")}
      </Badge>
    );
  };

  const renderConfidentialityBadge = (level: ConfidentialityLevel) => {
    if (level === "top_secret") {
      return (
        <Badge tone="danger">
          <Lock className="w-3 h-3" />
          {t("correspondence.conf_top_secret")}
        </Badge>
      );
    }
    if (level === "secret") {
      return (
        <Badge tone="warning">
          <Lock className="w-3 h-3" />
          {t("correspondence.conf_secret")}
        </Badge>
      );
    }
    return <Badge tone="neutral">{t("correspondence.conf_normal")}</Badge>;
  };

  const renderUrgencyBadge = (urg: UrgencyLevel) => {
    if (urg === "immediate") {
      return (
        <Badge tone="danger">
          <AlertCircle className="w-3 h-3" />
          {t("correspondence.urg_immediate")}
        </Badge>
      );
    }
    if (urg === "urgent") {
      return (
        <Badge tone="warning">
          <Clock className="w-3 h-3" />
          {t("correspondence.urg_urgent")}
        </Badge>
      );
    }
    return <Badge tone="neutral">{t("correspondence.urg_normal")}</Badge>;
  };

  const hasActiveFilters = searchQuery.trim().length > 0 || directionFilter !== "all";

  return (
    <div className="space-y-6">
      <div className="space-y-6 print:hidden">
        {/* Header */}
        <PageHeader
          title={t("correspondence.title")}
          subtitle={t("correspondence.subtitle")}
          icon={<Mail className="w-5 h-5" />}
          actions={
            <>
              <Button onClick={() => setIsModalOpen(true)}>
                <Plus className="w-4 h-4" />
                {t("correspondence.add_record")}
              </Button>
              <Button
                variant="secondary"
                size="icon"
                onClick={fetchData}
                aria-label={tr("تحديث البيانات", "Refresh data")}
                title={tr("تحديث البيانات", "Refresh data")}
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </>
          }
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <KpiCard
            label={t("correspondence.metric_total")}
            value={directionCounts.all}
            loading={loading}
            icon={<FileText className="w-5 h-5" />}
            tone="navy"
          />
          <KpiCard
            label={t("correspondence.metric_inward")}
            value={directionCounts.inward}
            loading={loading}
            icon={<Inbox className="w-5 h-5" />}
            tone="sky"
          />
          <KpiCard
            label={t("correspondence.metric_outward")}
            value={directionCounts.outward}
            loading={loading}
            icon={<Send className="w-5 h-5" />}
            tone="emerald"
          />
          <KpiCard
            label={t("correspondence.metric_urgent")}
            value={directionCounts.urgent}
            loading={loading}
            icon={<ShieldAlert className="w-5 h-5" />}
            tone="rose"
          />
          <KpiCard
            label={t("correspondence.metric_pending")}
            value={directionCounts.pending}
            loading={loading}
            icon={<Clock className="w-5 h-5" />}
            tone="amber"
          />
        </div>

        {/* Direction Tabs (Single unified search inside DataTable) */}
        <Tabs
          items={tabItems}
          value={directionFilter}
          onChange={setDirectionFilter}
        />

        {/* Correspondence Unified DataTable */}
        <DataTable<CorrespondenceItem>
          data={filteredRecords}
          loading={loading}
          getRowId={(rec) => rec.id}
          isAr={isAr}
          searchable
          searchPlaceholder={tr("بحث برقم القيد أو الموضوع أو الجهة الخارجية...", "Search ref #, subject, or external party...")}
          emptyState={
            <EmptyState
              icon={Mail}
              title={
                hasActiveFilters
                  ? tr("لا توجد معاملات مطابقة", "No matching correspondence")
                  : tr("لا توجد معاملات بعد", "No correspondence yet")
              }
              description={
                hasActiveFilters
                  ? tr("جرّب تعديل كلمات البحث أو التصنيف.", "Try adjusting your search or filter.")
                  : tr("ابدأ بقيد أول معاملة واردة أو صادرة.", "Log your first inward or outward letter.")
              }
              action={
                hasActiveFilters ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearchQuery("");
                      setDirectionFilter("all");
                    }}
                  >
                    {tr("مسح التصفية", "Clear filters")}
                  </Button>
                ) : (
                  <Button onClick={() => setIsModalOpen(true)}>
                    <Plus className="w-4 h-4" />
                    {t("correspondence.add_record")}
                  </Button>
                )
              }
            />
          }
            searchFilter={(rec, q) =>
              String(rec.reference_number || rec.tracking_number || "").toLowerCase().includes(q) ||
              (rec.subject || "").toLowerCase().includes(q) ||
              (rec.external_party || "").toLowerCase().includes(q)
            }
            defaultSort={{ key: "correspondence_date", dir: "desc" }}
            pageSize={15}
            onRowClick={(rec) => openPrintModal(rec)}
            columns={
              [
                {
                  key: "reference_number",
                  header: t("correspondence.ref_number"),
                  sticky: "start",
                  nowrap: true,
                  sortable: true,
                  sortValue: (rec) => rec.reference_number || rec.tracking_number || "",
                  mobileRole: "subtitle",
                  render: (rec) => (
                    <span className="font-mono font-semibold text-brand">
                      {rec.reference_number || rec.tracking_number}
                    </span>
                  ),
                },
                {
                  key: "direction",
                  header: t("correspondence.direction"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (rec) => rec.direction,
                  mobileRole: "field",
                  render: (rec) => renderDirectionBadge(rec.direction),
                },
                {
                  key: "subject",
                  header: t("correspondence.subject"),
                  sortable: true,
                  sortValue: (rec) => rec.subject,
                  mobileRole: "title",
                  render: (rec) => (
                    <span className="font-semibold text-ink block truncate max-w-[165px] xl:max-w-[220px]" title={rec.subject}>
                      {rec.subject}
                    </span>
                  ),
                },
                {
                  key: "external_party",
                  header: t("correspondence.external_party"),
                  sortable: true,
                  sortValue: (rec) => rec.external_party,
                  mobileRole: "field",
                  render: (rec) => (
                    <span className="text-ink-soft block truncate max-w-[120px] xl:max-w-[160px]" title={rec.external_party}>
                      {rec.external_party}
                    </span>
                  ),
                },
                {
                  key: "correspondence_date",
                  header: t("correspondence.corr_date"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (rec) => rec.correspondence_date,
                  mobileRole: "field",
                  render: (rec) => (
                    <span className="font-mono text-ink-muted">
                      {isAr ? formatArabicDate(rec.correspondence_date) : rec.correspondence_date}
                    </span>
                  ),
                },
                {
                  key: "priority",
                  header: tr("الأسبقية / السرية", "Priority / Sec."),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (rec) => `${rec.urgency_level}-${rec.confidentiality_level}`,
                  mobileRole: "field",
                  render: (rec) => (
                    <div className="inline-flex items-center gap-1">
                      {renderUrgencyBadge(rec.urgency_level)}
                      {rec.confidentiality_level !== "normal" &&
                        renderConfidentialityBadge(rec.confidentiality_level)}
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: t("common.status"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (rec) => rec.status,
                  mobileRole: "badge",
                  render: (rec) => <Badge tone={getStatusTone(rec.status)}>{getStatusLabel(rec.status)}</Badge>,
                },
              ] as DataTableColumn<CorrespondenceItem>[]
            }
            renderRowActions={(rec) => ({
              primary: {
                id: "print",
                label: tr("الخطاب", "Letter"),
                icon: <Printer className="w-3.5 h-3.5" />,
                onClick: () => openPrintModal(rec),
              },
              secondary: [
                {
                  id: "refer",
                  label: t("correspondence.refer_transaction"),
                  icon: <Share2 className="w-3.5 h-3.5 text-brand" />,
                  onClick: () => openReferModal(rec),
                },
                ...(rec.status !== "completed"
                  ? [
                      {
                        id: "complete",
                        label: t("correspondence.status_completed"),
                        icon: <CheckCircle2 className="w-3.5 h-3.5 text-success" />,
                        tone: "success" as const,
                        onClick: () => handleUpdateStatus(rec.id, "completed"),
                      },
                    ]
                  : []),
              ],
            })}
          />
      </div>

      {/* Printable Official Administrative Letter & Referral Minutes */}
      {isPrintModalOpen && selectedForPrint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-night/60 backdrop-blur-xs print:static print:inset-auto print:block print:bg-transparent print:p-0"
          role="dialog"
          aria-modal="true"
          aria-label={t("correspondence.official_letter_title")}
        >
          <div className="bg-surface border border-line rounded-card w-full max-w-4xl max-h-[92vh] flex flex-col shadow-pop overflow-hidden print:max-w-none print:max-h-none print:border-none print:rounded-none print:shadow-none print:overflow-visible">
            {/* Preview Header Controls (Hidden on Print) */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-surface-muted/60 border-b border-line print:hidden">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-control bg-brand/10 text-brand flex items-center justify-center shrink-0">
                  <Printer className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-ink truncate">
                    {t("correspondence.official_letter_title")}
                  </h3>
                  <p className="text-xs text-ink-muted font-mono">
                    {selectedForPrint.reference_number || selectedForPrint.tracking_number}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="accent" size="sm" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" />
                  {t("correspondence.print_letter")}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsPrintModalOpen(false)}
                  aria-label={tr("إغلاق", "Close")}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Printable Document Body */}
            <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-surface text-ink print:p-0 print:m-0 print:overflow-visible">
              <div className="max-w-3xl mx-auto border border-line-strong p-8 rounded-card relative print:border-none print:p-2">
                {/* Official Letterhead */}
                <div className="flex items-start justify-between gap-4 border-b-2 border-line pb-5 mb-6">
                  {/* Start: National Emblem & NGO Info */}
                  <div className="text-start space-y-1">
                    <div className="text-xs font-bold text-ink-soft">
                      {t("volunteers.country_ksa")}
                    </div>
                    <div className="text-xs font-bold text-brand">
                      {t("volunteers.ncnp_center_name")}
                    </div>
                    <div className="text-sm font-bold text-ink mt-1">
                      {activeOrg?.ngo_name || t("brand.name")}
                    </div>
                    <div className="text-xs font-medium text-ink-muted">
                      {t("volunteers.license_prefix")}{" "}
                      <span className="font-mono font-bold text-ink">
                        {activeOrg?.license_number || "—"}
                      </span>
                    </div>
                  </div>

                  {/* Center: Organization Logo & Barcode */}
                  <div className="flex flex-col items-center justify-center text-center px-4">
                    <OrgLogo
                      logoUrl={activeOrg?.portal_logo_url}
                      name={activeOrg?.ngo_name || t("brand.name")}
                      size="lg"
                      className="mb-1"
                    />
                    <div className="font-mono text-2xs text-ink-muted mt-1 font-bold">
                      ||| | ||||| || |||| || |||
                    </div>
                    <div className="font-mono text-2xs text-ink-soft font-bold">
                      {selectedForPrint.reference_number || selectedForPrint.tracking_number}
                    </div>
                  </div>

                  {/* End: Metadata Box */}
                  <div className="text-end space-y-1 text-xs">
                    <div className="text-ink-muted">
                      {t("correspondence.letter_ref_no")}:{" "}
                      <span className="font-mono font-bold text-ink">
                        {selectedForPrint.reference_number || selectedForPrint.tracking_number}
                      </span>
                    </div>
                    <div className="text-ink-muted">
                      {t("correspondence.letter_date")}:{" "}
                      <span className="font-mono font-bold text-ink">
                        {selectedForPrint.correspondence_date}
                      </span>
                    </div>
                    <div className="text-ink-muted">
                      {t("correspondence.confidentiality")}:{" "}
                      <span className="font-bold text-danger">
                        {t(`correspondence.conf_${selectedForPrint.confidentiality_level}`)}
                      </span>
                    </div>
                    <div className="text-ink-muted">
                      {t("correspondence.urgency")}:{" "}
                      <span className="font-bold text-warning">
                        {t(`correspondence.urg_${selectedForPrint.urgency_level}`)}
                      </span>
                    </div>
                    <div className="text-ink-muted">
                      {t("correspondence.letter_attachments")}:{" "}
                      <span className="font-medium text-ink-soft">
                        {t("correspondence.attachments_included")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recipient Line */}
                <div className="mt-8 mb-6">
                  <div className="text-sm font-bold text-ink">
                    {t("correspondence.salutation_prefix")} /{" "}
                    {selectedForPrint.external_party ||
                      tr("إلى من يهمه الأمر", "To Whom It May Concern")}{" "}
                    <span className="font-medium text-ink-soft">
                      {t("correspondence.salutation_suffix")}
                    </span>
                  </div>
                  <div className="text-xs text-ink-muted mt-1">
                    {t("correspondence.subject_label")}{" "}
                    <span className="font-bold text-ink">{selectedForPrint.subject}</span>
                  </div>
                </div>

                {/* Greeting */}
                <div className="text-sm font-bold text-ink mb-6">
                  {t("correspondence.official_letter_greeting")}
                </div>

                {/* Letter Content / Body */}
                <div className="text-sm leading-relaxed text-ink-soft whitespace-pre-line mb-8 min-h-[140px] text-justify bg-surface-muted/60 p-4 rounded-control border border-line">
                  {selectedForPrint.letter_content || (
                    <>
                      {selectedForPrint.summary || selectedForPrint.subject}
                      {"\n\n"}
                      {selectedForPrint.action_required &&
                        `${t("correspondence.action_tracking_label")} ${selectedForPrint.action_required}`}
                    </>
                  )}
                </div>

                {/* Closing */}
                <div className="text-center font-bold text-ink text-sm mb-12">
                  {t("correspondence.official_letter_closing")}
                </div>

                {/* Official Signatures & Seal Section */}
                <div className="grid grid-cols-2 gap-8 items-end pt-6 border-t border-line mt-10">
                  {/* Signatory */}
                  <div className="text-center space-y-2">
                    <div className="text-xs font-bold text-ink-muted">
                      {formatSignatoryTitle(selectedForPrint.signatory_title)}
                    </div>
                    <div className="text-sm font-bold text-ink">
                      {selectedForPrint.signatory_name || t("correspondence.default_signatory_name")}
                    </div>
                    <div className="pt-2">
                      <Badge tone="success">{t("correspondence.digital_sig_attestation")}</Badge>
                    </div>
                  </div>

                  {/* Stamp & Seal */}
                  <div className="text-center flex flex-col items-center">
                    <div className="w-28 h-28 rounded-full border-4 border-double border-brand p-2 flex flex-col items-center justify-center text-brand bg-info-soft/50">
                      <div className="text-2xs font-bold leading-tight">
                        {t("correspondence.seal_ngo")}
                      </div>
                      <div className="text-2xs font-semibold text-ink-soft mt-0.5">
                        {t("correspondence.seal_license")}
                      </div>
                      <div className="text-2xs text-info font-bold mt-0.5">
                        {t("correspondence.seal_type_outgoing")}
                      </div>
                    </div>
                    <div className="text-2xs text-ink-muted font-mono mt-1.5 font-semibold">
                      {tr("ختم موثّق 2026", "VERIFIED-SEAL-2026")}
                    </div>
                  </div>
                </div>

                {/* Administrative Referral & Direction Trail Strip */}
                {(selectedForPrint.assigned_department || selectedForPrint.action_required) && (
                  <div className="mt-8 pt-4 border-t-2 border-dashed border-line-strong bg-surface-muted/60 p-4 rounded-control text-xs space-y-1.5">
                    <div className="font-bold text-ink flex items-center gap-1.5 mb-2">
                      <Share2 className="w-3.5 h-3.5 text-brand" />
                      {t("correspondence.referral_strip_title")}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-ink-soft">
                      <div>
                        <span className="text-ink-muted font-medium">
                          {t("correspondence.assigned_dept")}:
                        </span>{" "}
                        <span className="font-bold text-ink">
                          {formatDepartment(selectedForPrint.assigned_department)}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-muted font-medium">
                          {t("correspondence.assigned_to")}:
                        </span>{" "}
                        <span className="font-bold text-ink">
                          {selectedForPrint.assigned_to || "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-muted font-medium">
                          {t("correspondence.due_date")}:
                        </span>{" "}
                        <span className="font-mono font-bold text-danger">
                          {selectedForPrint.due_date || "-"}
                        </span>
                      </div>
                    </div>
                    {selectedForPrint.action_required && (
                      <div className="pt-1 text-ink-soft">
                        <span className="text-ink-muted font-medium">
                          {t("correspondence.action_required")}:
                        </span>{" "}
                        <span className="font-semibold text-ink">
                          {selectedForPrint.action_required}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Verification Footer */}
                <div className="mt-8 pt-4 border-t border-line flex items-center justify-between gap-4 text-2xs text-ink-muted">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-6 h-6 text-ink-soft shrink-0" />
                    <span>{t("correspondence.digital_verification_notice")}</span>
                  </div>
                  <div className="font-mono font-bold text-ink-soft shrink-0">
                    {tr("وثيقة يُمنان الموثّقة", "YUMNAN-VERIFIED-DOC")}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drawer: Refer & Dispatch Transaction */}
      <Drawer
        open={isReferModalOpen && Boolean(selectedForReferral)}
        onClose={closeReferModal}
        title={t("correspondence.refer_transaction")}
        description={
          selectedForReferral
            ? selectedForReferral.reference_number || selectedForReferral.tracking_number
            : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={closeReferModal}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="refer-correspondence-form" disabled={referSubmitting}>
              {referSubmitting ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        {selectedForReferral && (
          <div className="space-y-4">
            <div className="p-3 bg-surface-muted rounded-control border border-line text-xs">
              <div className="text-ink-muted">
                {t("correspondence.ref_number")}:{" "}
                <span className="font-mono text-brand font-semibold">
                  {selectedForReferral.reference_number || selectedForReferral.tracking_number}
                </span>
              </div>
              <div className="text-ink font-semibold mt-1 line-clamp-2">
                {selectedForReferral.subject}
              </div>
            </div>

            <form id="refer-correspondence-form" onSubmit={handleReferSubmit} className="space-y-4">
              <Field label={t("correspondence.assigned_dept")} required>
                <Select
                  value={referForm.assigned_department}
                  onChange={(e) =>
                    setReferForm({
                      ...referForm,
                      assigned_department: e.target.value as DepartmentKey,
                    })
                  }
                >
                  {DEPARTMENT_KEYS.map((deptKey) => (
                    <option key={deptKey} value={deptKey}>
                      {t(`correspondence.${deptKey}`)}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label={t("correspondence.assigned_to")}>
                <SearchableSelect
                  options={master.employees.map((emp) => ({
                    value: emp.full_name,
                    label: emp.full_name,
                    sublabel: emp.job_title,
                  }))}
                  value={referForm.assigned_to}
                  onChange={(val) => setReferForm({ ...referForm, assigned_to: val })}
                  placeholder={tr("اختر الموظف...", "Select employee...")}
                  isAr={isAr}
                />
              </Field>

              <Field label={t("correspondence.action_required")} required>
                <Input
                  type="text"
                  required
                  value={referForm.action_required}
                  onChange={(e) => setReferForm({ ...referForm, action_required: e.target.value })}
                />
              </Field>

              <Field label={t("correspondence.due_date")}>
                <Input
                  type="date"
                  value={referForm.due_date}
                  onChange={(e) => setReferForm({ ...referForm, due_date: e.target.value })}
                />
              </Field>

              <Field label={t("correspondence.referral_notes")}>
                <Textarea
                  rows={3}
                  value={referForm.notes}
                  onChange={(e) => setReferForm({ ...referForm, notes: e.target.value })}
                />
              </Field>
            </form>
          </div>
        )}
      </Drawer>

      {/* Drawer: New Correspondence */}
      <Drawer
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t("correspondence.add_record")}
        className="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="create-correspondence-form" disabled={submitting}>
              {submitting ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id="create-correspondence-form" onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("correspondence.ref_number")} required>
              <Input
                type="text"
                required
                value={form.reference_number}
                onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("correspondence.direction")} required>
              <Select
                value={form.direction}
                onChange={(e) =>
                  setForm({ ...form, direction: e.target.value as CorrespondenceDirection })
                }
              >
                <option value="inward">{t("correspondence.dir_inward")}</option>
                <option value="outward">{t("correspondence.dir_outward")}</option>
                <option value="internal">{t("correspondence.dir_internal")}</option>
              </Select>
            </Field>

            <Field label={t("correspondence.category")} required>
              <Select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORY_KEYS.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`correspondence.category_${cat}`)}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={t("correspondence.external_party")} required>
              <SearchableSelect
                options={getReferenceOptions("external_entity", undefined, "name_ar")}
                value={form.external_party}
                onChange={(val) => setForm({ ...form, external_party: val })}
                placeholder={tr("اختر الجهة الخارجية...", "Select external party...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("external_entity", name, undefined, "name_ar")}
              />
            </Field>

            <Field label={t("correspondence.subject")} required className="sm:col-span-2">
              <Input
                type="text"
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </Field>

            <Field label={t("correspondence.confidentiality")}>
              <Select
                value={form.confidentiality_level}
                onChange={(e) =>
                  setForm({
                    ...form,
                    confidentiality_level: e.target.value as ConfidentialityLevel,
                  })
                }
              >
                <option value="normal">{t("correspondence.conf_normal")}</option>
                <option value="secret">{t("correspondence.conf_secret")}</option>
                <option value="top_secret">{t("correspondence.conf_top_secret")}</option>
              </Select>
            </Field>

            <Field label={t("correspondence.urgency")}>
              <Select
                value={form.urgency_level}
                onChange={(e) =>
                  setForm({ ...form, urgency_level: e.target.value as UrgencyLevel })
                }
              >
                <option value="normal">{t("correspondence.urg_normal")}</option>
                <option value="urgent">{t("correspondence.urg_urgent")}</option>
                <option value="immediate">{t("correspondence.urg_immediate")}</option>
              </Select>
            </Field>

            <Field label={t("correspondence.corr_date")} required>
              <Input
                type="date"
                required
                value={form.correspondence_date}
                onChange={(e) => setForm({ ...form, correspondence_date: e.target.value })}
              />
            </Field>

            <Field label={t("correspondence.due_date")}>
              <Input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </Field>

            <Field label={isAr ? "تاريخ التذكير والمتابعة" : "Reminder Date"}>
              <Input
                type="date"
                value={(form as any).reminder_date || ""}
                onChange={(e) => setForm({ ...form, ...({ reminder_date: e.target.value } as any) })}
              />
            </Field>

            <Field label={isAr ? "ربط كرد على معاملة سابقة (اختياري)" : "Reply To Original Record (Optional)"}>
              <Select
                value={(form as any).parent_correspondence_id || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ...({ parent_correspondence_id: e.target.value ? Number(e.target.value) : null } as any),
                  })
                }
              >
                <option value="">{isAr ? "— معاملة مستقلة —" : "— Standalone —"}</option>
                {(data?.records ?? []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.reference_number || r.tracking_number} — {r.subject}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={isAr ? "مرفق المعاملة (PDF / صورة / Word)" : "Attachment File"} className="sm:col-span-2">
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xlsx"
                onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
              />
            </Field>

            <Field label={t("correspondence.assigned_dept")}>
              <Select
                value={form.assigned_department}
                onChange={(e) =>
                  setForm({
                    ...form,
                    assigned_department: e.target.value as DepartmentKey,
                  })
                }
              >
                {DEPARTMENT_KEYS.map((deptKey) => (
                  <option key={deptKey} value={deptKey}>
                    {t(`correspondence.${deptKey}`)}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={t("correspondence.assigned_to")}>
              <SearchableSelect
                options={master.employees.map((emp) => ({
                  value: emp.full_name,
                  label: emp.full_name,
                  sublabel: emp.job_title,
                }))}
                value={form.assigned_to}
                onChange={(val) => setForm({ ...form, assigned_to: val })}
                placeholder={tr("اختر الموظف المسند إليه...", "Select employee...")}
                isAr={isAr}
              />
            </Field>

            <Field label={t("correspondence.action_required")} className="sm:col-span-2">
              <Input
                type="text"
                value={form.action_required}
                onChange={(e) => setForm({ ...form, action_required: e.target.value })}
              />
            </Field>

            <Field label={t("correspondence.letter_content")} className="sm:col-span-2">
              <Textarea
                rows={4}
                value={form.letter_content}
                onChange={(e) => setForm({ ...form, letter_content: e.target.value })}
              />
            </Field>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
