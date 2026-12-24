"use client";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { Users, CheckCircle2 } from "lucide-react";

export function PublicVolunteerCard({ tenantId, isAr }: { tenantId: number; isAr: boolean }) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", skills: "" });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!privacyAccepted) {
      setErrMsg(tr("يرجى الموافقة على سياسة الخصوصية قبل الإرسال.", "Please accept the privacy policy before submitting."));
      return;
    }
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
      setPrivacyAccepted(false);
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : tr("تعذّر إرسال الطلب.", "Submission failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="pt-6 border-t border-[#E7E2D8]">
      <div className="bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F5F1E8] text-[#102A43] border border-[#E5DEC9] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#102A43]">
              {tr("التسجيل كمتطوع في الجمعية", "Register as a Volunteer")}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {tr("سجّل بياناتك للمشاركة في الفرص التطوعية الميدانية والإدارية.", "Join our field and administrative volunteering opportunities.")}
            </p>
          </div>
        </div>

        {doneMsg && (
          <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D9CCA8] text-[#102A43] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#8F6B24] shrink-0" />
            <span>{doneMsg}</span>
          </div>
        )}
        {errMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {errMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#102A43] mb-1">
                {tr("الاسم الكامل", "Full Name")} <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-xs text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#102A43] mb-1">
                {tr("رقم الجوال", "Phone")} <span className="text-rose-600">*</span>
              </label>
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
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-xs tabular-nums text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#102A43] mb-1">
                {tr("البريد الإلكتروني", "Email")}
              </label>
              <input
                type="email"
                dir="ltr"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-xs text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#102A43] mb-1">
                {tr("مجال التطوع أو المهارات", "Skills / Area")}
              </label>
              <input
                type="text"
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-xs text-[#102A43] focus:outline-none focus:border-[#102A43] focus:bg-white transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <label className="flex items-start gap-2.5 text-xs text-zinc-600 cursor-pointer select-none">
              <input
                type="checkbox"
                required
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-0.5 rounded accent-[#102A43] border-zinc-300"
              />
              <span>
                {isAr ? (
                  <>
                    أوافق على حفظ واستخدام بيانات التواصل والمهارات لتنسيق الفرص التطوعية وفق{" "}
                    <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                      سياسة الخصوصية
                    </a>
                    . <span className="text-rose-600">*</span>
                  </>
                ) : (
                  <>
                    I consent to storing my contact details and skills for volunteer coordination under the{" "}
                    <a href="/privacy" target="_blank" rel="noreferrer" className="font-bold text-[#102A43] underline">
                      Privacy Policy
                    </a>
                    . <span className="text-rose-600">*</span>
                  </>
                )}
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 rounded-xl bg-[#102A43] hover:bg-[#1B3A5C] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              {submitting ? tr("جاري الإرسال...", "Sending...") : tr("تسجيل متطوع", "Submit")}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
