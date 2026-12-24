"use client";

import React from "react";
import Link from "next/link";
import { BrandLogo } from "../../components/ui/BrandLogo";
import { useLanguage } from "../../context/LanguageContext";
import { Globe } from "lucide-react";

export default function PrivacyPage() {
  const { locale, toggleLocale } = useLanguage();
  const isAr = locale === "ar";

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-ink flex flex-col font-sans">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center">
            <BrandLogo variant="wordmark" size="md" />
          </Link>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E2DDD2] bg-[#FAF9F6] hover:bg-[#F1EDE5] text-xs font-bold text-[#102A43] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#8F6B24]" />
              <span>{isAr ? "EN" : "العربية"}</span>
            </button>
            <Link
              href="/"
              className="text-xs sm:text-sm font-bold text-[#102A43] hover:text-[#8F6B24] transition-colors"
            >
              {isAr ? "العودة للرئيسية" : "Back to Home"}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-12 space-y-6">
        <div className="bg-[#102A43] text-white rounded-3xl p-6 sm:p-8 border border-[#C8A45D]/25 shadow-xs space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            {isAr ? "سياسة الخصوصية وحماية البيانات" : "Privacy & Data Protection Policy"}
          </h1>
          <p className="text-sm text-[#DCE6F0] leading-relaxed">
            {isAr
              ? "تلتزم منصة يُمنان (إحدى مبادرات شركة فلك القوت — الرقم الموحد: 7055666817) بحماية خصوصية بيانات الجمعيات الأهلية والأوقاف والمستفيدين وطالبي المساعدة والمتبرعين والمتطوعين."
              : "Yumnan (an initiative of Falak Al-Qoot Company — Unified No.: 7055666817) is committed to protecting the privacy of nonprofits, endowments, beneficiaries, aid applicants, donors, and volunteers."}
          </p>
        </div>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "1. بيانات طالبي المساعدة والمستفيدين" : "1. Aid Applicants & Beneficiaries Data"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr
              ? "عند تقديم طلب مساعدة أو تسجيل ملف مستفيد عبر بوابة أي جمعية، تُجمع البيانات اللازمة لدراسة الاستحقاق وتقديم الدعم فقط، وتشمل:"
              : "When submitting an aid application or beneficiary registration through an organization's portal, we collect only the information required to assess eligibility and deliver support:"}
          </p>
          <ul className="list-disc ps-5 space-y-1.5 text-sm text-zinc-600 leading-relaxed">
            <li>
              {isAr
                ? "بيانات التعريف والتواصل: الاسم الكامل، رقم الهوية الوطنية أو الإقامة، رقم الجوال، البريد الإلكتروني، والعنوان وموقع السكن."
                : "Identification & contact: full name, National ID / Iqama number, mobile number, email, and residential address/location."}
            </li>
            <li>
              {isAr
                ? "البيانات الاجتماعية والمالية: الحالة الاجتماعية، عدد أفراد الأسرة، الدخل الشهري، المصروفات الشهرية، حالة السكن، والضمان الاجتماعي."
                : "Social & financial: marital status, household size, monthly income, monthly expenses, housing status, and social security status."}
            </li>
            <li>
              {isAr
                ? "البيانات الصحية والمرفقات: التقارير الطبية أو المستندات الثبوتية التي يرفعها مقدم الطلب لدعم طلبه."
                : "Health & supporting documents: medical reports or official attachments uploaded by the applicant to support their request."}
            </li>
          </ul>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr
              ? "تُستخدم هذه البيانات حصراً لدراسة الأهلية وصرف المساعدات وتوثيق التسليم من قِبل الموظفين المخوّلين في الجمعية المعنية فقط، وتُخفى أرقام الهوية والجوال جزئياً في الشاشات العامة وسجلات العرض."
              : "This data is used strictly by authorized staff of the relevant organization for eligibility review, aid disbursement, and delivery verification. National IDs and mobile numbers are partially masked in list views and never exposed publicly."}
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "2. بيانات المتبرعين والمتطوعين" : "2. Donors & Volunteers Data"}
          </h2>
          <ul className="list-disc ps-5 space-y-1.5 text-sm text-zinc-600 leading-relaxed">
            <li>
              {isAr ? (
                <><strong>المتبرعون:</strong> تُستخدم بيانات الاسم ورقم الجوال (عند إدخالها) لإصدار سندات القبض وإيصالات التبرع وبطاقات الإهداء.</>
              ) : (
                <><strong>Donors:</strong> Name and mobile number (when provided) are used solely to issue donation receipts and gift cards.</>
              )}
            </li>
            <li>
              {isAr ? (
                <><strong>المتطوعون:</strong> تُستخدم بيانات التواصل والمهارات لتنسيق الفرص التطوعية وتسجيل ساعات الحضور لدى الجمعية المعنية فقط.</>
              ) : (
                <><strong>Volunteers:</strong> Contact details and skills are used solely to coordinate volunteering opportunities and log attendance hours with the relevant organization.</>
              )}
            </li>
          </ul>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "3. بيانات المنظمات عند طلب التفعيل" : "3. Organization Onboarding Requests"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr
              ? "عند إرسال نموذج طلب التفعيل أو التواصل، نجمع فقط البيانات اللازمة للتواصل مع منظمتك وتجهيز العرض المناسب. لا نبيع أي بيانات ولا نشاركها مع جهات تسويقية خارجية."
              : "When submitting an activation or contact request, we collect only the details needed to contact your organization and prepare your onboarding plan. We never sell or share data with external marketing parties."}
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "4. حماية البيانات وصلاحيات الوصول" : "4. Data Security & Access Controls"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr
              ? "تُفصل بيانات كل جمعية أو وقف على مستوى الحساب والصلاحيات بحيث لا يطّلع عليها سوى المستخدمين المخوّلين داخل الجهة المعنية، مع تشفير اتصالات HTTPS وحماية جلسات الدخول."
              : "Each organization's records are separated by account and role-based permissions so only authorized staff within that organization can access them, protected by HTTPS encryption and authenticated sessions."}
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "5. حقوق أصحاب البيانات والتواصل" : "5. Data Subject Rights & Contact"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr ? (
              <>
                يحق لصاحب البيانات طلب الاطلاع على بياناته أو تصحيحها أو حذفها بالتواصل مع الجمعية المعنية أو معنا عبر البريد:{" "}
                <a href="mailto:info@yumnan.com" className="font-bold text-[#102A43] underline">
                  info@yumnan.com
                </a>{" "}
                أو واتساب{" "}
                <a href="https://wa.me/966510018156" className="font-bold text-[#102A43] underline" dir="ltr">
                  +966 51 001 8156
                </a>
                .
              </>
            ) : (
              <>
                Data subjects may request access, correction, or deletion of their personal data by contacting the relevant organization or emailing us at{" "}
                <a href="mailto:info@yumnan.com" className="font-bold text-[#102A43] underline">
                  info@yumnan.com
                </a>{" "}
                or via WhatsApp at{" "}
                <a href="https://wa.me/966510018156" className="font-bold text-[#102A43] underline" dir="ltr">
                  +966 51 001 8156
                </a>
                .
              </>
            )}
          </p>
        </section>
      </main>

      <footer className="bg-white border-t border-[#E7E2D8] py-6 mt-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
          <span>{isAr ? "© 2026 يُمنان — شركة فلك القوت" : "© 2026 Yumnan — Falak Al-Qoot"}</span>
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/terms" className="hover:text-[#102A43] transition-colors">
              {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
            </Link>
            <Link href="/" className="hover:text-[#102A43] transition-colors">
              {isAr ? "الرئيسية" : "Home"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
