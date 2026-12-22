"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { useToast } from "../ui/ToastProvider";
import { Megaphone, Send, RefreshCw, Power } from "lucide-react";

export function BroadcastsView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { showToast } = useToast();

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [form, setForm] = useState({
    title: "",
    message: "",
    channel: "in_app",
    target_audience: "all",
    severity: "info",
  });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/broadcasts");
      if (res?.success && Array.isArray(res.data)) {
        setItems(res.data);
      }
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
      const res = await apiRequest("/admin/broadcasts", {
        method: "POST",
        body: JSON.stringify(form),
      });
      if (!res?.success) throw new Error(res?.message || "Failed");
      showToast(isAr ? "تم إرسال التعميم الجماعي بنجاح" : "Broadcast sent", "success");
      setForm({ title: "", message: "", channel: "in_app", target_audience: "all", severity: "info" });
      await load();
    } catch (err: any) {
      showToast(err?.message || "Error", "error");
    } finally {
      setSending(false);
    }
  };

  const handleToggle = async (id: number) => {
    await apiRequest(`/admin/broadcasts/${id}/toggle`, { method: "PUT" });
    await load();
  };

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-white text-xs text-zinc-900 focus:outline-none focus:border-[#1A365D]";

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "التعميمات والإشعارات الجماعية" : "Broadcasts & Announcements"}
        subtitle={
          isAr
            ? "إرسال تنبيهات داخلية أو رسائل بريد جماعية لمديري الجمعيات والأوقاف المشتركة."
            : "Publish in-app banners or email announcements to subscribed organizations."
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SurfaceCard>
          <h3 className="text-sm font-bold text-zinc-900 mb-4 flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#1A365D]" />
            <span>{isAr ? "تعميم جديد" : "New Broadcast"}</span>
          </h3>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">{isAr ? "عنوان التعميم" : "Title"}</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">{isAr ? "نص الرسالة" : "Message"}</label>
              <textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">{isAr ? "قناة الإرسال" : "Channel"}</label>
                <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className={inputClass}>
                  <option value="in_app">{isAr ? "داخل المنصة" : "In-App"}</option>
                  <option value="email">{isAr ? "بريد إلكتروني" : "Email"}</option>
                  <option value="both">{isAr ? "كلاهما" : "Both"}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">{isAr ? "الفئة المستهدفة" : "Audience"}</label>
                <select value={form.target_audience} onChange={(e) => setForm({ ...form, target_audience: e.target.value })} className={inputClass}>
                  <option value="all">{isAr ? "جميع الجمعيات" : "All Tenants"}</option>
                  <option value="active">{isAr ? "النشطة فقط" : "Active Only"}</option>
                  <option value="expiring_soon">{isAr ? "تنتهي قريباً" : "Expiring Soon"}</option>
                </select>
              </div>
            </div>
            <button type="submit" disabled={sending} className="w-full py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-2">
              {sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{isAr ? "إرسال التعميم الآن" : "Send Broadcast"}</span>
            </button>
          </form>
        </SurfaceCard>

        <div className="lg:col-span-2">
          <SurfaceCard>
            <h3 className="text-sm font-bold text-zinc-900 mb-4">{isAr ? "سجل التعميمات المرسلة" : "Broadcast History"}</h3>
            {loading ? (
              <div className="py-10 flex justify-center"><RefreshCw className="w-6 h-6 animate-spin text-[#1A365D]" /></div>
            ) : items.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-400">{isAr ? "لم تُرسل تعميمات بعد." : "No broadcasts sent yet."}</div>
            ) : (
              <div className="space-y-3">
                {items.map((b) => (
                  <div key={b.id} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-zinc-900">{b.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-zinc-200 text-[10px] font-bold text-zinc-600">{b.channel}</span>
                        <span className="text-[10px] text-emerald-700 font-bold">{b.recipients_count} {isAr ? "جمعية" : "orgs"}</span>
                      </div>
                      <p className="text-xs text-zinc-600 leading-relaxed">{b.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle(b.id)}
                      className={`p-2 rounded-lg border text-xs cursor-pointer shrink-0 ${
                        b.is_active ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-white border-zinc-200 text-zinc-400"
                      }`}
                      title={b.is_active ? "Active" : "Hidden"}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
