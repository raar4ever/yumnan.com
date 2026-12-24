"use client";

import React, { useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
import { formatRiyadhSqlDateTime } from "../../lib/formatDate";
import { DataTable, type DataTableColumn } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Field, Input } from "../ui/Field";
import { Tabs, type TabItem } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import {
  ShieldAlert,
  Search,
  RefreshCw,
  Download,
  Clock,
  User,
  Globe,
  Eye,
} from "lucide-react";

type Tone = NonNullable<BadgeProps["tone"]>;

interface ActivityLogItem {
  id: number;
  user_id: number | null;
  user_name: string;
  module: string;
  action: string;
  description: string;
  details: unknown;
  ip_address: string | null;
  created_at: string;
}

interface ModuleOption {
  id: string;
  label: string;
}

interface AuditResponse {
  logs: ActivityLogItem[];
  total_count?: number;
  limit?: number;
  modules: ModuleOption[];
}

const MODULE_LABELS: Record<string, string> = {
  all: "كافة العمليات",
  financial: "المالية",
  accounting: "المالية",
  beneficiaries: "المستفيدون",
  donors: "التبرعات",
  awqaf: "الأوقاف",
  governance: "الحوكمة",
  volunteers: "التطوع",
  correspondence: "المراسلات",
  fleet: "الأسطول",
  hr: "الموارد البشرية",
  payroll: "الرواتب",
  inventory: "المستودعات",
  distribution: "التوزيع",
  settings: "إعدادات",
  auth: "الأمان",
};

const ACTION_META: Record<string, { label: string; csvLabel: string; tone: Tone }> = {
  approve: { label: "اعتماد", csvLabel: "اعتماد", tone: "success" },
  full_approval: { label: "اعتماد كامل", csvLabel: "اعتماد كامل", tone: "success" },
  partial_approval: { label: "اعتماد جزئي", csvLabel: "اعتماد جزئي", tone: "warning" },
  reject: { label: "رفض", csvLabel: "رفض", tone: "danger" },
  create: { label: "إنشاء", csvLabel: "إنشاء", tone: "info" },
  update: { label: "تعديل", csvLabel: "تعديل", tone: "warning" },
  delete: { label: "حذف", csvLabel: "حذف", tone: "danger" },
  export: { label: "تصدير", csvLabel: "تصدير", tone: "brand" },
  login: { label: "دخول", csvLabel: "تسجيل دخول", tone: "neutral" },
  donation: { label: "تبرع", csvLabel: "تبرع", tone: "success" },
  aid_payout: { label: "صرف مساعدة", csvLabel: "صرف مساعدة", tone: "info" },
  reverse: { label: "عكس قيد", csvLabel: "عكس قيد", tone: "warning" },
  manual: { label: "يدوي", csvLabel: "يدوي", tone: "neutral" },
  salary: { label: "راتب", csvLabel: "راتب", tone: "info" },
  post: { label: "ترحيل", csvLabel: "ترحيل", tone: "success" },
  deliver: { label: "تسليم", csvLabel: "تسليم", tone: "success" },
  invite: { label: "دعوة", csvLabel: "دعوة", tone: "info" },
  close_period: { label: "إغلاق فترة", csvLabel: "إغلاق فترة", tone: "warning" },
  reopen_period: { label: "إعادة فتح فترة", csvLabel: "إعادة فتح فترة", tone: "info" },
};

function getActorName(name?: string | null): string {
  const cleaned = (name || "").trim();
  const lower = cleaned.toLowerCase();
  if (!cleaned || lower.includes("system engine") || lower === "system") {
    return "النظام";
  }
  return cleaned;
}

const AUDIT_TOKEN_MAP: Record<string, string> = {
  donation: "تبرع",
  aid_payout: "صرف مساعدة",
  reverse: "عكس قيد",
  manual: "يدوي",
  salary: "راتب",
  payroll: "رواتب",
  full_approval: "اعتماد كامل",
  partial_approval: "اعتماد جزئي",
  settings: "إعدادات",
  in_kind: "عيني",
  endowment_rent: "إيجار وقف",
  "system engine": "النظام",
  ncnp: "المركز الوطني",
  gosi: "التأمينات الاجتماعية",
  wps: "حماية الأجور",
  otp: "رمز تحقق",
  smtp: "البريد",
};

function sanitizeAuditDescription(desc?: string | null): string {
  if (!desc) return "—";
  return desc.replace(/\(([A-Za-z0-9_ -]+)\)/g, (match, token: string) => {
    const mapped = AUDIT_TOKEN_MAP[token.trim().toLowerCase()];
    return mapped ? `(${mapped})` : "";
  }).replace(/\s{2,}/g, " ").trim();
}

function getModuleLabel(mod: string, fallback?: string): string {
  return MODULE_LABELS[mod] ?? fallback ?? mod;
}

function getActionMeta(action: string): { label: string; csvLabel: string; tone: Tone } {
  return ACTION_META[action] ?? { label: action, csvLabel: action, tone: "neutral" };
}

function formatTimestamp(value: string): string {
  if (!value) return "—";
  return `${formatRiyadhSqlDateTime(value)} (الرياض)`;
}

export function AuditTrailView() {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [modules, setModules] = useState<ModuleOption[]>([]);
  const [selectedModule, setSelectedModule] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [inspectingLog, setInspectingLog] = useState<ActivityLogItem | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setErrorMsg(null);
    const url =
      selectedModule === "all"
        ? "/tenant/activity-logs"
        : `/tenant/activity-logs?module=${selectedModule}`;

    apiRequest<AuditResponse>(url)
      .then((res) => {
        if (cancelled) return;
        setLogs(res.logs || []);
        setTotalCount(typeof res.total_count === "number" ? res.total_count : (res.logs || []).length);
        if (res.modules && res.modules.length > 0) {
          setModules(res.modules);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          console.error("Failed to fetch audit logs", err);
          setErrorMsg(
            err instanceof Error && err.message
              ? err.message
              : "تعذّر تحميل سجل الرقابة والتدقيق."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedModule, refreshTick]);

  const handleModuleChange = (mod: string) => {
    if (mod === selectedModule) return;
    setLoading(true);
    setSelectedModule(mod);
  };

  const handleRefresh = () => {
    setLoading(true);
    setRefreshTick((prev) => prev + 1);
  };

  const filteredLogs = logs.filter((log) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      log.description.toLowerCase().includes(q) ||
      log.user_name.toLowerCase().includes(q) ||
      getActorName(log.user_name).toLowerCase().includes(q) ||
      log.module.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      getModuleLabel(log.module).toLowerCase().includes(q) ||
      getActionMeta(log.action).label.toLowerCase().includes(q)
    );
  });

  const handleExport = () => {
    const headers = [
      "رقم السجل",
      "الوقت والتاريخ",
      "المستخدم المنفذ",
      "الإدارة / الوحدة",
      "نوع الإجراء",
      "بيان العملية",
      "عنوان الاتصال",
    ];
    const rows = filteredLogs.map((l) => [
      l.id,
      formatTimestamp(l.created_at),
      getActorName(l.user_name),
      getModuleLabel(l.module),
      getActionMeta(l.action).csvLabel,
      sanitizeAuditDescription(l.description),
      l.ip_address || "127.0.0.1",
    ]);
    exportToCsv("سجل_التدقيق_والرقابة_الداخلية_يمنان", headers, rows);
  };

  const tabItems: TabItem<string>[] = [
    { id: "all", label: "كافة العمليات", count: logs.length },
    ...modules
      .filter((m) => m.id !== "all")
      .map((m) => ({
        id: m.id,
        label: getModuleLabel(m.id, m.label),
      })),
  ];

  const hasActiveFilter = Boolean(searchQuery.trim()) || selectedModule !== "all";

  return (
    <div className="space-y-6">
      <PageHeader
        title="سجل النشاط"
        subtitle={
          totalCount !== null && totalCount > logs.length
            ? `يعرض أحدث ${logs.length} من أصل ${totalCount} سجل`
            : "سجل العمليات والتعديلات"
        }
        icon={<ShieldAlert className="w-5 h-5" />}
        actions={
          <>
            <Button variant="primary" onClick={handleExport}>
              <Download className="w-4 h-4" />
              <span>تصدير السجل</span>
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={handleRefresh}
              aria-label="تحديث البيانات"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <Tabs
          items={tabItems}
          value={selectedModule}
          onChange={handleModuleChange}
          className="overflow-x-auto max-w-full"
        />

        <Field label="بحث في السجل" className="w-full lg:w-72 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-ink-muted pointer-events-none" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالمستخدم، الوحدة، أو البيان"
              className="ps-9"
            />
          </div>
        </Field>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Unified Audit Trail DataTable (6 columns <= 7, sticky ID, nowrap timestamps, sort, pagination, skeleton, mobile cards) */}
      <DataTable<ActivityLogItem>
        data={filteredLogs}
        loading={loading}
        getRowId={(log) => log.id}
        isAr
        searchable
        searchPlaceholder="ابحث بالمستخدم أو الوحدة أو البيان..."
        searchFilter={(log, q) =>
          String(log.id).includes(q) ||
          (log.user_name || "").toLowerCase().includes(q) ||
          getModuleLabel(log.module).toLowerCase().includes(q) ||
          (log.description || "").toLowerCase().includes(q) ||
          (log.ip_address || "").includes(q)
        }
        defaultSort={{ key: "id", dir: "desc" }}
        pageSize={15}
        onRowClick={(log) => {
          if (log.details) setInspectingLog(log);
        }}
        emptyState={
          <EmptyState
            icon={ShieldAlert}
            title="لا توجد عمليات مسجلة"
            description="لا توجد حركات مطابقة لمعايير التصفية الحالية."
            action={
              hasActiveFilter ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    handleModuleChange("all");
                  }}
                >
                  إعادة ضبط التصفية
                </Button>
              ) : undefined
            }
          />
        }
        columns={
          [
            {
              key: "id",
              header: "رقم العملية",
              sticky: "start",
              nowrap: true,
              sortable: true,
              sortValue: (log) => log.id,
              mobileRole: "subtitle",
              render: (log) => (
                <span dir="ltr" className="font-mono font-semibold text-ink-soft">
                  #{String(log.id).padStart(5, "0")}
                </span>
              ),
            },
            {
              key: "created_at",
              header: "التوقيت (الرياض)",
              nowrap: true,
              sortable: true,
              sortValue: (log) => log.created_at,
              mobileRole: "field",
              render: (log) => (
                <span dir="ltr" className="font-mono text-ink-muted">
                  {formatTimestamp(log.created_at)}
                </span>
              ),
            },
            {
              key: "user_name",
              header: "المنفّذ",
              nowrap: true,
              sortable: true,
              sortValue: (log) => log.user_name,
              mobileRole: "title",
              render: (log) => (
                <span className="font-semibold text-ink truncate block max-w-[160px]" title={getActorName(log.user_name)}>
                  {getActorName(log.user_name)}
                </span>
              ),
            },
            {
              key: "module",
              header: "الوحدة",
              nowrap: true,
              sortable: true,
              sortValue: (log) => getModuleLabel(log.module),
              mobileRole: "field",
              render: (log) => <Badge tone="neutral">{getModuleLabel(log.module)}</Badge>,
            },
            {
              key: "action",
              header: "الإجراء",
              align: "center",
              nowrap: true,
              sortable: true,
              sortValue: (log) => getActionMeta(log.action).label,
              mobileRole: "badge",
              render: (log) => {
                const actionMeta = getActionMeta(log.action);
                return <Badge tone={actionMeta.tone}>{actionMeta.label}</Badge>;
              },
            },
            {
              key: "description",
              header: "بيان العملية",
              sortable: true,
              sortValue: (log) => log.description,
              mobileRole: "field",
              render: (log) => {
                const cleanDesc = sanitizeAuditDescription(log.description);
                return (
                  <span className="block truncate max-w-[280px] text-ink-soft" title={cleanDesc}>
                    {cleanDesc}
                  </span>
                );
              },
            },
          ] as DataTableColumn<ActivityLogItem>[]
        }
        renderRowActions={(log) => ({
          primary: log.details
            ? {
                id: "inspect",
                label: "التفاصيل",
                icon: <Eye className="w-3.5 h-3.5" />,
                onClick: () => setInspectingLog(log),
              }
            : undefined,
        })}
      />

      <Drawer
        open={Boolean(inspectingLog)}
        onClose={() => setInspectingLog(null)}
        title={
          inspectingLog
            ? `تفاصيل العملية #${String(inspectingLog.id).padStart(5, "0")}`
            : ""
        }
        description={inspectingLog ? getModuleLabel(inspectingLog.module) : undefined}
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setInspectingLog(null)}>
              إغلاق
            </Button>
          </div>
        }
      >
        {inspectingLog && (
          <div className="space-y-5">
            <div className="bg-surface-muted p-4 rounded-control border border-line text-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">الوحدة</span>
                <span className="font-semibold text-ink">
                  {getModuleLabel(inspectingLog.module)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">الإجراء</span>
                <Badge tone={getActionMeta(inspectingLog.action).tone}>
                  {getActionMeta(inspectingLog.action).label}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">المنفّذ</span>
                <span className="font-semibold text-ink">{getActorName(inspectingLog.user_name)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">التوقيت</span>
                <span dir="ltr" className="font-mono text-ink">
                  {formatTimestamp(inspectingLog.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">عنوان الاتصال</span>
                <span dir="ltr" className="font-mono text-ink">
                  {inspectingLog.ip_address || "127.0.0.1"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-ink-soft">بيان العملية</p>
              <p className="text-sm text-ink leading-relaxed">{inspectingLog.description}</p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-ink-soft">البيانات التقنية المصاحبة</p>
              <pre
                className="bg-night text-brand-fg p-4 rounded-control text-xs font-mono overflow-x-auto max-h-64"
                dir="ltr"
              >
                {JSON.stringify(inspectingLog.details, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
