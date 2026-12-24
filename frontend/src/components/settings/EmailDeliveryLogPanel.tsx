"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { formatArabicDateTime } from "../../lib/formatDate";
import { DataTable, type DataTableColumn, type DataTableFilter } from "../ui/DataTable";
import { Drawer } from "../ui/Drawer";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Eye, Mail, RefreshCw, Send } from "lucide-react";

interface EmailLogItem {
  id: number;
  recipient_email_masked: string;
  subject: string;
  purpose: string;
  status: "sent" | "failed";
  error_message: string | null;
  smtp_host: string | null;
  encryption: string | null;
  created_at: string;
}

const EMAIL_PURPOSE_LABELS: Record<string, string> = {
  beneficiary_otp: "رمز تحقق",
  entitlement_issued: "إشعار مستحق",
  pickup_confirmed: "تأكيد تسليم",
  invite: "دعوة موظف",
  smtp_test: "اختبار بريد",
  donor_thank_you: "شكر متبرع",
  notification: "إشعار",
};

export function EmailDeliveryLogPanel({ defaultTestEmail = "" }: { defaultTestEmail?: string }) {
  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [testEmail, setTestEmail] = useState(defaultTestEmail);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedLog, setSelectedLog] = useState<EmailLogItem | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ data?: EmailLogItem[] }>("/tenant/settings/email-logs");
      if (Array.isArray(res?.data)) setLogs(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleTest = async () => {
    if (!testEmail.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>("/tenant/settings/email-test", {
        method: "POST",
        body: JSON.stringify({ recipient_email: testEmail.trim() }),
      });
      setFeedback({ ok: true, text: res?.message || "تم إرسال رسالة الاختبار بنجاح." });
      await loadLogs();
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "فشل إرسال رسالة الاختبار عبر البريد الإلكتروني.",
      });
      await loadLogs();
    } finally {
      setBusy(false);
    }
  };

  const columns: DataTableColumn<EmailLogItem>[] = [
    {
      key: "recipient_email_masked",
      header: "البريد المستلم",
      sticky: "start",
      nowrap: true,
      sortable: true,
      sortValue: (r) => r.recipient_email_masked,
      mobileRole: "title",
      render: (r) => (
        <span dir="ltr" className="font-mono text-[11px] font-medium text-ink whitespace-nowrap">
          {r.recipient_email_masked}
        </span>
      ),
    },
    {
      key: "status",
      header: "الحالة",
      align: "center",
      nowrap: true,
      sortable: true,
      sortValue: (r) => r.status,
      mobileRole: "badge",
      render: (r) => (
        <Badge tone={r.status === "sent" ? "success" : "danger"}>
          {r.status === "sent" ? "تم الإرسال" : "فشل الإرسال"}
        </Badge>
      ),
    },
    {
      key: "subject",
      header: "الغرض والموضوع",
      sortable: true,
      sortValue: (r) => r.error_message || r.subject,
      mobileRole: "subtitle",
      render: (r) => {
        const text = r.status === "failed" && r.error_message ? r.error_message : r.subject;
        const purposeText = EMAIL_PURPOSE_LABELS[r.purpose] || r.purpose;
        return (
          <div className="max-w-[165px] xl:max-w-[230px] leading-tight">
            <span className="text-[10px] font-semibold text-brand block">{purposeText}</span>
            <span
              className={`block truncate ${r.status === "failed" ? "text-danger font-medium" : "text-ink-soft"}`}
              title={text}
            >
              {text}
            </span>
          </div>
        );
      },
    },
    {
      key: "created_at",
      header: "الوقت (الرياض)",
      align: "end",
      nowrap: true,
      sortable: true,
      sortValue: (r) => r.created_at,
      mobileRole: "field",
      mobileLabel: "الوقت",
      render: (r) => (
        <span dir="ltr" className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
          {formatArabicDateTime(r.created_at)}
        </span>
      ),
    },
  ];

  const filters: DataTableFilter<EmailLogItem>[] = [
    {
      key: "status",
      label: "كل الحالات",
      options: [
        { value: "sent", label: "مُرسل للخادم" },
        { value: "failed", label: "فشل الإرسال" },
      ],
      predicate: (r, val) => r.status === val,
    },
    {
      key: "purpose",
      label: "كل الأغراض",
      options: Object.entries(EMAIL_PURPOSE_LABELS).map(([value, label]) => ({ value, label })),
      predicate: (r, val) => r.purpose === val,
    },
  ];

  const sentCount = logs.filter((r) => r.status === "sent").length;
  const failedCount = logs.filter((r) => r.status === "failed").length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-brand shrink-0" />
            <h3 className="text-sm font-semibold text-ink">سجل إرسال البريد الإلكتروني</h3>
          </div>
          <p className="text-[11px] text-ink-muted">
            «مُرسل للخادم» يعني قبول خادم البريد للرسالة ولا يؤكد التسليم النهائي لصندوق المستلم.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="email"
            dir="ltr"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="name@example.com"
            className="flex-1 sm:w-52 min-h-[44px] sm:min-h-[36px] px-3 rounded-control border border-line bg-surface font-mono text-xs text-end"
          />
          <Button type="button" variant="secondary" size="sm" disabled={busy || !testEmail.trim()} onClick={handleTest} className="min-h-[44px] sm:min-h-[36px]">
            <Send className="w-3.5 h-3.5" />
            <span>اختبار إرسال</span>
          </Button>
          <Button type="button" variant="secondary" size="icon" onClick={loadLogs} aria-label="تحديث البيانات" className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px]">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge tone="info">مُرسل للخادم: {sentCount}</Badge>
        <Badge tone="neutral">مُسلّم (مؤكد): 0</Badge>
        <Badge tone="danger">فاشل: {failedCount}</Badge>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-control border text-xs font-medium ${
            feedback.ok
              ? "bg-success-soft border-success/25 text-success"
              : "bg-danger-soft border-danger/25 text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <DataTable<EmailLogItem>
        data={logs}
        columns={columns}
        getRowId={(r) => r.id}
        loading={loading}
        isAr
        searchable
        searchPlaceholder="بحث بالبريد أو الموضوع أو سبب الفشل..."
        searchFilter={(r, q) =>
          r.recipient_email_masked.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          (r.error_message || "").toLowerCase().includes(q)
        }
        filters={filters}
        defaultSort={{ key: "created_at", dir: "desc" }}
        pageSize={15}
        onRowClick={(r) => setSelectedLog(r)}
        renderRowActions={(r) => ({
          primary: {
            id: "details",
            label: "التفاصيل",
            icon: <Eye className="w-3.5 h-3.5" />,
            onClick: () => setSelectedLog(r),
          },
        })}
      />

      <Drawer
        open={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        title="تفاصيل محاولة إرسال البريد"
        description={selectedLog?.recipient_email_masked}
      >
        {selectedLog && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-card bg-surface-muted border border-line">
              <div>
                <span className="text-ink-muted block">البريد المستلم</span>
                <span dir="ltr" className="font-mono font-semibold text-ink">{selectedLog.recipient_email_masked}</span>
              </div>
              <div>
                <span className="text-ink-muted block">الحالة</span>
                <Badge tone={selectedLog.status === "sent" ? "success" : "danger"} className="mt-0.5">
                  {selectedLog.status === "sent" ? "تم الإرسال" : "فشل الإرسال"}
                </Badge>
              </div>
              <div>
                <span className="text-ink-muted block">الغرض</span>
                <span className="font-semibold text-ink">{EMAIL_PURPOSE_LABELS[selectedLog.purpose] || selectedLog.purpose}</span>
              </div>
              <div>
                <span className="text-ink-muted block">الوقت (الرياض)</span>
                <span className="font-mono text-ink">{formatArabicDateTime(selectedLog.created_at)}</span>
              </div>
              <div>
                <span className="text-ink-muted block">خادم البريد</span>
                <span dir="ltr" className="font-mono text-ink">{selectedLog.smtp_host || "—"}</span>
              </div>
              <div>
                <span className="text-ink-muted block">التشفير</span>
                <span dir="ltr" className="font-mono text-ink uppercase">{selectedLog.encryption || "—"}</span>
              </div>
            </div>
            <div className="p-3.5 rounded-card border border-line bg-surface space-y-1">
              <span className="text-ink-muted block">الموضوع</span>
              <p className="font-semibold text-ink leading-relaxed">{selectedLog.subject}</p>
            </div>
            {selectedLog.error_message && (
              <div className="p-3.5 rounded-card border border-danger/30 bg-danger-soft text-danger space-y-1">
                <span className="font-semibold block">سبب الفشل</span>
                <p className="leading-relaxed">{selectedLog.error_message}</p>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
