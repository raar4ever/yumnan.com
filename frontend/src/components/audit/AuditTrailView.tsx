"use client";

import React, { useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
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
  modules: ModuleOption[];
}

const MODULE_LABELS: Record<string, string> = {
  all: "كافة العمليات",
  financial: "الإدارة المالية",
  beneficiaries: "المستفيدون والمساعدات",
  governance: "الحوكمة والمجالس",
  volunteers: "التطوع والشراكات",
  correspondence: "المراسلات والاتصالات",
  fleet: "الحركة والأسطول",
  hr: "الموارد البشرية",
  inventory: "المخازن والمستودعات",
  auth: "الأمان والوصول",
};

const ACTION_META: Record<string, { label: string; csvLabel: string; tone: Tone }> = {
  approve: { label: "اعتماد", csvLabel: "اعتماد وموافقة", tone: "success" },
  create: { label: "إنشاء", csvLabel: "إنشاء وإصدار", tone: "info" },
  update: { label: "تعديل", csvLabel: "تحديث وتعديل", tone: "warning" },
  delete: { label: "حذف", csvLabel: "حذف", tone: "danger" },
  export: { label: "تصدير", csvLabel: "تصدير بيانات", tone: "brand" },
  login: { label: "دخول", csvLabel: "تسجيل دخول", tone: "neutral" },
};

function getModuleLabel(mod: string, fallback?: string): string {
  return MODULE_LABELS[mod] ?? fallback ?? mod;
}

function getActionMeta(action: string): { label: string; csvLabel: string; tone: Tone } {
  return ACTION_META[action] ?? { label: action, csvLabel: action, tone: "neutral" };
}

function formatTimestamp(value: string): string {
  try {
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) {
      const formatted = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Riyadh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(dt);
      return `${formatted} (الرياض)`;
    }
  } catch {
    // fallback
  }
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value.replace("T", " ").slice(0, 19);
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    calendar: "gregory",
  }).format(d);
}

export function AuditTrailView() {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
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
      "عنوان IP",
    ];
    const rows = filteredLogs.map((l) => [
      l.id,
      formatTimestamp(l.created_at),
      l.user_name,
      getModuleLabel(l.module),
      getActionMeta(l.action).csvLabel,
      l.description,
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
        title="سجل الرقابة والتدقيق"
        subtitle="تتبع رقمي موثق وغير قابل للتعديل لكافة العمليات المالية والإدارية."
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
              aria-label="تحديث"
              title="تحديث"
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

      {loading && filteredLogs.length === 0 ? (
        <SurfaceCard className="py-14 text-center text-sm text-ink-muted">
          جاري تحميل سجلات الرقابة...
        </SurfaceCard>
      ) : filteredLogs.length === 0 ? (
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
      ) : (
        <SurfaceCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-ink-muted font-semibold text-xs">
                  <th className="py-3 px-4 text-start">رقم العملية</th>
                  <th className="py-3 px-4 text-start">التوقيت</th>
                  <th className="py-3 px-4 text-start">المنفّذ</th>
                  <th className="py-3 px-4 text-start">الوحدة</th>
                  <th className="py-3 px-4 text-start">الإجراء</th>
                  <th className="py-3 px-4 text-start">بيان العملية</th>
                  <th className="py-3 px-4 text-start">عنوان IP</th>
                  <th className="py-3 px-4 text-center">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredLogs.map((log) => {
                  const actionMeta = getActionMeta(log.action);
                  return (
                    <tr key={log.id} className="hover:bg-surface-muted/60 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">
                        <span dir="ltr">#{String(log.id).padStart(5, "0")}</span>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-ink-soft tabular-nums">
                        <div className="inline-flex items-center gap-1.5" dir="ltr">
                          <Clock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                          <span>{formatTimestamp(log.created_at)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-ink text-xs">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                          <span>{log.user_name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone="neutral">{getModuleLabel(log.module)}</Badge>
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={actionMeta.tone}>{actionMeta.label}</Badge>
                      </td>
                      <td className="py-3 px-4 text-ink-soft text-xs font-medium max-w-md">
                        {log.description}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted">
                        <div className="inline-flex items-center gap-1.5" dir="ltr">
                          <Globe className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                          <span>{log.ip_address || "127.0.0.1"}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {log.details ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setInspectingLog(log)}
                            aria-label="عرض التفاصيل"
                            title="عرض التفاصيل"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        ) : (
                          <span className="text-ink-muted text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}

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
                <span className="font-semibold text-ink">{inspectingLog.user_name}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">التوقيت</span>
                <span dir="ltr" className="font-mono text-ink">
                  {formatTimestamp(inspectingLog.created_at)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">عنوان IP</span>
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
