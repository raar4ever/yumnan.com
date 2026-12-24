import React from "react";
import Link from "next/link";
import { Building2, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6"
    >
      <div className="max-w-md w-full bg-surface rounded-card border border-line shadow-card p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-brand-soft text-brand border border-brand/20 flex items-center justify-center mx-auto">
          <Building2 className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-ink">الصفحة غير موجودة</h1>
        <p className="text-sm text-ink-muted leading-relaxed">
          تحقق من الرابط أو تواصل مع الجمعية
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-control bg-brand text-brand-fg text-sm font-semibold hover:opacity-95 transition-opacity"
          >
            <Home className="w-4 h-4" />
            <span>العودة للرئيسية</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
