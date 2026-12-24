"use client";

import React from "react";
import Link from "next/link";
import { BrandLogo } from "../../components/ui/BrandLogo";
import { useLanguage } from "../../context/LanguageContext";
import { Globe } from "lucide-react";

export default function TermsPage() {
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
            {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
          </h1>
          <p className="text-sm text-[#DCE6F0] leading-relaxed">
            {isAr
              ? "تنظّم هذه الشروط استخدام الموقع الإلكتروني ومنصة يُمنان المقدّمة من شركة فلك القوت (الرقم الموحد: 7055666817)."
              : "These terms govern the use of the Yumnan website and platform provided by Falak Al-Qoot Company (Unified No.: 7055666817)."}
          </p>
        </div>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "1. التبرعات وطلبات المساعدة عبر بوابات الجمعيات" : "1. Donations & Aid Applications via Organization Portals"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr
              ? "تُدار كل بوابة جمعية أو وقف بشكل مستقل من قِبل الجهة المالكة للحساب. في وضع التجربة لا تُخصم أي مبالغ مالية حقيقية ولا تُعد العمليات تبرعات فعلية."
              : "Each nonprofit or endowment portal is managed independently by the account-holding organization. In Test Mode, no real payments are charged and submissions do not constitute live financial transactions."}
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "2. طبيعة طلب التفعيل" : "2. Onboarding Requests"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr
              ? "إرسال نموذج طلب التفعيل عبر الموقع هو طلب تواصل مبدئي لفهم احتياج الجمعية أو الوقف ومناقشة نطاق التشغيل والتكلفة، ولا يُنشئ أي التزام مالي أو تعاقدي إلا بعد توقيع اتفاقية الاشتراك."
              : "Submitting an onboarding request is an initial inquiry to discuss your organization's operational scope and pricing, and creates no financial or contractual obligation until a subscription agreement is signed."}
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "3. ملكية البيانات" : "3. Data Ownership"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr
              ? "تبقى جميع السجلات المالية والإدارية وبيانات المستفيدين والأوقاف المُدخلة داخل حساب كل جمعية أو وقف ملكاً خالصاً للمنظمة."
              : "All financial, administrative, beneficiary, and endowment records entered into an organization's account remain the exclusive property of that organization."}
          </p>
        </section>

        <section className="space-y-3 bg-white rounded-2xl border border-[#E7E2D8] p-6 sm:p-8 shadow-xs">
          <h2 className="text-base font-bold text-[#102A43]">
            {isAr ? "4. التواصل والدعم" : "4. Contact & Support"}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {isAr ? (
              <>
                للاستفسارات التعاقدية أو التقنية، يرجى التواصل عبر{" "}
                <a href="mailto:info@yumnan.com" className="font-bold text-[#102A43] underline">
                  info@yumnan.com
                </a>{" "}
                — المملكة العربية السعودية.
              </>
            ) : (
              <>
                For contractual or technical inquiries, please contact{" "}
                <a href="mailto:info@yumnan.com" className="font-bold text-[#102A43] underline">
                  info@yumnan.com
                </a>{" "}
                — Kingdom of Saudi Arabia.
              </>
            )}
          </p>
        </section>
      </main>

      <footer className="bg-white border-t border-[#E7E2D8] py-6 mt-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
          <span>{isAr ? "© 2026 يُمنان — شركة فلك القوت" : "© 2026 Yumnan — Falak Al-Qoot"}</span>
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/privacy" className="hover:text-[#102A43] transition-colors">
              {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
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
