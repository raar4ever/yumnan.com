"use client";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { Users, CheckCircle2 } from "lucide-react";

export function PublicVolunteerCard({ tenantId, isAr }: { tenantId: number; isAr: boolean }) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", skills: "" });
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setDoneMsg(null);
    setErrMsg(null);
    try {
      const res = await apiRequest<{ message?: string }>("/public/volunteer-register", {
        method: "POST",
        body: JSON.stringify({
          tenant_id: tenantId,
          full_name: form.full_name,
          phone: form.phone,
          email: form.email || null,
          skills: form.skills || null,
        }),
      });
      setDoneMsg(res?.message || tr("تم تسجيل طلب التطوع بنجاح.", "Volunteer registration submitted."));
      setForm({ full_name: "", phone: "", email: "", skills: "" });
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : tr("تعذّر إرسال الطلب.", "Submission failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-zinc-900">
              {tr("التسجيل كمتطوع في الجمعية", "Register as a Volunteer")}
            </h3>
            <p className="text-xs text-zinc-500">
              {tr("انضم لفريق التطوع الميداني والإداري وساهم في الأثر المجتمعي.", "Join our volunteering team and contribute to community impact.")}
            </p>
          </div>
        </div>

        {doneMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{doneMsg}</span>
          </div>
        )}
        {errMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {errMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            placeholder={tr("الاسم الكامل *", "Full Name *")}
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="h-10 px-3 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-emerald-600"
          />
          <input
            type="tel"
            required
            dir="ltr"
            placeholder="05XXXXXXXX"
            value={form.phone}
            maxLength={10}
            inputMode="numeric"
            pattern="05[0-9]{8}"
            onChange={(e) => setForm({ ...form, phone: sanitizeSaudiPhone(e.target.value) })}
            className="h-10 px-3 rounded-xl border border-zinc-200 text-xs font-mono text-zinc-900 focus:outline-none focus:border-emerald-600"
          />
          <input
            type="email"
            dir="ltr"
            placeholder={tr("البريد الإلكتروني", "Email")}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="h-10 px-3 rounded-xl border border-zinc-200 text-xs font-mono text-zinc-900 focus:outline-none focus:border-emerald-600"
          />
          <input
            type="text"
            placeholder={tr("مجال التطوع أو المهارات", "Skills / Area")}
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
            className="h-10 px-3 rounded-xl border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-emerald-600"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? tr("جاري الإرسال...", "Sending...") : tr("تسجيل متطوع", "Submit")}
          </button>
        </form>
      </div>
    </section>
  );
}
