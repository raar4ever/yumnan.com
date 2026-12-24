"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { formatArabicMonth } from "../../lib/formatDate";
import { PageHeader } from "../ui/PageHeader";
import { KpiCard } from "../ui/KpiCard";
import { SurfaceCard } from "../ui/SurfaceCard";
import { DashboardSkeleton } from "../ui/DashboardSkeleton";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { EmptyState } from "../ui/EmptyState";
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
  CheckCircle2,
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

type BadgeTone = NonNullable<BadgeProps["tone"]>;
type LeadStatus = "new" | "contacted" | "proposal_sent" | "converted" | "rejected";

interface ExecutiveKpis {
  active_contracts_value_sar: number;
  active_contracts_count: number;
  contracted_mrr_sar: number;
  contracted_arr_sar: number;
  invoiced_unpaid_sar: number;
  collected_receipts_sar: number;
  total_tenants: number;
  active_tenants: number;
  suspended_tenants: number;
  demo_tenants_count: number;
  total_leads: number;
  new_leads: number;
  conversion_rate: number;
  open_tickets: number;
  views_30d: number;
}

interface GrowthSeriesPoint {
  month: string;
  tenants: number;
  leads: number;
  revenue: number;
}

interface ExpiringSubscription {
  id: number;
  ngo_name: string;
  license_number: string;
  days_remaining: number;
  subscription_end_at: string;
}

interface RecentLead {
  id: number;
  organization_name: string;
  contact_name: string;
  org_type: string;
  status: string;
  created_at: string;
}

interface ExecutiveData {
  kpis: ExecutiveKpis;
  growth_series: GrowthSeriesPoint[];
  expiring_soon: ExpiringSubscription[];
  recent_leads: RecentLead[];
}

interface ExecutiveOverviewResponse {
  success?: boolean;
  data?: ExecutiveData;
}

interface QuickActionItem {
  tab: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function ExecutiveOverviewView({
  onNavigateTab,
}: {
  onNavigateTab: (tab: string) => void;
}) {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const DiagArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  const [data, setData] = useState<ExecutiveData | null>(null);
  const [loading, setLoading] = useState(true);

  const leadStatusMeta: Record<LeadStatus, { label: string; tone: BadgeTone }> = {
    new: { label: tr("جديد", "New"), tone: "info" },
    contacted: { label: tr("تم التواصل", "Contacted"), tone: "warning" },
    proposal_sent: { label: tr("أُرسل العرض", "Proposal sent"), tone: "brand" },
    converted: { label: tr("مفعّل", "Converted"), tone: "success" },
    rejected: { label: tr("مستبعد", "Rejected"), tone: "neutral" },
  };

  const getLeadStatusBadge = (status: string): { label: string; tone: BadgeTone } => {
    if (status in leadStatusMeta) {
      return leadStatusMeta[status as LeadStatus];
    }
    return { label: tr("قيد المراجعة", "In review"), tone: "neutral" };
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest<ExecutiveOverviewResponse>("/admin/executive-overview");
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

  const quickActions: QuickActionItem[] = [
    { tab: "admin-contracts", label: tr("إدارة العقود وسندات القبض", "Contracts & Payment Receipts"), icon: Building2 },
    { tab: "admin-billing", label: tr("إصدار فاتورة أو كود خصم", "Issue invoice or coupon"), icon: TrendingUp },
    { tab: "admin-support", label: tr("تذاكر الدعم وسجل الإدارة", "Support & admin audit"), icon: LifeBuoy },
  ];

  const currency = tr("ر.س", "SAR");

  if (loading && !data) {
    return <DashboardSkeleton cards={4} rows={5} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("لوحة القيادة التنفيذية", "Executive Overview")}
        subtitle={tr(
          "أرقام مالية حقيقية مرتبطة بالعقود والفواتير وسندات القبض (الجمعيات النموذجية والاختبارية مستبعدة).",
          "Traceable financial metrics from real contracts, invoices, and receipts (demo/test excluded)."
        )}
        actions={
          <Button
            variant="secondary"
            size="icon"
            onClick={load}
            aria-label={tr("تحديث البيانات", "Refresh data")}
            title={tr("تحديث البيانات", "Refresh data")}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        }
      />

      {/* 4 Traceable Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={tr("قيمة العقود السارية (شامل الضريبة)", "Active Contracts (incl. VAT)")}
          value={(data?.kpis.active_contracts_value_sar ?? 0).toLocaleString("en-US")}
          unit={currency}
          subtext={tr(
            `${data?.kpis.active_contracts_count ?? 0} عقد سارٍ · ${data?.kpis.active_tenants ?? 0} عميل نشط`,
            `${data?.kpis.active_contracts_count ?? 0} active contracts · ${data?.kpis.active_tenants ?? 0} active`
          )}
          icon={<Building2 className="w-4 h-4" />}
          tone="navy"
        />
        <KpiCard
          label={tr("الإيراد الشهري المكافئ (قبل الضريبة)", "Contracted MRR (excl. VAT)")}
          value={(data?.kpis.contracted_mrr_sar ?? 0).toLocaleString("en-US")}
          unit={currency}
          subtext={tr(
            `السنوي قبل الضريبة: ${(data?.kpis.contracted_arr_sar ?? 0).toLocaleString("en-US")} ${currency}`,
            `ARR excl. VAT: ${(data?.kpis.contracted_arr_sar ?? 0).toLocaleString("en-US")} ${currency}`
          )}
          icon={<TrendingUp className="w-4 h-4" />}
          tone="sky"
        />
        <KpiCard
          label={tr("المفوتر غير المحصّل — ذمم (شامل الضريبة)", "Invoiced Unpaid (incl. VAT)")}
          value={(data?.kpis.invoiced_unpaid_sar ?? 0).toLocaleString("en-US")}
          unit={currency}
          subtext={tr(
            `${data?.kpis.demo_tenants_count ?? 0} جمعية اختبارية مستبعدة من الإيراد`,
            `${data?.kpis.demo_tenants_count ?? 0} demo/test excluded`
          )}
          icon={<AlertTriangle className="w-4 h-4" />}
          tone="amber"
        />
        <KpiCard
          label={tr("المحصّل بسندات قبض (شامل الضريبة)", "Collected Receipts (incl. VAT)")}
          value={(data?.kpis.collected_receipts_sar ?? 0).toLocaleString("en-US")}
          unit={currency}
          subtext={tr(
            `${data?.kpis.total_leads ?? 0} طلب تفعيل · ${(data?.kpis.views_30d ?? 0).toLocaleString("en-US")} زيارة`,
            `${data?.kpis.total_leads ?? 0} leads · ${(data?.kpis.views_30d ?? 0).toLocaleString("en-US")} visits`
          )}
          icon={<Eye className="w-4 h-4" />}
          tone="emerald"
        />
      </div>

      {/* Growth Chart */}
      <SurfaceCard>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-ink">
              {tr("نمو الجمعيات وطلبات التفعيل", "Organizations & Requests Growth")}
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              {tr("آخر 6 أشهر", "Last 6 months")}
            </p>
          </div>
          <div className="flex items-center gap-4 text-2xs font-semibold">
            <span className="flex items-center gap-1.5 text-brand">
              <span className="w-2.5 h-2.5 rounded-full bg-brand" />
              {tr("الجمعيات", "Organizations")}
            </span>
            <span className="flex items-center gap-1.5 text-accent">
              <span className="w-2.5 h-2.5 rounded-full bg-accent" />
              {tr("طلبات التفعيل", "Requests")}
            </span>
          </div>
        </div>

        {!loading && !data?.growth_series?.length ? (
          <EmptyState
            icon={TrendingUp}
            title={tr("لا توجد بيانات نمو بعد", "No growth data yet")}
          />
        ) : (
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.growth_series || []} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={(v: string | number) => (isAr ? formatArabicMonth(v) : String(v))}
                  tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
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
                  labelFormatter={(label) => (isAr ? formatArabicMonth(String(label ?? "")) : String(label ?? ""))}
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    border: "1px solid var(--color-line)",
                    borderRadius: "var(--radius-control)",
                    fontSize: "12px",
                    color: "var(--color-ink)",
                  }}
                />
                <Bar
                  dataKey="tenants"
                  name={tr("الجمعيات", "Organizations")}
                  fill="var(--color-brand)"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="leads"
                  name={tr("طلبات التفعيل", "Requests")}
                  fill="var(--color-accent)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SurfaceCard>

      {/* Bottom 2-Column Operational Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-ink">
              {tr("أحدث طلبات التفعيل", "Latest Activation Requests")}
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigateTab("admin-leads")}
              className="text-brand hover:text-brand-hover"
            >
              <span>{tr("عرض الكل", "View all")}</span>
              <DiagArrow className="w-3.5 h-3.5" />
            </Button>
          </div>

          {!data?.recent_leads?.length ? (
            <EmptyState
              icon={UserPlus}
              title={tr("لا توجد طلبات جديدة", "No activation requests yet")}
            />
          ) : (
            <div className="space-y-2.5">
              {data.recent_leads.map((lead) => {
                const statusInfo = getLeadStatusBadge(lead.status);
                return (
                  <div
                    key={lead.id}
                    className="p-3 rounded-control bg-surface-muted border border-line flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-ink truncate">{lead.organization_name}</div>
                      <div className="text-2xs text-ink-muted mt-0.5 truncate">{lead.contact_name}</div>
                    </div>
                    <Badge tone={statusInfo.tone} className="shrink-0">
                      {statusInfo.label}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
              <span>{tr("اشتراكات تقترب من الانتهاء", "Expiring Subscriptions")}</span>
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigateTab("admin-organizations")}
              className="text-brand hover:text-brand-hover"
            >
              <span>{tr("إدارة الجمعيات", "Manage")}</span>
              <DiagArrow className="w-3.5 h-3.5" />
            </Button>
          </div>

          {!data?.expiring_soon?.length ? (
            <EmptyState
              icon={CheckCircle2}
              title={
                (data?.kpis.active_tenants ?? 0) === 0
                  ? tr("لا توجد اشتراكات نشطة حالياً", "No active subscriptions yet")
                  : tr("لا توجد اشتراكات قريبة من الانتهاء", "No subscriptions expiring soon")
              }
              description={tr(
                "عتبة التنبيه: الاشتراكات التي يتبقى على انتهائها 30 يوماً أو أقل.",
                "Alert threshold: subscriptions with 30 days or fewer remaining."
              )}
            />
          ) : (
            <div className="space-y-2.5">
              {data.expiring_soon.map((tenant) => (
                <div
                  key={tenant.id}
                  className="p-3 rounded-control bg-warning-soft border border-warning/20 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-ink truncate">{tenant.ngo_name}</div>
                    <div dir="ltr" className="text-2xs text-ink-muted font-mono text-start">
                      {tenant.license_number}
                    </div>
                  </div>
                  <Badge tone="warning" className="font-mono shrink-0">
                    {tr(`متبقي ${tenant.days_remaining} يوم`, `${tenant.days_remaining}d left`)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>

      {/* Quick Action Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Button
              key={action.tab}
              variant="secondary"
              onClick={() => onNavigateTab(action.tab)}
              className="h-auto p-4 rounded-card justify-between gap-3 text-start shadow-card hover:border-brand/40"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-control bg-brand/10 text-brand flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-ink truncate">{action.label}</span>
              </div>
              <DiagArrow className="w-4 h-4 text-ink-muted shrink-0" />
            </Button>
          );
        })}
      </div>
    </div>
  );
}
