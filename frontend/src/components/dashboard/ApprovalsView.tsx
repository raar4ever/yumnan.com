"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { DashboardSkeleton } from "../ui/DashboardSkeleton";
import {
  CheckCircle2,
  ClipboardCheck,
  Package,
  RefreshCw,
  Users,
  AlertTriangle,
  Calendar,
  ArrowLeft,
} from "lucide-react";

interface DashboardStatsPayload {
  stats?: {
    ready_deliveries_count?: number;
    pending_approvals_count?: number;
    pending_aid_requests_count?: number;
    pending_verifications_count?: number;
    pending_profile_requests_count?: number;
    pending_leaves_count?: number;
    low_stock_items_count?: number;
  };
}

interface NotificationItem {
  id: string;
  category: string;
  severity: "warning" | "info" | "success" | "danger";
  title: string;
  message: string;
  target_tab: string;
  time_ago: string;
  is_read?: boolean;
}

export function ApprovalsView({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStatsPayload["stats"] | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, notifRes] = await Promise.all([
        apiRequest<{ data?: DashboardStatsPayload }>("/tenant/dashboard").catch(() => null),
        apiRequest<{ notifications?: NotificationItem[] }>("/tenant/notifications").catch(() => null),
      ]);
      if (dashRes?.data?.stats) {
        setStats(dashRes.data.stats);
      }
      if (Array.isArray(notifRes?.notifications)) {
        setNotifications(notifRes.notifications);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading && !stats) {
    return <DashboardSkeleton cards={4} rows={4} />;
  }

  const queues = [
    {
      id: "aid",
      title: "طلبات المساعدات بانتظار اللجنة",
      count: stats?.pending_aid_requests_count ?? 0,
      target: "beneficiaries",
      icon: ClipboardCheck,
      tone: "warning" as const,
    },
    {
      id: "verify",
      title: "ملفات مستفيدين قيد التحقق",
      count: stats?.pending_verifications_count ?? 0,
      target: "beneficiaries",
      icon: Users,
      tone: "info" as const,
    },
    {
      id: "deliveries",
      title: "تسليمات جاهزة للمستفيدين",
      count: stats?.ready_deliveries_count ?? 0,
      target: "distribution",
      icon: Package,
      tone: "success" as const,
    },
    {
      id: "leaves",
      title: "طلبات إجازات الموظفين المعلقة",
      count: stats?.pending_leaves_count ?? 0,
      target: "hr",
      icon: Calendar,
      tone: "brand" as const,
    },
    {
      id: "profile-requests",
      title: "طلبات تعديل بيانات المستفيدين",
      count: stats?.pending_profile_requests_count ?? 0,
      target: "beneficiaries",
      icon: Users,
      tone: "info" as const,
    },
    {
      id: "stock",
      title: "أصناف مخزون منخفضة",
      count: stats?.low_stock_items_count ?? 0,
      target: "inventory",
      icon: AlertTriangle,
      tone: "danger" as const,
    },
  ];

  const totalPendingItems = queues.reduce((sum, q) => sum + q.count, 0);
  const actionLabelMap: Record<string, string> = {
    aid: "مراجعة الطلبات",
    deliveries: "متابعة التسليم",
    verification: "اعتماد الملفات",
    leaves: "مراجعة الإجازات",
    "profile-requests": "مراجعة التعديلات",
    stock: "مراجعة المخزون",
  };
  const priorityOrder: Record<string, number> = {
    stock: 1,
    aid: 2,
    deliveries: 3,
    verification: 4,
    "profile-requests": 5,
    leaves: 6,
  };
  const activeQueues = queues
    .filter((q) => q.count > 0)
    .sort((a, b) => (priorityOrder[a.id] ?? 9) - (priorityOrder[b.id] ?? 9));
  const zeroQueues = queues.filter((q) => q.count === 0);

  const queueMetaMap: Record<string, { priority: string; tone: "danger" | "warning" | "info"; owner: string; sla: string }> = {
    stock: { priority: "عاجل", tone: "danger", owner: "أمين المستودع", sla: "فوري" },
    aid: { priority: "عاجل", tone: "danger", owner: "لجنة المساعدات", sla: "خلال 48 ساعة" },
    deliveries: { priority: "متوسط", tone: "warning", owner: "فريق التوزيع", sla: "اليوم" },
    verification: { priority: "متوسط", tone: "warning", owner: "الباحث الاجتماعي", sla: "خلال 3 أيام" },
    "profile-requests": { priority: "عادي", tone: "info", owner: "إدارة المستفيدين", sla: "خلال 3 أيام" },
    leaves: { priority: "عادي", tone: "info", owner: "الموارد البشرية", sla: "خلال 48 ساعة" },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ClipboardCheck className="w-5 h-5" />}
        title="مهامي والموافقات"
        actions={
          <Button variant="secondary" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث البيانات</span>
          </Button>
        }
      />

      {activeQueues.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeQueues.map((q) => {
            const Icon = q.icon;
            const meta = queueMetaMap[q.id] || { priority: "عادي", tone: "info" as const, owner: "الإدارة", sla: "—" };
            return (
              <SurfaceCard key={q.id} className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-control bg-surface-muted border border-line flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-brand" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink leading-snug">{q.title}</p>
                      <p className="text-xl font-bold text-ink tabular-nums mt-0.5">{q.count}</p>
                    </div>
                  </div>
                  <Badge tone={meta.tone}>{meta.priority}</Badge>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-line text-xs text-ink-muted">
                  <span>{meta.owner} · {meta.sla}</span>
                  {onNavigate && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (typeof window !== "undefined") {
                          if (q.id === "profile-requests") {
                            sessionStorage.setItem("yumnan_beneficiaries_focus", "profile-requests");
                          } else if (q.id === "aid") {
                            sessionStorage.setItem("yumnan_beneficiaries_focus", "aid_board");
                          }
                        }
                        onNavigate(q.target);
                      }}
                    >
                      <span>{actionLabelMap[q.id] || "مراجعة"}</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {zeroQueues.length > 0 && (
        <SurfaceCard className="py-3 px-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-ink-muted">طوابير مكتملة (0 معلقة):</span>
          {zeroQueues.map((q) => (
            <Badge key={q.id} tone="neutral">
              {q.title}
            </Badge>
          ))}
        </SurfaceCard>
      )}

      <SurfaceCard className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">أحدث التنبيهات والإشعارات التشغيلية</h2>
          <Badge tone={notifications.length > 0 ? "warning" : "success"}>
            {notifications.length > 0
              ? `${notifications.length} تنبيه`
              : "لا توجد تنبيهات"}
          </Badge>
        </div>

        {notifications.length === 0 ? (
          <div className="py-8 text-center text-xs text-ink-muted flex flex-col items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-success" />
            <span>
              {totalPendingItems > 0
                ? `لا توجد تنبيهات جديدة حالياً — لديك ${totalPendingItems} مهمة معلقة في البطاقات أعلاه.`
                : "لا توجد تنبيهات أو مهام معلقة حالياً."}
            </span>
            {onNavigate && (
              <Button variant="secondary" size="sm" onClick={() => onNavigate(totalPendingItems > 0 ? activeQueues[0]?.target || "dashboard" : "dashboard")}>
                <span>{totalPendingItems > 0 ? "الانتقال لأول مهمة معلقة" : "العودة للوحة المؤشرات"}</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-line">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-ink">{n.title}</p>
                  <p className="text-ink-soft">{n.message}</p>
                  <p className="text-2xs text-ink-muted">
                    <bdi dir="ltr">{n.time_ago}</bdi>
                  </p>
                </div>
                {onNavigate && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onNavigate(n.target_tab)}
                    className="self-start sm:self-center shrink-0"
                  >
                    <span>عرض</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
