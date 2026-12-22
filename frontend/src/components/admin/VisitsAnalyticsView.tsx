"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { KpiCard } from "../ui/KpiCard";
import { SurfaceCard } from "../ui/SurfaceCard";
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
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface VisitsSummary {
  days: number;
  gtm_id: string;
  google_analytics_id: string | null;
  kpis: {
    total_views: number;
    unique_visitors: number;
    today_views: number;
    today_unique: number;
    mobile_share: number;
  };
  daily_series: { date: string; views: number; visitors: number }[];
  top_pages: { path: string; views: number; visitors: number; share: number }[];
  sources: { source: string; views: number; share: number }[];
  devices: { device: string; views: number; share: number }[];
  browsers: { browser: string; views: number }[];
  recent_visits: {
    id: number;
    path: string;
    page_title: string | null;
    referrer_host: string | null;
    utm_source: string | null;
    device_type: string;
    browser: string | null;
    os: string | null;
    created_at: string;
  }[];
}

export function VisitsAnalyticsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<VisitsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async (period: 7 | 30 | 90) => {
    try {
      setLoading(true);
      const res = await apiRequest(`/admin/analytics/visits?days=${period}`);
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
    fetchAnalytics(days);
  }, [days, fetchAnalytics]);

  const deviceLabel = (d: string) => {
    if (d === "mobile") return isAr ? "جوال" : "Mobile";
    if (d === "tablet") return isAr ? "جهاز لوحي" : "Tablet";
    return isAr ? "حاسوب" : "Desktop";
  };

  const DeviceIcon = ({ type }: { type: string }) => {
    if (type === "mobile") return <Smartphone className="w-3.5 h-3.5 text-emerald-600" />;
    if (type === "tablet") return <Tablet className="w-3.5 h-3.5 text-amber-600" />;
    return <Monitor className="w-3.5 h-3.5 text-[#1A365D]" />;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "مراقبة الزيارات والتحليلات" : "Traffic & Visits Analytics"}
        subtitle={
          isAr
            ? "متابعة حية لزيارات المنصة، الصفحات الأكثر تصفحاً، مصادر الزوار، وحالة الربط مع Google Tag Manager."
            : "Live platform traffic, top pages, referral sources, and Google Tag Manager connectivity."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold font-mono">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{data?.gtm_id || "GTM-NWQ2BK6X"}</span>
            </span>

            <div className="inline-flex items-center p-1 rounded-xl bg-white border border-zinc-200">
              {([7, 30, 90] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setDays(p)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    days === p
                      ? "bg-[#1A365D] text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {isAr ? `${p} يوم` : `${p}d`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchAnalytics(days)}
              className="p-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-600 cursor-pointer"
              title={isAr ? "تحديث" : "Refresh"}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={isAr ? `إجمالي الزيارات (${days} يوم)` : `Total Page Views (${days}d)`}
          value={(data?.kpis.total_views ?? 0).toLocaleString()}
          icon={<Eye className="w-4 h-4" />}
          tone="navy"
        />
        <KpiCard
          label={isAr ? "الزوار الفريدون" : "Unique Visitors"}
          value={(data?.kpis.unique_visitors ?? 0).toLocaleString()}
          icon={<Users className="w-4 h-4" />}
          tone="emerald"
        />
        <KpiCard
          label={isAr ? "زيارات اليوم" : "Views Today"}
          value={(data?.kpis.today_views ?? 0).toLocaleString()}
          subtext={
            isAr
              ? `${data?.kpis.today_unique ?? 0} زائر فريد اليوم`
              : `${data?.kpis.today_unique ?? 0} unique today`
          }
          icon={<Activity className="w-4 h-4" />}
          tone="sky"
        />
        <KpiCard
          label={isAr ? "زيارات الجوال" : "Mobile Traffic"}
          value={`${data?.kpis.mobile_share ?? 0}%`}
          icon={<Smartphone className="w-4 h-4" />}
          tone="amber"
        />
      </div>

      {/* Daily Trend Chart */}
      <SurfaceCard>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">
              {isAr ? "منحنى الزيارات اليومية" : "Daily Traffic Trend"}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {isAr
                ? "مقارنة إجمالي مشاهدات الصفحات بعدد الزوار الفريدين يومياً."
                : "Daily page views compared against unique visitors."}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-[#1A365D]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1A365D]" />
              {isAr ? "المشاهدات" : "Views"}
            </span>
            <span className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
              {isAr ? "الزوار الفريدون" : "Unique"}
            </span>
          </div>
        </div>

        <div className="h-72 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.daily_series || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1A365D" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#1A365D" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="visitorsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "#64748B" }}
                tickFormatter={(v) => String(v).slice(5)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Area type="monotone" dataKey="views" stroke="#1A365D" strokeWidth={2.2} fill="url(#viewsGrad)" />
              <Area type="monotone" dataKey="visitors" stroke="#059669" strokeWidth={2.2} fill="url(#visitorsGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </SurfaceCard>

      {/* Top Pages & Sources / Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard>
          <h3 className="text-sm font-bold text-zinc-900 mb-4">
            {isAr ? "أكثر الصفحات زيارة" : "Top Visited Pages"}
          </h3>
          {!data?.top_pages?.length ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              {isAr ? "لا توجد زيارات مسجلة في هذه الفترة بعد." : "No visits recorded in this period yet."}
            </div>
          ) : (
            <div className="space-y-3">
              {data.top_pages.map((p) => (
                <div key={p.path} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-mono font-semibold text-zinc-800 truncate" dir="ltr">
                      {p.path}
                    </span>
                    <div className="flex items-center gap-3 shrink-0 font-mono">
                      <span className="font-bold text-[#1A365D]">{p.views}</span>
                      <span className="text-[11px] text-zinc-400 w-10 text-end">{p.share}%</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1A365D]"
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
            <h3 className="text-sm font-bold text-zinc-900 mb-4">
              {isAr ? "مصادر الزيارات (Referrers & UTM)" : "Traffic Sources"}
            </h3>
            {!data?.sources?.length ? (
              <div className="py-6 text-center text-xs text-zinc-400">
                {isAr ? "بانتظار تسجيل المصادر." : "Waiting for traffic sources."}
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.sources.map((s) => (
                  <div key={s.source} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-zinc-50/70 border border-zinc-100">
                    <div className="flex items-center gap-2 min-w-0">
                      <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="font-semibold text-zinc-800 truncate">{s.source}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono shrink-0">
                      <span className="font-bold text-zinc-900">{s.views}</span>
                      <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
                        {s.share}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-4">
              {isAr ? "الأجهزة والمتصفحات" : "Devices & Browsers"}
            </h3>
            <div className="grid grid-cols-3 gap-3 mb-4">
              {(data?.devices || []).map((d) => (
                <div key={d.device} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/70 text-center space-y-1">
                  <div className="flex justify-center">
                    <DeviceIcon type={d.device} />
                  </div>
                  <div className="text-[11px] font-semibold text-zinc-600">{deviceLabel(d.device)}</div>
                  <div className="text-sm font-black font-mono text-zinc-900">{d.share}%</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(data?.browsers || []).map((b) => (
                <span
                  key={b.browser}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-[11px] font-semibold text-zinc-700"
                >
                  <span>{b.browser}</span>
                  <span className="font-mono text-zinc-400">{b.views}</span>
                </span>
              ))}
            </div>
          </SurfaceCard>
        </div>
      </div>

      {/* Recent Live Visits Table */}
      <SurfaceCard>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-zinc-900">
            {isAr ? "أحدث الزيارات المسجّلة" : "Recent Live Visits"}
          </h3>
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
            <Clock className="w-3.5 h-3.5" />
            {isAr ? "آخر 25 زيارة" : "Last 25 visits"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500 font-semibold">
                <th className="py-2.5 px-3 text-start">{isAr ? "المسار" : "Path"}</th>
                <th className="py-2.5 px-3 text-start">{isAr ? "المصدر" : "Source"}</th>
                <th className="py-2.5 px-3 text-start">{isAr ? "الجهاز" : "Device"}</th>
                <th className="py-2.5 px-3 text-start">{isAr ? "المتصفح / النظام" : "Browser / OS"}</th>
                <th className="py-2.5 px-3 text-end">{isAr ? "الوقت" : "Timestamp"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {(data?.recent_visits || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-zinc-400">
                    {isAr ? "لم تُسجّل زيارات بعد." : "No visits recorded yet."}
                  </td>
                </tr>
              ) : (
                data!.recent_visits.map((v) => (
                  <tr key={v.id} className="hover:bg-zinc-50/70">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#1A365D]" dir="ltr">
                      {v.path}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600">
                      {v.utm_source || v.referrer_host || (isAr ? "مباشر" : "Direct")}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1.5 text-zinc-700 font-medium">
                        <DeviceIcon type={v.device_type} />
                        {deviceLabel(v.device_type)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600 font-mono">
                      {[v.browser, v.os].filter(Boolean).join(" / ") || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-end font-mono text-zinc-500" dir="ltr">
                      {new Date(v.created_at).toLocaleString(isAr ? "ar-SA" : "en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SurfaceCard>
    </div>
  );
}
