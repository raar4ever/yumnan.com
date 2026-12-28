"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { formatArabicDate, formatArabicMonth } from "../../lib/formatDate";
import { DashboardSkeleton } from "../ui/DashboardSkeleton";
import { PageHeader } from "../ui/PageHeader";
import { KpiCard } from "../ui/KpiCard";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Tabs, type TabItem } from "../ui/Tabs";
import { EmptyState } from "../ui/EmptyState";
import { OnboardingWizardDrawer } from "./OnboardingWizardDrawer";
import { HelpTip } from "../ui/HelpTip";
import {
  TrendingUp,
  HeartHandshake,
  Wallet,
  ShieldCheck,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  FolderKanban,
  ReceiptText,
  Package,
  ClipboardCheck,
  AlertTriangle,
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

type TimeRange = "7d" | "30d" | "1y";

interface DashboardData {
  onboarding_checklist?: {
    completed_count: number;
    total_count: number;
    steps: Array<{
      key: string;
      label: string;
      done: boolean;
      target_tab: string;
    }>;
  };
  has_negative_bank_account?: boolean;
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
    pending_approvals_count?: number;
    ready_deliveries_count?: number;
    low_stock_items_count?: number;
    governance_compliance_score: number;
    governance_evaluated_count?: number;
    governance_dimensions?: {
      compliance: number | null;
      transparency: number | null;
      financial: number | null;
    };
  };
  monthly_series?: Array<{
    month: string;
    donations: number;
    aid: number;
  }>;
  projects: Array<{
    id: number;
    center_code: string;
    center_name: string;
    allocated_budget: number;
    spent_amount: number;
    burn_rate_percentage: number | null;
    budget_status?: "ok" | "over_budget" | "unbudgeted_spend";
    over_budget_amount?: number;
  }>;
  budget_alerts?: Array<{
    id: number;
    center_code: string;
    center_name: string;
    allocated_budget: number;
    spent_amount: number;
    budget_status: "over_budget" | "unbudgeted_spend";
    over_budget_amount: number;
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

interface DashboardResponse {
  success?: boolean;
  data?: DashboardData;
}

export function TenantDashboard({ onNavigate }: { onNavigate?: (tab: string) => void } = {}) {
  const { t, locale } = useLanguage();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);

  const [data, setData] = useState<DashboardData | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRange>("30d");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [isStale, setIsStale] = useState(false);

  const fetchDashboard = useCallback(async (range: TimeRange = timeRange) => {
    const res = await apiRequest<DashboardResponse>(`/tenant/dashboard?range=${encodeURIComponent(range)}`);
    return res.success && res.data ? res.data : null;
  }, [timeRange]);

  const handleRefresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError(null);
    try {
      const nextData = await fetchDashboard();
      if (nextData) {
        setData(nextData);
        setLastUpdatedAt(new Date());
        setIsStale(false);
      } else if (!silent) {
        setLoadError(tr("تعذّر تحميل مؤشرات لوحة القيادة.", "Failed to load dashboard metrics."));
      }
    } catch (err) {
      console.error("Failed to load dashboard metrics", err);
      if (!silent) {
        setLoadError(
          err instanceof Error && err.message
            ? err.message
            : tr("تعذّر الاتصال بالخادم لتحميل المؤشرات.", "Could not reach server to load metrics.")
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [fetchDashboard, isAr]);

  useEffect(() => {
    let active = true;
    const loadWithRetry = async () => {
      setLoadError(null);
      try {
        const nextData = await fetchDashboard();
        if (active && nextData) {
          setData(nextData);
          setLastUpdatedAt(new Date());
          setIsStale(false);
          setLoading(false);
          return;
        }
      } catch {
        // Retry once after a brief delay (handles cold reload / tenant-context hydration)
      }
      await new Promise((r) => setTimeout(r, 600));
      if (!active) return;
      try {
        const retryData = await fetchDashboard();
        if (active && retryData) {
          setData(retryData);
          setLastUpdatedAt(new Date());
          setIsStale(false);
        } else if (active) {
          setLoadError(tr("تعذّر تحميل مؤشرات لوحة القيادة.", "Failed to load dashboard metrics."));
        }
      } catch (err) {
        if (active) {
          console.error("Failed to load dashboard metrics", err);
          setLoadError(
            err instanceof Error && err.message
              ? err.message
              : tr("تعذّر تحميل مؤشرات لوحة القيادة.", "Failed to load dashboard metrics.")
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadWithRetry();
    return () => {
      active = false;
    };
  }, [fetchDashboard]);

  useEffect(() => {
    const onRoleChanged = () => {
      void handleRefresh(false);
    };
    const onLiveSync = () => {
      void handleRefresh(true);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "yumnan:dist-updated-at") void handleRefresh(true);
    };
    window.addEventListener("yumnan:role-changed", onRoleChanged);
    window.addEventListener("yumnan:distribution-updated", onLiveSync);
    window.addEventListener("storage", onStorage);
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("yumnan-distribution-sync");
        channel.onmessage = () => void handleRefresh(true);
      }
    } catch {
      // ignore
    }
    const staleTimer = window.setInterval(() => {
      setIsStale((prev) => {
        if (!lastUpdatedAt) return prev;
        return Date.now() - lastUpdatedAt.getTime() > 5 * 60 * 1000;
      });
    }, 60000);
    return () => {
      window.removeEventListener("yumnan:role-changed", onRoleChanged);
      window.removeEventListener("yumnan:distribution-updated", onLiveSync);
      window.removeEventListener("storage", onStorage);
      try {
        channel?.close();
      } catch {
        // ignore
      }
      window.clearInterval(staleTimer);
    };
  }, [handleRefresh, lastUpdatedAt]);

  const stats = data?.stats;
  const canViewFinancials = (data as any)?.can_view_financials !== false;

  const timeRangeTabs: TabItem<TimeRange>[] = [
    { id: "7d", label: tr("7 أيام", "7D") },
    { id: "30d", label: tr("30 يوماً", "30D") },
    { id: "1y", label: tr("سنة", "1Y") },
  ];

  // Strictly real DB monthly series (zero synthetic multipliers!)
  const chartData = data?.monthly_series ?? [];
  const hasCashflowData = chartData.some((pt) => pt.donations > 0 || pt.aid > 0);
  const govEvaluated = (stats?.governance_evaluated_count ?? 0) > 0;
  const dims = stats?.governance_dimensions;

  if (loading && !data) {
    return <DashboardSkeleton cards={4} rows={5} />;
  }

  if (!loading && !data && loadError) {
    return (
      <SurfaceCard className="p-8 text-center space-y-3">
        <p className="text-sm font-bold text-rose-800">{loadError}</p>
        <Button variant="primary" size="sm" onClick={() => handleRefresh(false)}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{tr("إعادة المحاولة", "Retry")}</span>
        </Button>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("dashboard.overview_title")}
        actions={
          <>
            {lastUpdatedAt && (
              <span
                className={`text-xs px-2.5 py-1 rounded-control border ${
                  isStale
                    ? "bg-warning-soft border-warning/30 text-warning font-semibold"
                    : "bg-surface-muted border-line text-ink-muted"
                }`}
              >
                {isStale
                  ? tr("البيانات قديمة — اضغط للتحديث", "Data may be stale — refresh")
                  : `${tr("البيانات حتى", "Data as of")} ${lastUpdatedAt.toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Riyadh",
                    })}`}
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setWizardOpen(true)}
            >
              <CheckCircle2 className="w-4 h-4 text-brand" />
              <span>{tr("إعداد الجمعية", "Organization Setup")}</span>
            </Button>
            <Tabs
              items={timeRangeTabs}
              value={timeRange}
              onChange={setTimeRange}
              className="p-0.5"
            />
            <Button
              variant="secondary"
              size="icon"
              onClick={() => handleRefresh(false)}
              disabled={loading}
              aria-label={t("common.refresh")}
              title={t("common.refresh")}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {!canViewFinancials && (
        <div className="p-3 rounded-card bg-sky-50 border border-sky-200 text-sky-900 text-xs font-semibold">
          {tr(
            "عرض مخصص وفق صلاحيات دورك الحالي: تم إخفاء البيانات المالية المقيدة.",
            "Role-scoped view: financial KPIs and ledgers are hidden for your current role."
          )}
        </div>
      )}

      {canViewFinancials && Array.isArray(data?.budget_alerts) && data.budget_alerts.length > 0 && (
        <div className="p-4 rounded-card bg-amber-50 border border-amber-200 text-amber-950 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold">
              {tr(
                `تنبيه موازنات مراكز التكلفة (${data.budget_alerts.length})`,
                `Cost Center Budget Alerts (${data.budget_alerts.length})`
              )}
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("accounting")}
                className="text-2xs font-bold text-amber-900 underline cursor-pointer"
              >
                {tr("مراجعة الموازنات", "Review budgets")}
              </button>
            )}
          </div>
          <ul className="space-y-1 text-xs">
            {data.budget_alerts.map((al) => (
              <li key={al.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {al.center_name} ({al.center_code}):{" "}
                  {al.budget_status === "over_budget"
                    ? tr(
                        `تجاوز الموازنة المعتمدة بمبلغ ${al.over_budget_amount.toLocaleString()} ر.س`,
                        `Exceeded budget by ${al.over_budget_amount.toLocaleString()} SAR`
                      )
                    : tr(
                        `صرف بقيمة ${al.spent_amount.toLocaleString()} ر.س بدون موازنة معتمدة`,
                        `Unbudgeted spending of ${al.spent_amount.toLocaleString()} SAR`
                      )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Operational Pulse Row (Real DB Operational KPIs — visible to all roles) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate?.("distribution")}
          className="text-start bg-surface hover:bg-surface-muted/60 transition-colors rounded-card border border-line p-4 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p className="text-xs font-medium text-ink-muted">{tr("تسليمات جاهزة", "Ready deliveries")}</p>
            <p className="text-2xl font-bold text-ink font-mono tabular-nums mt-1">
              {stats?.ready_deliveries_count ?? 0}
            </p>
            <p className="text-2xs text-ink-muted mt-0.5">{tr("سلال ومستحقات بانتظار التسليم", "Ready baskets & pickups")}</p>
          </div>
          <div className="w-10 h-10 rounded-control bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.("approvals")}
          className="text-start bg-surface hover:bg-surface-muted/60 transition-colors rounded-card border border-line p-4 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p className="text-xs font-medium text-ink-muted">{tr("موافقات معلقة", "Pending approvals")}</p>
            <p className="text-2xl font-bold text-ink tabular-nums mt-1">
              {stats?.pending_approvals_count ?? stats?.pending_aid_requests_count ?? 0}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-control border flex items-center justify-center shrink-0 ${
              (stats?.pending_approvals_count ?? stats?.pending_aid_requests_count ?? 0) > 0
                ? "bg-amber-50 border-amber-200/80 text-amber-700"
                : "bg-surface-muted border-line text-ink-muted"
            }`}
          >
            <ClipboardCheck className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.("inventory")}
          className="text-start bg-surface hover:bg-surface-muted/60 transition-colors rounded-card border border-line p-4 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p className="text-xs font-medium text-ink-muted">{tr("مخزون منخفض", "Low stock items")}</p>
            <p className="text-2xl font-bold text-ink tabular-nums mt-1">
              {stats?.low_stock_items_count ?? 0}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-control border flex items-center justify-center shrink-0 ${
              (stats?.low_stock_items_count ?? 0) > 0
                ? "bg-rose-50 border-rose-200/80 text-rose-700"
                : "bg-surface-muted border-line text-ink-muted"
            }`}
          >
            {(stats?.low_stock_items_count ?? 0) > 0 ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <Package className="w-5 h-5" />
            )}
          </div>
        </button>
      </div>

      {/* KPI Cards Grid (100% Real DB Values — Zero Hardcoded Percentages) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {canViewFinancials && (
          <KpiCard
            label={t("dashboard.kpi_total_donations")}
            value={stats ? stats.total_donations.toLocaleString() : "0"}
            unit={t("common.sar")}
            subtext={
              stats && stats.total_donations > 0
                ? tr("من سندات القبض المؤكدة", "From confirmed receipts")
                : tr("لا توجد تبرعات مسجلة بعد", "No donations recorded yet")
            }
            icon={<TrendingUp className="w-4 h-4" />}
            tone="emerald"
          />
        )}
        {canViewFinancials ? (
          <KpiCard
            label={t("dashboard.kpi_total_aid")}
            value={stats ? stats.total_aid_disbursed.toLocaleString() : "0"}
            unit={t("common.sar")}
            subtext={
              stats && stats.total_aid_disbursed > 0
                ? tr("من أوامر الصرف المعتمدة", "From approved payouts")
                : tr("لا توجد مساعدات مصروفة بعد", "No aid disbursed yet")
            }
            icon={<HeartHandshake className="w-4 h-4" />}
            tone="sky"
          />
        ) : (
          <>
            <KpiCard
              label={tr("إجمالي المستفيدين المسجلين", "Registered Beneficiaries")}
              value={stats ? stats.beneficiaries_count.toLocaleString() : "0"}
              subtext={tr("ملفات المستفيدين النشطة", "Active beneficiary files")}
              icon={<HeartHandshake className="w-4 h-4" />}
              tone="sky"
            />
            <KpiCard
              label={tr("طلبات المساعدة قيد الدراسة", "Pending Aid Requests")}
              value={stats ? stats.pending_aid_requests_count.toLocaleString() : "0"}
              subtext={tr("بانتظار البحث الاجتماعي واللجنة", "Awaiting social review")}
              icon={<FolderKanban className="w-4 h-4" />}
              tone="navy"
            />
          </>
        )}
        {canViewFinancials && (
          <KpiCard
            label={t("dashboard.kpi_cash_balance")}
            value={stats ? stats.available_cash_balance.toLocaleString() : "0"}
            unit={t("common.sar")}
            subtext={
              stats && stats.available_cash_balance < 0
                ? tr("تنبيه: رصيد نقدي سالب", "Warning: negative cash balance")
                : tr("صافي أرصدة البنوك والصناديق من القيود المرحّلة", "Posted bank & cash balances")
            }
            icon={<Wallet className="w-4 h-4" />}
            tone="navy"
          />
        )}
        <KpiCard
          label={t("dashboard.kpi_governance_score")}
          value={govEvaluated ? `${stats?.governance_compliance_score ?? 0}%` : "0%"}
          subtext={
            govEvaluated
              ? tr(`بناءً على ${stats?.governance_evaluated_count} معيار مُقيّم`, `Based on ${stats?.governance_evaluated_count} evaluated criteria`)
              : tr("لم يُجرَ تقييم حوكمة بعد", "Not evaluated yet")
          }
          icon={<ShieldCheck className="w-4 h-4" />}
          tone="emerald"
        />
      </div>

      {/* Proactive Negative Bank Balance Alert */}
      {data?.has_negative_bank_account && (
        <div className="p-3.5 rounded-card bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-center justify-between gap-3">
          <span>
            {tr(
              "تنبيه مالي عاجل: يوجد حساب بنكي أو نقدي برصيد سالب في دفتر الأستاذ! يرجى مراجعة الحسابات البنكية والقيود فوراً.",
              "Urgent Financial Alert: One or more bank/cash accounts have a negative balance in the General Ledger."
            )}
          </span>
          <Button size="sm" variant="danger" onClick={() => onNavigate?.("accounting")}>
            {tr("مراجعة البنوك", "Review Banks")}
          </Button>
        </div>
      )}

      {/* Onboarding Setup Checklist for New / In-Progress Charities */}
      {data?.onboarding_checklist &&
        data.onboarding_checklist.completed_count < data.onboarding_checklist.total_count && (
          <SurfaceCard className="space-y-3 border-brand/25 bg-brand/5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-ink">
                  {tr("قائمة الإعداد الأولي للجمعية", "Organization Setup Checklist")}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  {tr(
                    "أكمل خطوات التهيئة الأساسية لبدء تشغيل جمعيتك.",
                    "Complete the essential setup steps to launch your organization."
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="primary" onClick={() => setWizardOpen(true)}>
                  <span>{tr("إعداد الجمعية", "Organization Setup")}</span>
                </Button>
                <Badge tone="brand" className="font-mono shrink-0 w-fit">
                  {data.onboarding_checklist.completed_count} / {data.onboarding_checklist.total_count}
                </Badge>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {data.onboarding_checklist.steps.map((step) => (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => onNavigate?.(step.target_tab)}
                  className={`p-3 rounded-control border text-start transition-colors cursor-pointer ${
                    step.done
                      ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
                      : "bg-surface border-line hover:border-brand/40 text-ink"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="text-2xs font-bold">
                      {step.done ? tr("مكتمل", "Done") : tr("قيد الإعداد", "Pending")}
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        step.done ? "bg-emerald-600" : "bg-amber-500"
                      }`}
                    />
                  </div>
                  <p className="text-2xs font-medium leading-snug">{step.label}</p>
                </button>
              ))}
            </div>
          </SurfaceCard>
        )}

      {/* Main Charts & Analytics Section (Financial Roles Only) */}
      {canViewFinancials && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cashflow Area Chart */}
        <SurfaceCard className="lg:col-span-2 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-line">
            <div>
              <h2 className="text-sm font-bold text-ink">{t("dashboard.chart_title")}</h2>
              <p className="text-xs text-ink-muted mt-0.5">{t("dashboard.overview_subtitle")}</p>
            </div>
            <div className="flex items-center gap-4 text-2xs font-semibold">
              <span className="flex items-center gap-1.5 text-accent">
                <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                {t("dashboard.chart_donations")}
              </span>
              <span className="flex items-center gap-1.5 text-brand">
                <span className="w-2.5 h-2.5 rounded-full bg-brand" />
                {t("dashboard.chart_aid")}
              </span>
            </div>
          </div>

          {!hasCashflowData ? (
            <EmptyState
              icon={TrendingUp}
              title={tr("لا توجد حركات مالية بعد", "No financial transactions yet")}
              description={tr(
                "سيظهر منحنى التبرعات والمساعدات تلقائياً فور تسجيل أول سند قبض أو صرف.",
                "Cashflow trends will appear automatically once vouchers are recorded."
              )}
            />
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="donationsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="aidGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-brand)" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="var(--color-brand)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-line)" />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v: string | number) => (isAr ? formatArabicMonth(v) : String(v))}
                    tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    labelFormatter={(label) => (isAr ? formatArabicMonth(String(label ?? "")) : String(label ?? ""))}
                    formatter={(value, name) => [
                      `${Number(value ?? 0).toLocaleString()} ${t("common.sar")}`,
                      name === "donations"
                        ? tr("التبرعات المحصلة", "Donations")
                        : tr("المساعدات المصروفة", "Aid Disbursed"),
                    ]}
                    contentStyle={{
                      backgroundColor: "var(--color-surface)",
                      color: "var(--color-ink)",
                      borderRadius: "var(--radius-control)",
                      border: "1px solid var(--color-line)",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="donations"
                    stroke="var(--color-accent)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#donationsGradient)"
                  />
                  <Area
                    type="monotone"
                    dataKey="aid"
                    stroke="var(--color-brand)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#aidGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </SurfaceCard>

        {/* NCNP Governance Readiness Gauge (Strictly Real DB Scores — Zero Hardcoded 95/88/89) */}
        <SurfaceCard className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-ink">{tr("جاهزية الحوكمة", "Governance Readiness")}</h2>
                <HelpTip text="نسبة استكمال معايير الحوكمة المعتمدة من المركز الوطني لتنمية القطاع غير الربحي (NCNP)." />
              </div>
              {!govEvaluated && (
                <Badge tone="neutral">{tr("غير مُقيّم", "Unassessed")}</Badge>
              )}
            </div>

            <div className="flex flex-col items-center justify-center my-3">
              {govEvaluated && (stats?.governance_compliance_score ?? 0) > 0 ? (
                <div className="relative w-32 h-32 flex items-center justify-center rounded-full border-6 border-surface-muted border-t-accent border-r-brand">
                  <div className="text-center">
                    <span className="text-3xl font-semibold text-ink tabular-nums ltr-isolate">
                      {stats?.governance_compliance_score ?? 0}%
                    </span>
                    <p className="text-xs text-ink-muted font-medium mt-0.5">
                      {(stats?.governance_compliance_score ?? 0) >= 80
                        ? t("governance.status_compliant")
                        : tr("قيد الاستكمال", "In Progress")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-5 text-center space-y-1">
                  <p className="text-sm font-bold text-ink">{tr("لم يبدأ تقييم الحوكمة بعد", "Governance not assessed yet")}</p>
                  <p className="text-xs text-ink-muted">{tr("قيّم المعايير من قسم الحوكمة لاحتساب النسبة", "Assess standards in Governance to compute score")}</p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-line text-xs">
            {[
              { label: t("governance.dimension_compliance"), val: dims?.compliance ?? null, bar: "bg-accent" },
              { label: t("governance.dimension_transparency"), val: dims?.transparency ?? null, bar: "bg-brand" },
              { label: t("governance.dimension_financial"), val: dims?.financial ?? null, bar: "bg-info" },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-ink-muted">{row.label}</span>
                  <span className="font-mono font-bold text-ink">
                    {row.val !== null ? `${row.val}%` : "—"}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className={`h-full ${row.bar} rounded-full`}
                    style={{ width: `${row.val !== null ? Math.min(100, row.val) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>
      )}

      {/* Operational Section: Projects Burn Rate & Recent Transactions (Financial Roles Only) */}
      {canViewFinancials && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Projects Burn Rate Progress */}
        <SurfaceCard>
          <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-line">
            <div>
              <h2 className="text-sm font-bold text-ink">{t("dashboard.projects_burn_rate")}</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                {tr("موازنات مراكز التكلفة المعتمدة", "Approved cost center budgets")}
              </p>
            </div>
            <Badge tone="neutral" className="font-mono shrink-0">
              {data?.projects.length ?? 0} {t("nav.cost_centers")}
            </Badge>
          </div>

          {!data?.projects?.length ? (
            <EmptyState
              icon={FolderKanban}
              title={tr("لا توجد مراكز تكلفة بعد", "No cost centers yet")}
            />
          ) : (
            <div className="space-y-3">
              {data.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="p-3 rounded-control border border-line bg-surface-muted"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
                    <span className="font-semibold text-ink truncate">{proj.center_name}</span>
                    <Badge
                      tone={
                        proj.budget_status === "over_budget"
                          ? "danger"
                          : proj.budget_status === "unbudgeted_spend" ||
                            (proj.burn_rate_percentage !== null && proj.burn_rate_percentage >= 90)
                          ? "warning"
                          : "neutral"
                      }
                      className="font-mono shrink-0"
                    >
                      {proj.budget_status === "over_budget"
                        ? tr(`تجاوز الموازنة (${proj.burn_rate_percentage}%)`, `Over budget (${proj.burn_rate_percentage}%)`)
                        : proj.budget_status === "unbudgeted_spend"
                        ? tr("صرف بلا موازنة", "Unbudgeted spend")
                        : proj.burn_rate_percentage !== null
                        ? `${proj.burn_rate_percentage}%`
                        : tr("بدون موازنة", "No budget")}
                    </Badge>
                  </div>

                  <div className="w-full h-2 rounded-full bg-line overflow-hidden mb-2">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        proj.budget_status === "over_budget"
                          ? "bg-danger"
                          : proj.budget_status === "unbudgeted_spend"
                          ? "bg-warning"
                          : "bg-accent"
                      }`}
                      style={{
                        width: `${
                          proj.budget_status === "unbudgeted_spend"
                            ? 100
                            : Math.min(100, proj.burn_rate_percentage ?? 0)
                        }%`,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-2xs text-ink-muted font-mono">
                    <span>
                      {t("dashboard.spent")}: {proj.spent_amount.toLocaleString()} {t("common.sar")}
                    </span>
                    <span>
                      {t("dashboard.allocated")}: {proj.allocated_budget.toLocaleString()}{" "}
                      {t("common.sar")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        {/* Recent Transactions Table */}
        <SurfaceCard className="flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-line">
            <div>
              <h2 className="text-sm font-bold text-ink">{t("dashboard.recent_vouchers")}</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                {tr("آخر سندات القبض والصرف", "Latest receipt & payment vouchers")}
              </p>
            </div>
          </div>

          {!data?.recent_transactions?.length ? (
            <EmptyState
              icon={ReceiptText}
              title={tr("لا توجد سندات حديثة", "No recent vouchers")}
            />
          ) : (
            <div className="flex-1 overflow-x-auto">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="border-b border-line text-2xs font-semibold text-ink-muted">
                    <th className="pb-2 text-start font-medium">{t("dashboard.voucher_no")}</th>
                    <th className="pb-2 text-start font-medium">{t("dashboard.party")}</th>
                    <th className="pb-2 text-start font-medium">{t("common.amount")}</th>
                    <th className="pb-2 text-end font-medium">{t("common.date")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recent_transactions.map((tx, idx) => {
                    const isReceipt = tx.type === "receipt";
                    const typeLabel = isReceipt ? tr("قبض", "Receipt") : tr("صرف", "Payment");
                    return (
                      <tr
                        key={`${tx.voucher_number}-${idx}`}
                        className="hover:bg-surface-muted/60 transition-colors"
                      >
                        <td className="py-2.5 font-mono font-semibold text-ink">
                          <div className="flex items-center gap-1.5">
                            <span
                              title={typeLabel}
                              aria-label={typeLabel}
                              className={`p-1 rounded-control ${
                                isReceipt
                                  ? "bg-success-soft text-success"
                                  : "bg-info-soft text-info"
                              }`}
                            >
                              {isReceipt ? (
                                <ArrowDownLeft className="w-3 h-3" />
                              ) : (
                                <ArrowUpRight className="w-3 h-3" />
                              )}
                            </span>
                            <span>{tx.voucher_number}</span>
                          </div>
                        </td>
                        <td className="py-2.5 text-ink-soft font-medium truncate max-w-36">
                          {tx.party_name}
                        </td>
                        <td className="py-2.5 font-mono font-bold text-ink">
                          {tx.amount.toLocaleString()} {t("common.sar")}
                        </td>
                        <td className="py-2.5 text-end text-ink-muted font-mono text-2xs">
                          {isAr ? formatArabicDate(tx.voucher_date) : tx.voucher_date}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      </div>
      )}
      <OnboardingWizardDrawer
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        isAr={isAr}
        steps={data?.onboarding_checklist?.steps || []}
        onCompleted={() => void fetchDashboard()}
      />
    </div>
  );
}
