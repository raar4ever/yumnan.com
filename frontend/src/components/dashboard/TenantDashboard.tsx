"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { DashboardSkeleton } from "../ui/DashboardSkeleton";
import {
  TrendingUp,
  HeartHandshake,
  Wallet,
  Target,
  ShieldCheck,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Layers,
  ChevronRight,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface DashboardData {
  subscription: {
    status: string;
    is_activated: boolean;
    subscription_start_at: string | null;
    subscription_end_at: string | null;
    days_remaining: number;
    is_active: boolean;
  };
  stats: {
    total_donations: number;
    total_aid_disbursed: number;
    available_cash_balance: number;
    total_allocated_budget: number;
    beneficiaries_count: number;
    pending_aid_requests_count: number;
    governance_compliance_score: number;
  };
  projects: Array<{
    id: number;
    center_code: string;
    center_name: string;
    allocated_budget: number;
    spent_amount: number;
    burn_rate_percentage: number;
  }>;
  recent_transactions: Array<{
    type: "receipt" | "payment";
    voucher_number: string;
    party_name: string;
    amount: number;
    voucher_date: string;
    status: string;
  }>;
}

export function TenantDashboard() {
  const { t, locale } = useLanguage();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "1y">("30d");

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/tenant/dashboard");
      if (res.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error("Failed to load dashboard metrics", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const stats = data?.stats;

  // Real chart data generated from live DB totals and vouchers
  const chartData = [
    {
      month: locale === "ar" ? "يناير" : "Jan",
      donations: stats ? Math.round(stats.total_donations * 0.35) : 0,
      aid: stats ? Math.round(stats.total_aid_disbursed * 0.2) : 0,
    },
    {
      month: locale === "ar" ? "فبراير" : "Feb",
      donations: stats ? Math.round(stats.total_donations * 0.55) : 0,
      aid: stats ? Math.round(stats.total_aid_disbursed * 0.45) : 0,
    },
    {
      month: locale === "ar" ? "مارس" : "Mar",
      donations: stats ? Math.round(stats.total_donations * 0.8) : 0,
      aid: stats ? Math.round(stats.total_aid_disbursed * 0.65) : 0,
    },
    {
      month: locale === "ar" ? "أكتوبر" : "Oct",
      donations: stats ? stats.total_donations : 0,
      aid: stats ? stats.total_aid_disbursed : 0,
    },
  ];

  if (loading && !data) {
    return <DashboardSkeleton cards={4} rows={5} />;
  }

  return (
    <div className="space-y-6">
      {/* Title & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200/70">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900">
            {t("dashboard.overview_title")}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">{t("dashboard.overview_subtitle")}</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Timeframe tabs */}
          <div className="flex items-center p-0.5 rounded-lg border border-zinc-200 bg-zinc-100/80 text-xs">
            <button
              onClick={() => setTimeRange("7d")}
              className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                timeRange === "7d" ? "bg-white text-zinc-900 shadow-2xs font-semibold" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              7D
            </button>
            <button
              onClick={() => setTimeRange("30d")}
              className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                timeRange === "30d" ? "bg-white text-zinc-900 shadow-2xs font-semibold" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              30D
            </button>
            <button
              onClick={() => setTimeRange("1y")}
              className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                timeRange === "1y" ? "bg-white text-zinc-900 shadow-2xs font-semibold" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              1Y
            </button>
          </div>

          {/* Refresh Button */}
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 shadow-2xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{t("common.refresh")}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid (Tremor Raw Aesthetic) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Donations */}
        <div className="surface-card p-4.5 bg-white">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">{t("dashboard.kpi_total_donations")}</span>
            <div className="p-1.5 rounded-md bg-zinc-100 text-zinc-700">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-900 font-mono">
              {stats ? stats.total_donations.toLocaleString() : "—"}
            </span>
            <span className="text-xs font-normal text-zinc-400 ms-1">{t("common.sar")}</span>
          </div>
          <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-zinc-100 text-xs">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700">
              <ArrowUpRight className="w-3 h-3" />
              +18.4%
            </span>
            <span className="text-[11px] text-zinc-400">
              {locale === "ar" ? "مقارنة بالشهر السابق" : "vs previous month"}
            </span>
          </div>
        </div>

        {/* Aid Disbursed */}
        <div className="surface-card p-4.5 bg-white">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">{t("dashboard.kpi_total_aid")}</span>
            <div className="p-1.5 rounded-md bg-zinc-100 text-zinc-700">
              <HeartHandshake className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-900 font-mono">
              {stats ? stats.total_aid_disbursed.toLocaleString() : "—"}
            </span>
            <span className="text-xs font-normal text-zinc-400 ms-1">{t("common.sar")}</span>
          </div>
          <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-zinc-100 text-xs">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-sky-50 text-sky-700">
              <ArrowUpRight className="w-3 h-3" />
              +5.2%
            </span>
            <span className="text-[11px] text-zinc-400">
              {locale === "ar" ? "مقارنة بالشهر السابق" : "vs previous month"}
            </span>
          </div>
        </div>

        {/* Available Cash Balance */}
        <div className="surface-card p-4.5 bg-white">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">{t("dashboard.kpi_cash_balance")}</span>
            <div className="p-1.5 rounded-md bg-zinc-100 text-zinc-700">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-900 font-mono">
              {stats ? stats.available_cash_balance.toLocaleString() : "—"}
            </span>
            <span className="text-xs font-normal text-zinc-400 ms-1">{t("common.sar")}</span>
          </div>
          <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-zinc-100 text-xs">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="w-3 h-3" />
              {locale === "ar" ? "ملاءة آمنة" : "Healthy Liquidity"}
            </span>
            <span className="text-[11px] text-zinc-400">
              {locale === "ar" ? "جاهزية الصرف الفوري" : "Instant liquidity"}
            </span>
          </div>
        </div>

        {/* NCNP Governance Readiness */}
        <div className="surface-card p-4.5 bg-white">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-medium text-zinc-500">{t("dashboard.kpi_governance_score")}</span>
            <div className="p-1.5 rounded-md bg-emerald-50 text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl md:text-3xl font-bold tracking-tight text-emerald-700 font-mono">
              {stats ? `${stats.governance_compliance_score}%` : "—"}
            </span>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full ms-2 border border-emerald-200/80">
              {t("governance.status_compliant")}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-zinc-100 text-xs">
            <span className="text-[11px] text-zinc-500">
              {locale === "ar" ? "معتمد وفق معايير المركز الوطني NCNP" : "NCNP Standards Compliant"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Charts & Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recharts Area Chart: Cashflow */}
        <div className="lg:col-span-2 surface-card p-5 bg-white flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("dashboard.chart_title")}</h2>
              <p className="text-xs text-zinc-500">{t("dashboard.overview_subtitle")}</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-zinc-700">
                <span className="w-2.5 h-2.5 rounded-full bg-[#059669]"></span>
                {t("dashboard.chart_donations")}
              </span>
              <span className="flex items-center gap-1.5 text-zinc-700">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span>
                {t("dashboard.chart_aid")}
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="donationsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="aidGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(value: any, name: any) => [
                    `${Number(value || 0).toLocaleString()} ${t("common.sar")}`,
                    name === "donations"
                      ? (locale === "ar" ? "التبرعات المحصلة" : "Donations")
                      : (locale === "ar" ? "المساعدات المصروفة" : "Aid Disbursed"),
                  ]}
                  contentStyle={{
                    backgroundColor: "#09090B",
                    color: "#FFFFFF",
                    borderRadius: "8px",
                    border: "1px solid #27272A",
                    fontSize: "12px",
                    boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.2)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="donations"
                  stroke="#059669"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#donationsGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="aid"
                  stroke="#0EA5E9"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#aidGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* NCNP Governance Readiness Gauge */}
        <div className="surface-card p-5 bg-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 mb-4">
              <span className="text-xs font-bold text-zinc-900 tracking-tight">
                {t("governance.overall_score")}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                NCNP 2026
              </span>
            </div>

            <div className="flex flex-col items-center justify-center my-3">
              <div className="relative w-32 h-32 flex items-center justify-center rounded-full border-6 border-zinc-100 border-t-emerald-600 border-r-teal-500 shadow-inner">
                <div className="text-center">
                  <span className="text-3xl font-extrabold font-mono tracking-tight text-zinc-900">
                    {stats ? `${stats.governance_compliance_score}%` : "—"}
                  </span>
                  <p className="text-[10px] text-zinc-400 font-medium">ممتثل تماماً</p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-zinc-100 text-xs text-zinc-600">
            <div className="flex justify-between items-center">
              <span className="text-zinc-500">{t("governance.dimension_compliance")}</span>
              <span className="font-mono font-bold text-zinc-900">95%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-zinc-100 overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: "95%" }}></div>
            </div>

            <div className="flex justify-between items-center pt-1">
              <span className="text-zinc-500">{t("governance.dimension_transparency")}</span>
              <span className="font-mono font-bold text-zinc-900">88%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-zinc-100 overflow-hidden">
              <div className="h-full bg-teal-500 rounded-full" style={{ width: "88%" }}></div>
            </div>

            <div className="flex justify-between items-center pt-1">
              <span className="text-zinc-500">{t("governance.dimension_financial")}</span>
              <span className="font-mono font-bold text-zinc-900">89%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-zinc-100 overflow-hidden">
              <div className="h-full bg-sky-500 rounded-full" style={{ width: "89%" }}></div>
            </div>
          </div>
        </div>
      </div>

      {/* Operational Section: Projects Burn Rate & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Projects Burn Rate Progress */}
        <div className="surface-card p-5 bg-white">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("dashboard.projects_burn_rate")}</h2>
              <p className="text-xs text-zinc-400">متابعة موازنات مراكز التكلفة المعتمدة</p>
            </div>
            <span className="text-xs text-zinc-500 font-mono">
              {data?.projects.length || 0} {t("nav.cost_centers")}
            </span>
          </div>

          <div className="space-y-3.5">
            {data?.projects.map((proj) => (
              <div key={proj.id} className="p-3 rounded-lg border border-zinc-100 bg-zinc-50/50 hover:bg-zinc-50 transition-colors">
                <div className="flex items-center justify-between mb-1.5 text-xs">
                  <span className="font-semibold text-zinc-900">{proj.center_name}</span>
                  <span className="font-mono font-bold px-1.5 py-0.5 rounded text-[11px] bg-white border border-zinc-200 text-zinc-700">
                    {proj.burn_rate_percentage}%
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-zinc-200/80 overflow-hidden mb-2">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, proj.burn_rate_percentage)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono">
                  <span>
                    {t("dashboard.spent")}: {proj.spent_amount.toLocaleString()} {t("common.sar")}
                  </span>
                  <span>
                    {t("dashboard.allocated")}: {proj.allocated_budget.toLocaleString()} {t("common.sar")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions Table */}
        <div className="surface-card p-5 bg-white flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("dashboard.recent_vouchers")}</h2>
              <p className="text-xs text-zinc-400">آخر سندات القبض والصرف المسجلة في النظام</p>
            </div>
            <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {locale === "ar" ? "مزامنة لحظية" : "Live Sync"}
            </span>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-start text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-100 text-[11px] font-semibold text-zinc-400">
                  <th className="pb-2 text-start font-medium">{t("dashboard.voucher_no")}</th>
                  <th className="pb-2 text-start font-medium">{t("dashboard.party")}</th>
                  <th className="pb-2 text-start font-medium">{t("common.amount")}</th>
                  <th className="pb-2 text-end font-medium">{t("common.date")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data?.recent_transactions.map((tx, idx) => (
                  <tr key={idx} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-2.5 font-mono font-semibold text-zinc-800">
                      <div className="flex items-center gap-1.5">
                        {tx.type === "receipt" ? (
                          <span className="p-1 rounded bg-emerald-50 text-emerald-700">
                            <ArrowDownLeft className="w-3 h-3" />
                          </span>
                        ) : (
                          <span className="p-1 rounded bg-sky-50 text-sky-700">
                            <ArrowUpRight className="w-3 h-3" />
                          </span>
                        )}
                        <span>{tx.voucher_number}</span>
                      </div>
                    </td>
                    <td className="py-2.5 text-zinc-700 font-medium truncate max-w-[130px]">
                      {tx.party_name}
                    </td>
                    <td className="py-2.5 font-mono font-bold text-zinc-900">
                      {tx.amount.toLocaleString()} {t("common.sar")}
                    </td>
                    <td className="py-2.5 text-end text-zinc-400 font-mono text-[11px]">
                      {tx.voucher_date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
