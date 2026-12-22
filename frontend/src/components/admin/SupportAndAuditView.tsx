"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { useToast } from "../ui/ToastProvider";
import {
  LifeBuoy,
  ShieldCheck,
  Server,
  RefreshCw,
  Send,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export function SupportAndAuditView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { showToast } = useToast();

  const [tab, setTab] = useState<"tickets" | "audit">("tickets");
  const [tickets, setTickets] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [tRes, aRes] = await Promise.all([
        apiRequest("/admin/support-tickets"),
        apiRequest("/admin/audit-health"),
      ]);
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
        showToast(isAr ? "تم تحديث التذكرة بنجاح" : "Ticket updated", "success");
        setReplyText((prev) => ({ ...prev, [id]: "" }));
        await load();
      }
    } catch {
      showToast(isAr ? "تعذر تحديث التذكرة" : "Update failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "الدعم الفني وسجل عمليات الإدارة" : "Support Tickets & Admin Audit"}
        subtitle={
          isAr
            ? "متابعة تذاكر الجمعيات المشتركة، سجل رقابة فريق إدارة المنصة، وصحة الخادم."
            : "Resolve tenant support tickets, review Super Admin audit trail, and inspect system health."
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

      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white rounded-2xl border border-zinc-200/80 shadow-2xs">
        <button
          type="button"
          onClick={() => setTab("tickets")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "tickets" ? "bg-[#1A365D] text-white" : "text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          <LifeBuoy className="w-3.5 h-3.5" />
          <span>{isAr ? `تذاكر الدعم (${tickets.length})` : `Support Tickets (${tickets.length})`}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("audit")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === "audit" ? "bg-[#1A365D] text-white" : "text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isAr ? "سجل الإدارة وصحة الخادم" : "Admin Audit & Health"}</span>
        </button>
      </div>

      {tab === "tickets" && (
        <SurfaceCard>
          {tickets.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-400">
              {isAr ? "لا توجد تذاكر دعم فني حالياً." : "No support tickets right now."}
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((t) => (
                <div key={t.id} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-[#1A365D] me-2">{t.ticket_number}</span>
                      <span className="text-xs font-bold text-zinc-900">{t.subject}</span>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {t.tenant?.ngo_name || (isAr ? "عام" : "General")} • {t.priority}
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-zinc-200 text-[11px] font-bold text-zinc-700">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-700">{t.description}</p>
                  {t.admin_reply && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      <strong>{isAr ? "رد الإدارة:" : "Admin Reply:"}</strong> {t.admin_reply}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={replyText[t.id] || ""}
                      onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                      placeholder={isAr ? "اكتب رد الدعم الفني..." : "Write a reply..."}
                      className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleReply(t.id, "resolved")}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isAr ? "رد وإغلاق" : "Reply & Resolve"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      )}

      {tab === "audit" && (
        <div className="space-y-6">
          {health && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <SurfaceCard>
                <div className="text-[11px] text-zinc-500 font-semibold">{isAr ? "البيئة والإصدار" : "Runtime"}</div>
                <div className="text-sm font-black font-mono text-zinc-900 mt-1">PHP {health.php_version}</div>
                <div className="text-[11px] text-emerald-700 font-mono mt-0.5">Laravel {health.laravel_version}</div>
              </SurfaceCard>
              <SurfaceCard>
                <div className="text-[11px] text-zinc-500 font-semibold">{isAr ? "حالة البريد SMTP" : "SMTP Status"}</div>
                <div className="flex items-center gap-1.5 text-sm font-black mt-1">
                  {health.smtp_configured ? (
                    <><CheckCircle2 className="w-4 h-4 text-emerald-600" /><span className="text-emerald-700">{isAr ? "مهيأ" : "Configured"}</span></>
                  ) : (
                    <><AlertCircle className="w-4 h-4 text-amber-600" /><span className="text-amber-700">{isAr ? "بانتظار كلمة المرور" : "Needs Password"}</span></>
                  )}
                </div>
              </SurfaceCard>
              <SurfaceCard>
                <div className="text-[11px] text-zinc-500 font-semibold">{isAr ? "طابور المهام (Queue)" : "Queue Jobs"}</div>
                <div className="text-sm font-black font-mono text-zinc-900 mt-1">
                  {health.pending_jobs} / <span className="text-rose-600">{health.failed_jobs} failed</span>
                </div>
              </SurfaceCard>
              <SurfaceCard>
                <div className="text-[11px] text-zinc-500 font-semibold">{isAr ? "المساحة المتاحة" : "Free Storage"}</div>
                <div className="text-sm font-black font-mono text-zinc-900 mt-1 flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-[#1A365D]" />
                  <span>{health.disk_free_gb} / {health.disk_total_gb} GB</span>
                </div>
              </SurfaceCard>
            </div>
          )}

          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-4">{isAr ? "سجل نشاط فريق إدارة المنصة" : "Super Admin Activity Log"}</h3>
            {logs.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-400">{isAr ? "لا توجد عمليات مسجلة بعد." : "No admin actions logged yet."}</div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {logs.map((l) => (
                  <div key={l.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-zinc-900">{l.summary}</span>
                      <span className="text-[11px] text-zinc-500 ms-2">({l.admin_name})</span>
                    </div>
                    <div className="font-mono text-[11px] text-zinc-400" dir="ltr">
                      {l.ip_address} • {new Date(l.created_at).toLocaleString(isAr ? "ar-SA" : "en-US")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}
