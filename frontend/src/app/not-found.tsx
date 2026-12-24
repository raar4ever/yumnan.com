import React from "react";
import Link from "next/link";
import { BrandLogo } from "../components/ui/BrandLogo";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#FAF9F6] text-[#102A43] font-sans flex flex-col justify-between p-6"
    >
      <header className="max-w-4xl mx-auto w-full py-2 flex items-center justify-center">
        <Link href="/" className="inline-flex items-center">
          <BrandLogo variant="wordmark" size="md" />
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center py-10">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E7E2D8] shadow-xs p-8 sm:p-10 text-center space-y-5">
          <div className="text-5xl font-bold text-[#C8A45D] tabular-nums tracking-tight">
            404
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-[#102A43]">الصفحة غير موجودة</h1>
            <p className="text-sm text-zinc-500 leading-relaxed">
              تحقق من الرابط أو تواصل مع الجمعية.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/"
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#1B3A5C] text-white text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A45D] focus-visible:ring-offset-2"
            >
              <Home className="w-4 h-4 text-[#E5C67B]" />
              <span>العودة للرئيسية</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-zinc-500 py-2">
        © 2026 يُمنان — شركة فلك القوت
      </footer>
    </div>
  );
}
