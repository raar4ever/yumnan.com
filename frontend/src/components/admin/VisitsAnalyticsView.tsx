"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { formatArabicDate } from "../../lib/formatDate";
import { formatRiyadhDateTime } from "../../lib/formatDate";
import { PageHeader } from "../ui/PageHeader";
import { KpiCard } from "../ui/KpiCard";
import { SurfaceCard } from "../ui/SurfaceCard";
import { DashboardSkeleton } from "../ui/DashboardSkeleton";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { EmptyState } from "../ui/EmptyState";
import {
  Eye,
  Users,
  Activity,
  Smartphone,
  Monitor,
  Tablet,
  Globe,
  RefreshCw,
  CheckCircle2,
  Clock,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

type PeriodDays = 7 | 30 | 90;
type PeriodKey = "7" | "30" | "90";

interface VisitsKpis {
  total_views: number;
  public_views?: number;
  internal_views?: number;
  unique_visitors: number;
  today_views: number;
  today_unique: number;
  mobile_share: number;
}

interface DailySeriesPoint {
  date: string;
  views: number;
  visitors: number;
}

interface TopPageItem {
  path: string;
  views: number;
  visitors: number;
  share: number;
}

interface TrafficSourceItem {
  source: string;
  views: number;
  share: number;
}

interface DeviceShareItem {
  device: string;
  views: number;
  share: number;
}

interface BrowserCountItem {
  browser: string;
  views: number;
}

interface RecentVisitItem {
  id: number;
  path: string;
  page_title: string | null;
  referrer_host: string | null;
  utm_source: string | null;
  device_type: string;
  browser: string | null;
  os: string | null;
  created_at: string;
}

interface VisitsSummary {
  days: number;
  gtm_id: string;
  google_analytics_id: string | null;
  kpis: VisitsKpis;
  daily_series: DailySeriesPoint[];
  top_pages: TopPageItem[];
  sources: TrafficSourceItem[];
  devices: DeviceShareItem[];
  browsers: BrowserCountItem[];
  recent_visits: RecentVisitItem[];
}

interface VisitsApiResponse {
  success?: boolean;
  data?: VisitsSummary;
}

function DeviceIcon({ type }: { type: string }) {
  if (type === "mobile") return <Smartphone className="w-3.5 h-3.5 text-success" />;
  if (type === "tablet") return <Tablet className="w-3.5 h-3.5 text-warning" />;
  return <Monitor className="w-3.5 h-3.5 text-brand" />;
}

export function VisitsAnalyticsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);

  const [days, setDays] = useState<PeriodDays>(30);
  const [data, setData] = useState<VisitsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async (period: PeriodDays) => {
    try {
      const res = (await apiRequest(`/admin/analytics/visits?days=${period}`)) as VisitsApiResponse | null;
      if (res?.success && res?.data) {
        setData(res.data);
      }
    } catch (e) {
      console.error("Failed to fetch visits analytics", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest(`/admin/analytics/visits?days=${days}`)
      .then((res) => {
        const typed = res as VisitsApiResponse | null;
        if (active && typed?.success && typed?.data) {
          setData(typed.data);
        }
      })
      .catch((e) => {
        console.error("Failed to fetch visits analytics", e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  const handlePeriodChange = (val: PeriodKey) => {
    const next = Number(val) as PeriodDays;
    if (next !== days) {
      setLoading(true);
      setDays(next);
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    void loadAnalytics(days);
  };

  const deviceLabel = (d: string) => {
    if (d === "mobile") return tr("جوال", "Mobile");
    if (d === "tablet") return tr("جهاز لوحي", "Tablet");
    if (d === "desktop") return tr("حاسوب", "Desktop");
    if (d === "unknown") return tr("غير محدد", "Unknown");
    return tr("حاسوب", "Desktop");
  };

  const sourceLabel = (s: string) => {
    const raw = (s || "").trim();
    const low = raw.toLowerCase();
    if (!low || low === "direct" || low.includes("زيارة مباشرة")) return tr("زيارة مباشرة", "Direct");
    if (low === "other" || low === "unknown") return tr("أخرى", "Other");
    if (low.includes("googlequicksearchbox") || low.includes("google.")) return tr("بحث جوجل", "Google Search");
    if (low.includes("whatsapp")) return tr("واتساب", "WhatsApp");
    if (low === "t.co" || low.includes("twitter") || low === "x.com") return tr("منصة X", "X");
    if (low.includes("instagram")) return tr("إنستغرام", "Instagram");
    if (low.includes("facebook") || low.includes("fb.com")) return tr("فيسبوك", "Facebook");
    return raw;
  };

  const browserLabel = (b?: string | null) => {
    const low = (b || "").trim().toLowerCase();
    if (!low || low === "other" || low === "unknown") return tr("أخرى", "Other");
    return b as string;
  };

  const pageLabel = (path: string) => {
    const clean = (path || "/").split("?")[0];
    if (!isAr) return clean;
    if (clean === "/" || clean === "") return "الصفحة الرئيسية";
    if (clean === "/login") return "تسجيل الدخول (زيارة داخلية)";
    if (clean === "/dashboard") return "لوحة التحكم (زيارة داخلية)";
    if (clean === "/admin" || clean.startsWith("/admin/")) return "إدارة المنصة (زيارة داخلية)";
    if (clean === "/privacy") return "سياسة الخصوصية";
    if (clean === "/terms") return "الشروط والأحكام";
    if (clean.startsWith("/portal/beneficiary") || /^\/ngo\/[^/]+\/beneficiary/.test(clean)) return "بوابة المستفيدين";
    if (clean === "/ngo/yumnan-demo") return "بوابة الشفافية التجريبية";
    if (/^\/ngo\/[^/]+/.test(clean)) return "بوابة الشفافية";
    return "صفحة أخرى";
  };

  const hasDevicesOrBrowsers = (data?.devices?.length ?? 0) > 0 || (data?.browsers?.length ?? 0) > 0;
  const recentVisits = data?.recent_visits ?? [];

  if (loading && !data) {
    return <DashboardSkeleton cards={4} rows={5} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("الزيارات", "Visits")}
        subtitle={tr("متابعة الزيارات والصفحات ومصادر الزوار", "Traffic, top pages, and referral sources")}
        actions={
          <Button
            variant="secondary"
            size="icon"
            onClick={handleRefresh}
            aria-label={tr("تحديث البيانات", "Refresh data")}
            title={tr("تحديث البيانات", "Refresh data")}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        }
      />

      <Tabs
        value={String(days) as PeriodKey}
        onChange={handlePeriodChange}
        items={[
          { id: "7", label: tr("7 أيام", "7d") },
          { id: "30", label: tr("30 يوماً", "30d") },
          { id: "90", label: tr("90 يوماً", "90d") },
        ]}
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={tr(`إجمالي الزيارات (${days} يوم)`, `Total Views (${days}d)`)}
          value={(data?.kpis.total_views ?? 0).toLocaleString()}
          subtext={
            data?.kpis.internal_views !== undefined
              ? tr(
                  `${data.kpis.public_views ?? 0} عامة · ${data.kpis.internal_views} داخلية`,
                  `${data.kpis.public_views ?? 0} public · ${data.kpis.internal_views} internal`
                )
              : undefined
          }
          icon={<Eye className="w-4 h-4" />}
          tone="navy"
        />
        <KpiCard
          label={tr("الزوار الفريدون", "Unique Visitors")}
          value={(data?.kpis.unique_visitors ?? 0).toLocaleString()}
          icon={<Users className="w-4 h-4" />}
          tone="emerald"
        />
        <KpiCard
          label={tr("زيارات اليوم", "Views Today")}
          value={(data?.kpis.today_views ?? 0).toLocaleString()}
          subtext={tr(
            `${data?.kpis.today_unique ?? 0} زائر فريد اليوم`,
            `${data?.kpis.today_unique ?? 0} unique today`
          )}
          icon={<Activity className="w-4 h-4" />}
          tone="sky"
        />
        <KpiCard
          label={tr("زيارات الجوال", "Mobile Traffic")}
          value={`${data?.kpis.mobile_share ?? 0}%`}
          icon={<Smartphone className="w-4 h-4" />}
          tone="amber"
        />
      </div>

      {/* Daily Trend Chart */}
      <SurfaceCard>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-ink">
              {tr("منحنى الزيارات اليومية", "Daily Traffic Trend")}
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              {tr("مشاهدات الصفحات مقابل الزوار الفريدين يومياً.", "Daily page views versus unique visitors.")}
            </p>
          </div>
          <div className="flex items-center gap-4 text-2xs font-semibold">
            <span className="flex items-center gap-1.5 text-brand">
              <span className="w-2.5 h-2.5 rounded-full bg-brand" />
              {tr("المشاهدات", "Views")}
            </span>
            <span className="flex items-center gap-1.5 text-accent">
              <span className="w-2.5 h-2.5 rounded-full bg-accent" />
              {tr("الزوار الفريدون", "Unique")}
            </span>
          </div>
        </div>

        {(data?.kpis.total_views ?? 0) === 0 ? (
          <EmptyState
            icon={Eye}
            title={tr("لا توجد زيارات مسجلة خلال هذه الفترة", "No visits recorded in this period")}
          />
        ) : (
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.daily_series || []} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
                  tickFormatter={(v: string | number) => (isAr ? formatArabicDate(String(v)) : String(v).slice(5))}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  labelFormatter={(label) => (isAr ? formatArabicDate(String(label ?? "")) : String(label ?? ""))}
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    border: "1px solid var(--color-line)",
                    borderRadius: "var(--radius-control)",
                    fontSize: "12px",
                    color: "var(--color-ink)",
                  }}
                />
                <Bar
                  dataKey="views"
                  name={tr("المشاهدات", "Views")}
                  fill="var(--color-brand)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="visitors"
                  name={tr("الزوار الفريدون", "Unique Visitors")}
                  fill="var(--color-accent)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>

      {/* Top Pages & Sources / Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard>
          <h3 className="text-sm font-bold text-ink mb-4">
            {tr("أكثر الصفحات زيارة", "Top Visited Pages")}
          </h3>
          {!data?.top_pages?.length ? (
            <EmptyState
              icon={Eye}
              title={tr("لا توجد زيارات في هذه الفترة", "No visits in this period")}
              description={tr("ستظهر الصفحات الأكثر زيارة هنا تلقائياً.", "Most visited pages will appear here.")}
            />
          ) : (
            <div className="space-y-3">
              {data.top_pages.map((p) => (
                <div key={p.path} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-ink truncate" title={p.path}>
                      {pageLabel(p.path)}
                    </span>
                    <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                      <span className="font-bold text-brand">{p.views}</span>
                      <span className="text-2xs text-ink-muted w-10 text-end">{p.share}%</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${Math.max(4, p.share)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <div className="space-y-6">
          <SurfaceCard>
            <h3 className="text-sm font-bold text-ink mb-4">
              {tr("مصادر الزيارات", "Traffic Sources")}
            </h3>
            {!data?.sources?.length ? (
              <EmptyState
                icon={Globe}
                title={tr("لا توجد مصادر مسجّلة", "No traffic sources yet")}
                description={tr("ستظهر مصادر الزوار عند تسجيلها.", "Referral and UTM sources will appear here.")}
              />
            ) : (
              <div className="space-y-2.5">
                {data.sources.map((s) => (
                  <div
                    key={s.source}
                    className="flex items-center justify-between text-xs p-2.5 rounded-control bg-surface-muted border border-line"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Globe className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                      <span className="font-semibold text-ink truncate">{sourceLabel(s.source)}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono shrink-0 tabular-nums">
                      <span className="font-bold text-ink">{s.views}</span>
                      <Badge tone="success" className="font-mono tabular-nums">
                        {s.share}%
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard>
            <h3 className="text-sm font-bold text-ink mb-4">
              {tr("الأجهزة والمتصفحات", "Devices & Browsers")}
            </h3>
            {!hasDevicesOrBrowsers ? (
              <EmptyState
                icon={Monitor}
                title={tr("لا توجد بيانات أجهزة", "No device data yet")}
              />
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {(data?.devices || []).map((d) => (
                    <div
                      key={d.device}
                      className="p-3 rounded-control bg-surface-muted border border-line text-center space-y-1"
                    >
                      <div className="flex justify-center">
                        <DeviceIcon type={d.device} />
                      </div>
                      <div className="text-2xs font-semibold text-ink-soft">{deviceLabel(d.device)}</div>
                      <div className="text-sm font-semibold font-mono text-ink tabular-nums">{d.share}%</div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(data?.browsers || []).map((b) => (
                    <Badge key={b.browser} tone="neutral">
                      <span>{browserLabel(b.browser)}</span>
                      <span className="font-mono text-ink-muted tabular-nums">{b.views}</span>
                    </Badge>
                  ))}
                </div>
              </>
            )}
          </SurfaceCard>
        </div>
      </div>

      {/* Recent Live Visits Table */}
      <SurfaceCard className="p-0 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line">
          <h3 className="text-sm font-bold text-ink">
            {tr("أحدث الزيارات", "Recent Visits")}
          </h3>
          <Badge tone="neutral">
            <Clock className="w-3.5 h-3.5" />
            <span>{tr("آخر 25 زيارة", "Last 25 visits")}</span>
          </Badge>
        </div>

        {recentVisits.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Clock}
              title={tr("لا توجد زيارات مسجّلة", "No visits recorded yet")}
              description={tr("ستظهر أحدث الزيارات الحية هنا تلقائياً.", "Recent live visits will appear here.")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead>
                <tr className="bg-surface-muted text-ink-muted text-xs font-semibold">
                  <th className="py-3 px-4 text-start">{tr("المسار", "Path")}</th>
                  <th className="py-3 px-4 text-start">{tr("المصدر", "Source")}</th>
                  <th className="py-3 px-4 text-start">{tr("الجهاز", "Device")}</th>
                  <th className="py-3 px-4 text-start">{tr("المتصفح / النظام", "Browser / OS")}</th>
                  <th className="py-3 px-4 text-end">{tr("الوقت", "Timestamp")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentVisits.map((v) => (
                  <tr key={v.id} className="hover:bg-surface-muted/60">
                    <td className="py-3 px-4 text-xs font-semibold text-brand" title={v.path}>
                      {pageLabel(v.path)}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-soft">
                      {sourceLabel(v.utm_source || v.referrer_host || "direct")}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-ink-soft font-medium">
                        <DeviceIcon type={v.device_type} />
                        {deviceLabel(v.device_type)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-muted">
                      {[browserLabel(v.browser), browserLabel(v.os)].filter(Boolean).join(" / ") || "—"}
                    </td>
                    <td className="py-3 px-4 text-end text-xs font-mono text-ink-muted tabular-nums" dir="ltr">
                      {formatRiyadhDateTime(v.created_at, isAr ? "ar-SA" : "en-US")}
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
