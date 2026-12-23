"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { formatArabicDateTime } from "../../lib/formatDate";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Mail, RefreshCw, Send } from "lucide-react";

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
  beneficiary_otp: "رمز تحقق المستفيد (OTP)",
  entitlement_issued: "إشعار مستحق استلام",
  pickup_confirmed: "تأكيد تسليم مستحق",
  invite: "دعوة موظف",
  smtp_test: "رسالة اختبار",
  donor_thank_you: "شكر متبرع",
  notification: "إشعار",
};

export function EmailDeliveryLogPanel({ defaultTestEmail = "" }: { defaultTestEmail?: string }) {
  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [testEmail, setTestEmail] = useState(defaultTestEmail);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
        <div className="flex items-center gap-2.5">
          <Mail className="w-5 h-5 text-brand shrink-0" />
          <div>
            <h3 className="text-sm font-semibold text-ink">سجل تسليم البريد الإلكتروني ({logs.length})</h3>
            <p className="text-xs text-ink-muted mt-0.5">
              توثيق فعلي لرموز التحقق (OTP) وإشعارات المستفيدين ودعوات الموظفين بتوقيت الرياض
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="email"
            dir="ltr"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-48 px-2.5 py-1.5 rounded-control border border-line bg-surface font-mono text-xs text-end"
          />
          <Button type="button" variant="secondary" size="sm" disabled={busy || !testEmail.trim()} onClick={handleTest}>
            <Send className="w-3.5 h-3.5" />
            <span>اختبار إرسال</span>
          </Button>
          <Button type="button" variant="secondary" size="icon" onClick={loadLogs} aria-label="تحديث">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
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

      {logs.length === 0 ? (
        <p className="text-xs text-ink-muted py-6 text-center">لا توجد محاولات إرسال بريد إلكتروني مسجلة بعد.</p>
      ) : (
        <div className="overflow-x-auto border border-line rounded-control">
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-ink-muted">
                <th className="py-2.5 px-3 text-start">البريد المستلم</th>
                <th className="py-2.5 px-3 text-start">الغرض</th>
                <th className="py-2.5 px-3 text-start">الحالة</th>
                <th className="py-2.5 px-3 text-start">الموضوع / سبب الفشل</th>
                <th className="py-2.5 px-3 text-end">الوقت (الرياض)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 px-3 font-mono" dir="ltr">{row.recipient_email_masked}</td>
                  <td className="py-2.5 px-3 text-ink-soft">{EMAIL_PURPOSE_LABELS[row.purpose] || row.purpose}</td>
                  <td className="py-2.5 px-3">
                    <Badge tone={row.status === "sent" ? "success" : "danger"}>
                      {row.status === "sent" ? "تم الإرسال" : "فشل الإرسال"}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-3 text-ink-muted max-w-sm truncate" title={row.error_message || row.subject}>
                    {row.status === "failed" && row.error_message ? row.error_message : row.subject}
                  </td>
                  <td className="py-2.5 px-3 text-end font-mono text-ink-muted whitespace-nowrap">
                    {formatArabicDateTime(row.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SurfaceCard>
  );
}
