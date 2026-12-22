"use client";

import React, { useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { Building2, Shield, Lock, Mail, Globe, ArrowRight } from "lucide-react";

export function LoginView() {
  const { t, locale, toggleLocale } = useLanguage();
  const { login, isLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const showDemoAccounts = process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      await login(email, password);
    } catch (err: any) {
      setErrorMsg(t("auth.invalid_credentials"));
    }
  };

  const handleQuickLogin = async (quickEmail: string) => {
    setEmail(quickEmail);
    setErrorMsg("");
    try {
      await login(quickEmail, "password123");
    } catch (err: any) {
      setErrorMsg(t("auth.invalid_credentials"));
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-4">
      {/* Top Language Switcher */}
      <div className="w-full max-w-md flex justify-end mb-4">
        <button
          onClick={toggleLocale}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-slate-500" />
          <span className="uppercase">{locale === "ar" ? "English" : "العربية"}</span>
        </button>
      </div>

      <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-slate-200 shadow-xl">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[#1A365D] text-white flex items-center justify-center font-black text-2xl mx-auto shadow-md mb-3">
            Y
          </div>
          <h1 className="text-2xl font-black text-[#1A365D] tracking-tight">{t("brand.name")}</h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">{t("brand.slogan")}</p>
        </div>

        {errorMsg && (
          <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">{t("auth.email")}</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">{t("auth.password")}</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-xs ps-10 pe-4 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl text-xs font-bold bg-[#1A365D] hover:bg-[#0F2342] text-white shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span>{isLoading ? t("common.loading") : t("auth.sign_in")}</span>
          </button>
        </form>

        {/* Public NGO Portal Direct Link */}
        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <a
            href="/ngo/yumnan-demo"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:text-[#047857] transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t("public_portal.nav_portal")}</span>
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </a>
        </div>

        {/* Demo Fast-Switch Buttons (explicitly enabled via env only) */}
        {showDemoAccounts && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center mb-3">
              {t("auth.demo_accounts")}
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleQuickLogin("admin@yumnan.com")}
                className="w-full p-2.5 rounded-xl border border-sky-200 bg-sky-50/70 hover:bg-sky-100/70 text-sky-800 text-xs font-semibold text-start flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-sky-600" />
                  <span>{t("auth.super_admin_btn")}</span>
                </div>
                <span className="text-[10px] text-sky-600 font-mono">admin@yumnan.com</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("director@yumnan.com")}
                className="w-full p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold text-start flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  <span>{t("auth.ngo_admin_btn")}</span>
                </div>
                <span className="text-[10px] text-emerald-600 font-mono">director@yumnan.com</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
