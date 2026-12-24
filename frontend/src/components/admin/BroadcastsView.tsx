"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { useToast } from "../ui/ToastProvider";
import { Megaphone, Send, RefreshCw, Plus, Eye, EyeOff, Building2 } from "lucide-react";

interface BroadcastItem {
  id: number;
  title: string;
  message: string;
  channel: string;
  recipients_count: number;
  is_active: boolean;
}

const EMPTY_FORM = { title: "", message: "", channel: "in_app", target_audience: "all", severity: "info" };

export function BroadcastsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { showToast } = useToast();

  const [items, setItems] = useState<BroadcastItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const channelLabel: Record<string, string> = {
    in_app: tr("داخل المنصة", "In-app"),
    email: tr("بريد إلكتروني", "Email"),
    both: tr("منصة وبريد", "In-app + email"),
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/broadcasts");
      if (res?.success && Array.isArray(res.data)) setItems(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSending(true);
      const res = await apiRequest("/admin/broadcasts", { method: "POST", body: JSON.stringify(form) });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(tr("تم إرسال التعميم", "Broadcast sent"), "success");
      setForm(EMPTY_FORM);
      setOpen(false);
      await load();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    } finally {
      setSending(false);
    }
  };

  const handleToggle = async (id: number) => {
    await apiRequest(`/admin/broadcasts/${id}/toggle`, { method: "PUT" });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("التعميمات", "Broadcasts")}
        subtitle={tr("تنبيهات داخلية ورسائل بريدية لمديري الجمعيات", "In-app banners and emails to organizations")}
        actions={
          <>
            <Button variant="secondary" size="icon" onClick={load} aria-label={tr("تحديث البيانات", "Refresh data")} title={tr("تحديث البيانات", "Refresh data")}>
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Button onClick={() => setOpen(true)}>
              <Plus className="w-4 h-4" />
              {tr("تعميم جديد", "New broadcast")}
            </Button>
          </>
        }
      />

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={tr("لم تُرسل تعميمات بعد", "No broadcasts yet")}
          description={tr("أرسل أول تعميم لجميع الجمعيات أو لفئة محددة.", "Send your first announcement.")}
          action={<Button onClick={() => setOpen(true)}><Plus className="w-4 h-4" />{tr("تعميم جديد", "New broadcast")}</Button>}
        />
      ) : (
        <div className="space-y-3">
          {items.map((b) => (
            <SurfaceCard key={b.id} className={`flex items-start justify-between gap-4 ${b.is_active ? "" : "opacity-70"}`}>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-ink">{b.title}</h3>
                  <Badge tone="brand">{channelLabel[b.channel] || b.channel}</Badge>
                  <Badge tone={b.is_active ? "success" : "neutral"}>{b.is_active ? tr("ظاهر", "Visible") : tr("مخفي", "Hidden")}</Badge>
                </div>
                <p className="text-sm text-ink-soft leading-relaxed">{b.message}</p>
                <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                  <Building2 className="w-3.5 h-3.5" />
                  {tr(`${b.recipients_count} جمعية`, `${b.recipients_count} organizations`)}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => handleToggle(b.id)} className="shrink-0">
                {b.is_active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {b.is_active ? tr("إخفاء", "Hide") : tr("إظهار", "Show")}
              </Button>
            </SurfaceCard>
          ))}
        </div>
      )}

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={tr("تعميم جديد", "New broadcast")}
        footer={
          <div className="flex gap-2">
            <Button type="submit" form="broadcast-form" disabled={sending} className="flex-1">
              {sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {tr("إرسال", "Send")}
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>{tr("إلغاء", "Cancel")}</Button>
          </div>
        }
      >
        <form id="broadcast-form" onSubmit={handleSubmit} className="space-y-4">
          <Field label={tr("العنوان", "Title")} required>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label={tr("نص الرسالة", "Message")} required>
            <Textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tr("القناة", "Channel")}>
              <Select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
                <option value="in_app">{channelLabel.in_app}</option>
                <option value="email">{channelLabel.email}</option>
                <option value="both">{channelLabel.both}</option>
              </Select>
            </Field>
            <Field label={tr("الفئة المستهدفة", "Audience")}>
              <Select value={form.target_audience} onChange={(e) => setForm({ ...form, target_audience: e.target.value })}>
                <option value="all">{tr("جميع الجمعيات", "All")}</option>
                <option value="active">{tr("النشطة فقط", "Active only")}</option>
                <option value="expiring_soon">{tr("تنتهي قريباً", "Expiring soon")}</option>
              </Select>
            </Field>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
