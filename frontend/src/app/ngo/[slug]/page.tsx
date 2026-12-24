"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { PublicPortalView } from "../../../components/public/PublicPortalView";
import { useLanguage } from "../../../context/LanguageContext";
import { useAuth } from "../../../context/AuthContext";
import { BrandLogo } from "../../../components/ui/BrandLogo";
import { AlertTriangle, ArrowUpLeft, ArrowUpRight, Eye, Globe } from "lucide-react";

function PublicNgoContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, toggleLocale } = useLanguage();
  const { user } = useAuth();
  const [visitorPreview, setVisitorPreview] = useState(
    () => searchParams?.get("visitor") === "1"
  );
  const isAr = locale === "ar";
  const DiagArrow = isAr ? ArrowUpLeft : ArrowUpRight;
  const effectiveUser = visitorPreview ? null : user;

  const slug = Array.isArray(params?.slug) ? params.slug[0] : (params?.slug || "1");
  const isDemo = slug === "yumnan-demo" || slug.startsWith("demo");

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col overflow-x-clip font-sans">
      {/* Unified Frosted Platform Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-zinc-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center shrink-0">
            <BrandLogo variant="wordmark" size="md" />
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="hidden sm:inline text-xs font-semibold text-zinc-600 hover:text-brand transition-colors px-2 py-1"
            >
              {isAr ? "الرئيسية" : "Home"}
            </Link>

            {user && (
              <button
                type="button"
                onClick={() => setVisitorPreview((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                  visitorPreview
                    ? "border-[#102A43] bg-[#102A43] text-white"
                    : "border-[#E2DDD2] bg-[#FAF9F6] hover:bg-[#F1EDE5] text-[#102A43]"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {visitorPreview
                    ? isAr
                      ? "إنهاء عرض الزائر"
                      : "Exit Visitor View"
                    : isAr
                    ? "عرض كزائر"
                    : "Visitor View"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E2DDD2] bg-[#FAF9F6] hover:bg-[#F1EDE5] text-xs font-bold text-[#102A43] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#8F6B24]" />
              <span>{isAr ? "EN" : "العربية"}</span>
            </button>

            <Link
              href={effectiveUser ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-2 ps-4 pe-1.5 py-1.5 rounded-full bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-xs transition-all"
            >
              <span>
                {effectiveUser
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
                  ? "بيئة معاينة تجريبية — هذه بوابة افتراضية لاستعراض واجهة الجمعيات على يُمنان، ولا تمثّل تبرعاً أو طلباً حقيقياً."
                  : "Demo Preview — Virtual showcase portal for Yumnan NGOs. No real payments or applications are processed here."}
              </span>
            </div>
            <Link
              href="/#request-activation"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-900 hover:bg-amber-950 text-white text-2xs font-bold transition-colors"
            >
              <span>{isAr ? "اطلب تفعيل جمعيتك" : "Request activation"}</span>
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
            visitorPreview={visitorPreview}
            onBackToDashboard={() => router.push("/dashboard")}
          />
        </div>
      </main>

      {/* Unified Official Footer */}
      <footer className="bg-white border-t border-zinc-200/80 py-8 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
            <Link href="/" className="flex items-center shrink-0">
              <BrandLogo variant="wordmark" size="sm" />
            </Link>
            <div className="flex items-center gap-5 font-medium">
              <Link href="/" className="hover:text-brand">
                {isAr ? "الصفحة الرئيسية" : "Homepage"}
              </Link>
              <Link href="/login" className="hover:text-brand">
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
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <PublicNgoContent />
    </Suspense>
  );
}
