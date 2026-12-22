"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { KpiCard } from "../ui/KpiCard";
import { SurfaceCard } from "../ui/SurfaceCard";
import {
  TrendingUp,
  Building2,
  UserPlus,
  Eye,
  AlertTriangle,
  RefreshCw,
  ArrowUpLeft,
  ArrowUpRight,
  LifeBuoy,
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

interface ExecutiveData {
  kpis: {
    mrr_sar: number;
    arr_sar: number;
    paid_invoices_total: number;
    total_tenants: number;
    active_tenants: number;
    suspended_tenants: number;
    total_leads: number;
    new_leads: number;
    conversion_rate: number;
    open_tickets: number;
    views_30d: number;
  };
  growth_series: { month: string; tenants: number; leads: number; revenue: number }[];
  expiring_soon: {
    id: number;
    ngo_name: string;
    license_number: string;
    days_remaining: number;
    subscription_end_at: string;
  }[];
  recent_leads: {
    id: number;
    organization_name: string;
    contact_name: string;
    org_type: string;
    status: string;
    created_at: string;
  }[];
}

export function ExecutiveOverviewView({
  onNavigateTab,
}: {
  onNavigateTab: (tab: string) => void;
}) {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const DiagArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  const [data, setData] = useState<ExecutiveData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/executive-overview");
      if (res?.success && res?.data) {
        setData(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "لوحة القيادة التنفيذية للمنصة" : "SaaS Executive Overview"}
        subtitle={
          isAr
            ? "ملخص الإيرادات المتكررة (MRR / ARR)، نمو الجمعيات والأوقاف، وطلبات التفعيل الحية."
            : "Recurring revenue (MRR / ARR), organization growth, and live onboarding pipeline."
        }
        actions={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isAr ? "تحديث" : "Refresh"}</span>
          </button>
        }
      />

      {/* Primary SaaS KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={isAr ? "الإيراد الشهري المتكرر (MRR)" : "Monthly Recurring Revenue"}
          value={(data?.kpis.mrr_sar ?? 0).toLocaleString()}
          unit={isAr ? "ر.س" : "SAR"}
          subtext={
            isAr
              ? `الإيراد السنوي ARR: ${(data?.kpis.arr_sar ?? 0).toLocaleString()} ر.س`
              : `ARR: ${(data?.kpis.arr_sar ?? 0).toLocaleString()} SAR`
          }
          icon={<TrendingUp className="w-4 h-4" />}
          tone="emerald"
        />
        <KpiCard
          label={isAr ? "الجمعيات والأوقاف النشطة" : "Active Organizations"}
          value={`${data?.kpis.active_tenants ?? 0} / ${data?.kpis.total_tenants ?? 0}`}
          subtext={
            isAr
              ? `${data?.kpis.suspended_tenants ?? 0} موقوفة مؤقتاً`
              : `${data?.kpis.suspended_tenants ?? 0} suspended`
          }
          icon={<Building2 className="w-4 h-4" />}
          tone="navy"
        />
        <KpiCard
          label={isAr ? "طلبات التفعيل (Leads)" : "Onboarding Leads"}
          value={data?.kpis.total_leads ?? 0}
          subtext={
            isAr
              ? `${data?.kpis.new_leads ?? 0} جديد — تحويل ${data?.kpis.conversion_rate ?? 0}%`
              : `${data?.kpis.new_leads ?? 0} new — ${data?.kpis.conversion_rate ?? 0}% converted`
          }
          icon={<UserPlus className="w-4 h-4" />}
          tone="sky"
        />
        <KpiCard
          label={isAr ? "زيارات المنصة (30 يوماً)" : "Platform Visits (30d)"}
          value={(data?.kpis.views_30d ?? 0).toLocaleString()}
          subtext={
            isAr
              ? `${data?.kpis.open_tickets ?? 0} تذكرة دعم مفتوحة`
              : `${data?.kpis.open_tickets ?? 0} open support tickets`
          }
          icon={<Eye className="w-4 h-4" />}
          tone="amber"
        />
      </div>

      {/* Growth Chart */}
      <SurfaceCard>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">
              {isAr ? "نمو الجمعيات وطلبات التفعيل (آخر 6 أشهر)" : "Organizations & Leads Growth (6 Months)"}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {isAr ? "تطور عدد المنظمات المسجلة مقارنة بطلبات التفعيل الواردة." : "Registered tenants vs incoming leads."}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-[#1A365D]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1A365D]" />
              {isAr ? "الجمعيات" : "Tenants"}
            </span>
            <span className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
              {isAr ? "طلبات التفعيل" : "Leads"}
            </span>
          </div>
        </div>

        <div className="h-64 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.growth_series || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="tenants" fill="#1A365D" radius={[6, 6, 0, 0]} />
              <Bar dataKey="leads" fill="#059669" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SurfaceCard>

      {/* Bottom 2-Column Operational Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-zinc-900">
              {isAr ? "أحدث طلبات التفعيل الواردة" : "Latest Onboarding Requests"}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("admin-leads")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1A365D] hover:text-emerald-700 cursor-pointer"
            >
              <span>{isAr ? "عرض الكل" : "View All"}</span>
              <DiagArrow className="w-3.5 h-3.5" />
            </button>
          </div>

          {!data?.recent_leads?.length ? (
            <div className="py-8 text-center text-xs text-zinc-400">
              {isAr ? "لا توجد طلبات تفعيل جديدة حالياً." : "No onboarding leads yet."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.recent_leads.map((lead) => (
                <div
                  key={lead.id}
                  className="p-3 rounded-xl bg-zinc-50/70 border border-zinc-200/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-900 truncate">{lead.organization_name}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">{lead.contact_name}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-200 shrink-0">
                    {lead.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>{isAr ? "اشتراكات تقترب من الانتهاء (30 يوماً)" : "Subscriptions Expiring Soon"}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("admin-organizations")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1A365D] hover:text-emerald-700 cursor-pointer"
            >
              <span>{isAr ? "إدارة الجمعيات" : "Manage"}</span>
              <DiagArrow className="w-3.5 h-3.5" />
            </button>
          </div>

          {!data?.expiring_soon?.length ? (
            <div className="py-8 text-center text-xs text-zinc-400">
              {isAr ? "جميع اشتراكات الجمعيات سارية بأمان." : "All subscriptions are healthy."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.expiring_soon.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-900 truncate">{t.ngo_name}</div>
                    <div className="text-[11px] text-zinc-500 font-mono">{t.license_number}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold font-mono shrink-0">
                    {isAr ? `متبقي ${t.days_remaining} يوم` : `${t.days_remaining}d left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>

      {/* Quick Action Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { tab: "admin-billing", label: isAr ? "إصدار فاتورة أو كود خصم" : "Issue Invoice or Coupon", icon: TrendingUp },
          { tab: "admin-broadcasts", label: isAr ? "إرسال تعميم لجميع الجمعيات" : "Send Platform Broadcast", icon: Building2 },
          { tab: "admin-support", label: isAr ? "مراجعة تذاكر الدعم وسجل الإدارة" : "Support & Admin Audit", icon: LifeBuoy },
        ].map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.tab}
              type="button"
              onClick={() => onNavigateTab(a.tab)}
              className="p-4 rounded-2xl bg-white border border-zinc-200/80 hover:border-[#1A365D]/40 hover:shadow-xs transition-all flex items-center justify-between gap-3 text-start cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#1A365D]/10 text-[#1A365D] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-zinc-900">{a.label}</span>
              </div>
              <DiagArrow className="w-4 h-4 text-zinc-400" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
