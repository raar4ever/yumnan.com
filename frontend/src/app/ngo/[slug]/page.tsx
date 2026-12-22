"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PublicPortalView } from "../../../components/public/PublicPortalView";
import { useLanguage } from "../../../context/LanguageContext";
import { useAuth } from "../../../context/AuthContext";
import { AlertTriangle, ArrowUpLeft, ArrowUpRight, Globe } from "lucide-react";

function PublicNgoContent() {
  const params = useParams();
  const router = useRouter();
  const { locale, toggleLocale } = useLanguage();
  const { user } = useAuth();
  const isAr = locale === "ar";
  const DiagArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  const slug = Array.isArray(params?.slug) ? params.slug[0] : (params?.slug || "1");
  const isDemo = slug === "yumnan-demo" || slug.startsWith("demo");

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col overflow-x-clip">
      {/* Unified Frosted Platform Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-zinc-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#1A365D] text-white flex items-center justify-center font-black text-base shadow-xs">
              ي
            </div>
            <div className="flex flex-col">
              <span className="text-base font-black text-[#0F172A] leading-none">
                {isAr ? "يُمْنان" : "Yumnan"}
              </span>
              <span className="text-[10px] font-medium text-zinc-500 mt-0.5">
                {isAr ? "بوابة الجمعيات والأوقاف" : "Non-Profit Portal"}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="hidden sm:inline text-xs font-semibold text-zinc-600 hover:text-[#1A365D] transition-colors px-2 py-1"
            >
              {isAr ? "الرئيسية" : "Home"}
            </Link>

            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-zinc-500" />
              <span>{isAr ? "EN" : "AR"}</span>
            </button>

            <Link
              href={user ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-2 ps-4 pe-1.5 py-1.5 rounded-full bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-bold shadow-xs transition-all"
            >
              <span>
                {user
                  ? isAr
                    ? "لوحة التحكم"
                    : "Dashboard"
                  : isAr
                  ? "تسجيل الدخول"
                  : "Sign In"}
              </span>
              <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                <DiagArrow className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Demo Preview Compliance Banner (Only on yumnan-demo) */}
      {isDemo && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-start sm:items-center gap-2 text-xs text-amber-950 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                {isAr
                  ? "بيئة معاينة تجريبية — هذه بوابة افتراضية لاستعراض واجهة الجمعيات على يُمْنان، ولا تمثّل تبرعاً أو طلباً حقيقياً."
                  : "Demo Preview — Virtual showcase portal for Yumnan NGOs. No real payments or applications are processed here."}
              </span>
            </div>
            <Link
              href="/#pricing"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-900 hover:bg-amber-950 text-white text-[11px] font-bold transition-colors"
            >
              <span>{isAr ? "اشترك لجمعيتك" : "Get This for Your NGO"}</span>
              <DiagArrow className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}

      {/* Main Portal Content */}
      <main className="flex-1 py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <PublicPortalView
            slugOrId={slug}
            isDemo={isDemo}
            onBackToDashboard={() => router.push("/dashboard")}
          />
        </div>
      </main>

      {/* Unified Official Footer */}
      <footer className="bg-white border-t border-zinc-200/80 py-8 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <div className="font-bold text-[#1A365D]">
              {isAr ? "يُمْنان — yumnan.com" : "Yumnan — yumnan.com"}
            </div>
            <div className="flex items-center gap-5 font-medium">
              <Link href="/" className="hover:text-[#1A365D]">
                {isAr ? "الصفحة الرئيسية" : "Homepage"}
              </Link>
              <Link href="/login" className="hover:text-[#1A365D]">
                {isAr ? "تسجيل الدخول" : "Sign In"}
              </Link>
            </div>
            <div>© 2026 Yumnan</div>
          </div>
          <div className="pt-4 border-t border-zinc-100 text-center text-xs font-medium text-zinc-500">
            {isAr
              ? "إحدى مبادرات شركة فلك القوت (الرقم الموحد: 7055666817)"
              : "An initiative by Falak Al-Qoot Company (Unified No.: 7055666817)"}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function PublicNgoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F9FC]" />}>
      <PublicNgoContent />
    </Suspense>
  );
}
