"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { formatRiyadhDate, formatRiyadhDateTime } from "../../lib/formatDate";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { EmptyState } from "../ui/EmptyState";
import { Input } from "../ui/Field";
import { useToast } from "../ui/ToastProvider";
import { LifeBuoy, ShieldCheck, Server, RefreshCw, Send, CheckCircle2, AlertCircle, ScrollText } from "lucide-react";

type Tone = NonNullable<BadgeProps["tone"]>;

interface SupportTicketItem {
  id: number;
  ticket_number: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  admin_reply?: string | null;
  tenant?: { ngo_name?: string } | null;
}

interface AdminLogItem {
  id: number;
  summary: string;
  admin_name: string;
  ip_address: string;
  created_at: string;
}

interface SystemHealth {
  php_version: string;
  laravel_version: string;
  smtp_configured: boolean;
  pending_jobs: number;
  failed_jobs: number;
  disk_free_gb: number;
  disk_total_gb: number;
}

export function SupportAndAuditView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { showToast } = useToast();

  const [tab, setTab] = useState<"tickets" | "audit">("tickets");
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [logs, setLogs] = useState<AdminLogItem[]>([]);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<number, string>>({});

  const statusMap: Record<string, { label: string; tone: Tone }> = {
    open: { label: tr("مفتوحة", "Open"), tone: "info" },
    in_progress: { label: tr("قيد المعالجة", "In progress"), tone: "warning" },
    resolved: { label: tr("محلولة", "Resolved"), tone: "success" },
    closed: { label: tr("مغلقة", "Closed"), tone: "neutral" },
  };
  const priorityMap: Record<string, { label: string; tone: Tone }> = {
    low: { label: tr("منخفضة", "Low"), tone: "neutral" },
    medium: { label: tr("متوسطة", "Medium"), tone: "info" },
    high: { label: tr("عالية", "High"), tone: "warning" },
    urgent: { label: tr("عاجلة", "Urgent"), tone: "danger" },
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [tRes, aRes] = await Promise.all([apiRequest("/admin/support-tickets"), apiRequest("/admin/audit-health")]);
      if (tRes?.success) setTickets(tRes.data || []);
      if (aRes?.success && aRes.data) {
        setLogs(aRes.data.logs || []);
        setHealth(aRes.data.health || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleReply = async (id: number, status: string) => {
    try {
      const res = await apiRequest(`/admin/support-tickets/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status, admin_reply: replyText[id] || undefined }),
      });
      if (res?.success) {
        showToast(tr("تم تحديث التذكرة", "Ticket updated"), "success");
        setReplyText((prev) => ({ ...prev, [id]: "" }));
        await load();
      }
    } catch {
      showToast(tr("تعذر تحديث التذكرة", "Update failed"), "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("الدعم الفني والتدقيق", "Support & Audit")}
        subtitle={tr("تذاكر الجمعيات وسجل الإدارة وصحة الخادم", "Tenant tickets, admin activity and system health")}
        actions={
          <Button variant="secondary" size="icon" onClick={load} aria-label={tr("تحديث البيانات", "Refresh data")} title={tr("تحديث البيانات", "Refresh data")}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: "tickets", label: tr("تذاكر الدعم", "Tickets"), icon: LifeBuoy, count: tickets.length },
          { id: "audit", label: tr("السجل وصحة الخادم", "Audit & health"), icon: ShieldCheck },
        ]}
      />

      {tab === "tickets" &&
        (tickets.length === 0 ? (
          <EmptyState icon={LifeBuoy} title={tr("لا توجد تذاكر دعم", "No tickets")} description={tr("ستظهر هنا طلبات الدعم الواردة من الجمعيات.", "Incoming support requests appear here.")} />
        ) : (
          <div className="space-y-4">
            {tickets.map((t) => {
              const st = statusMap[t.status] || { label: t.status, tone: "neutral" as Tone };
              const pr = priorityMap[t.priority] || { label: t.priority, tone: "neutral" as Tone };
              return (
                <SurfaceCard key={t.id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span dir="ltr" className="font-mono text-xs font-bold text-brand">{t.ticket_number}</span>
                        <h3 className="text-sm font-bold text-ink">{t.subject}</h3>
                      </div>
                      <p className="text-xs text-ink-muted mt-1">{t.tenant?.ngo_name || tr("عام", "General")}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={pr.tone}>{pr.label}</Badge>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                  </div>
                  <p className="text-sm text-ink-soft leading-relaxed">{t.description}</p>
                  {t.admin_reply && (
                    <div className="p-3 rounded-control bg-success-soft text-sm text-success">
                      <strong>{tr("رد الإدارة: ", "Admin reply: ")}</strong>
                      {t.admin_reply}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={replyText[t.id] || ""}
                      onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                      aria-label={tr("رد الدعم الفني", "Reply")}
                      placeholder={tr("اكتب الرد", "Write a reply")}
                      className="flex-1"
                    />
                    <Button variant="accent" onClick={() => handleReply(t.id, "resolved")}>
                      <Send className="w-4 h-4" />
                      {tr("رد وإغلاق", "Reply & resolve")}
                    </Button>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        ))}

      {tab === "audit" && (
        <div className="space-y-6">
          {health && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <SurfaceCard>
                <p className="text-xs font-semibold text-ink-muted">{tr("البيئة", "Runtime")}</p>
                <p dir="ltr" className="text-sm font-bold font-mono text-ink mt-1 text-start">PHP {health.php_version}</p>
                <p dir="ltr" className="text-xs text-ink-muted font-mono mt-0.5 text-start">Laravel {health.laravel_version}</p>
              </SurfaceCard>
              <SurfaceCard>
                <p className="text-xs font-semibold text-ink-muted">{tr("البريد SMTP", "SMTP")}</p>
                <p className={`flex items-center gap-1.5 text-sm font-bold mt-1 ${health.smtp_configured ? "text-success" : "text-warning"}`}>
                  {health.smtp_configured ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  {health.smtp_configured ? tr("مهيأ وجاهز", "Configured") : tr("غير مكتمل", "Incomplete")}
                </p>
                {(health as any).last_smtp_test && (
                  <p className={`text-[11px] mt-1 ${(health as any).last_smtp_test.status === "success" ? "text-emerald-700" : "text-rose-700"}`}>
                    {(health as any).last_smtp_test.status === "success"
                      ? tr("آخر اختبار: ناجح", "Last test: OK")
                      : tr("آخر اختبار: فشل", "Last test: Failed")}{" "}
                    · {formatRiyadhDate((health as any).last_smtp_test.tested_at, isAr ? "ar-SA" : "en-US")}
                  </p>
                )}
              </SurfaceCard>
              <SurfaceCard>
                <p className="text-xs font-semibold text-ink-muted">{tr("طابور المهام", "Queue")}</p>
                <p className="text-sm font-bold text-ink mt-1 tabular-nums">
                  {health.pending_jobs} {tr("معلّقة", "pending")} · <span className="text-danger">{health.failed_jobs} {tr("فاشلة", "failed")}</span>
                </p>
              </SurfaceCard>
              <SurfaceCard>
                <p className="text-xs font-semibold text-ink-muted">{tr("المساحة المتاحة", "Free storage")}</p>
                <p dir="ltr" className="flex items-center gap-1.5 text-sm font-bold text-ink mt-1 tabular-nums">
                  <Server className="w-4 h-4 text-brand" />
                  {health.disk_free_gb} / {health.disk_total_gb} GB
                </p>
              </SurfaceCard>
            </div>
          )}

          {logs.length === 0 ? (
            <EmptyState icon={ScrollText} title={tr("لا توجد عمليات مسجلة", "No admin actions logged")} />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <h3 className="text-sm font-bold text-ink px-5 py-4 border-b border-line">{tr("سجل نشاط فريق الإدارة", "Admin activity log")}</h3>
              <div className="divide-y divide-line">
                {logs.map((l) => (
                  <div key={l.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                    <p className="text-ink">
                      <span className="font-semibold">{l.summary}</span>
                      <span className="text-xs text-ink-muted ms-2">{l.admin_name}</span>
                    </p>
                    <p dir="ltr" className="font-mono text-xs text-ink-muted">
                      {l.ip_address} · {formatRiyadhDateTime(l.created_at, isAr ? "ar-SA" : "en-US")}
                    </p>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          )}
        </div>
      )}
    </div>
  );
}
