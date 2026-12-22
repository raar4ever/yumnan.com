"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../ui/ToastProvider";
import { BrandLogo } from "../ui/BrandLogo";
import { apiRequest } from "../../lib/api";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  Shield,
  ShieldCheck,
  Receipt,
} from "lucide-react";

export function LoginView() {
  const { t, locale, toggleLocale } = useLanguage();
  const { login, isLoading } = useAuth();
  const { showToast } = useToast();
  const isAr = locale === "ar";
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [resetStep, setResetStep] = useState<"request" | "verify">("request");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const showDemoAccounts = process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      await login(email, password);
    } catch {
      setErrorMsg(t("auth.invalid_credentials"));
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setResetLoading(true);
    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      showToast(
        isAr
          ? "تم إرسال رمز التحقق المكوّن من 6 أرقام إلى بريدك الإلكتروني."
          : "A 6-digit verification code has been sent to your email.",
        "success"
      );
      setResetStep("verify");
    } catch {
      showToast(
        isAr ? "تعذّر إرسال الطلب حالياً. حاول مرة أخرى." : "Unable to process request right now.",
        "error"
      );
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !resetCode || !newPassword) return;
    if (newPassword !== confirmPassword) {
      showToast(
        isAr ? "كلمتا المرور غير متطابقتين" : "Passwords do not match",
        "error"
      );
      return;
    }
    setResetLoading(true);
    try {
      const res = await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email,
          code: resetCode.trim(),
          password: newPassword,
          password_confirmation: confirmPassword,
        }),
      });
      if (!res?.success) {
        throw new Error(res?.message || "Invalid code");
      }
      showToast(
        isAr
          ? "تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن."
          : "Password updated successfully. You can sign in now.",
        "success"
      );
      setForgotMode(false);
      setResetStep("request");
      setResetCode("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      showToast(
        err?.message || (isAr ? "رمز التحقق غير صحيح أو منتهي الصلاحية." : "Invalid or expired verification code."),
        "error"
      );
    } finally {
      setResetLoading(false);
    }
  };

  const handleQuickLogin = async (quickEmail: string) => {
    setEmail(quickEmail);
    setErrorMsg("");
    try {
      await login(quickEmail, "password123");
    } catch {
      setErrorMsg(t("auth.invalid_credentials"));
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white overflow-x-clip">
      {/* Start Column: Clean White Auth Form (5 cols) */}
      <div className="lg:col-span-5 flex flex-col justify-between px-6 sm:px-10 lg:px-12 py-6 bg-white">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-[#1A365D] transition-colors"
          >
            <BackArrow className="w-3.5 h-3.5" />
            <span>{isAr ? "العودة للرئيسية" : "Back to Home"}</span>
          </Link>

          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-zinc-500" />
            <span>{isAr ? "English" : "العربية"}</span>
          </button>
        </div>

        {/* Center Form Container */}
        <div className="w-full max-w-sm mx-auto py-10">
          {/* Brand Mark */}
          <div className="mb-8">
            <Link href="/" className="inline-flex items-center mb-5">
              <BrandLogo variant="wordmark" size="lg" />
            </Link>

            <h1 className="text-2xl font-black text-[#0F172A] leading-tight">
              {forgotMode
                ? isAr
                  ? "استعادة كلمة المرور"
                  : "Reset Password"
                : isAr
                ? "تسجيل الدخول"
                : "Sign In"}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 mt-1.5">
              {forgotMode
                ? isAr
                  ? "أدخل بريدك الإلكتروني الرسمي لاستلام رابط إعادة التعيين."
                  : "Enter your official email to receive reset instructions."
                : isAr
                ? "ادخل إلى لوحة تحكم جمعيتك أو وقفك بأمان."
                : "Access your organization's isolated cloud workspace."}
            </p>
          </div>

          {errorMsg && !forgotMode && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
              {errorMsg}
            </div>
          )}

          {forgotMode ? (
            resetStep === "request" ? (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    {t("auth.email")}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      dir="ltr"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-xs font-mono text-start ps-10 pe-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={resetLoading}
                  className="w-full py-3 rounded-full text-xs font-bold bg-[#1A365D] hover:bg-[#122645] text-white shadow-sm transition-all cursor-pointer"
                >
                  {resetLoading
                    ? t("common.loading")
                    : isAr
                    ? "إرسال رمز التحقق"
                    : "Send Verification Code"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setResetStep("request");
                  }}
                  className="w-full py-2 text-xs font-semibold text-zinc-500 hover:text-[#1A365D] cursor-pointer"
                >
                  {isAr ? "العودة لتسجيل الدخول" : "Back to Sign In"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetVerifySubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    {isAr ? "رمز التحقق (6 أرقام)" : "Verification Code (6 digits)"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={6}
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full text-center tracking-[0.5em] text-base font-mono font-bold py-3 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    {isAr ? "كلمة المرور الجديدة" : "New Password"}
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full text-xs font-mono text-start px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    {isAr ? "تأكيد كلمة المرور الجديدة" : "Confirm New Password"}
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full text-xs font-mono text-start px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="w-full py-3 rounded-full text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white shadow-sm transition-all cursor-pointer"
                >
                  {resetLoading
                    ? t("common.loading")
                    : isAr
                    ? "تأكيد وتحديث كلمة المرور"
                    : "Verify & Update Password"}
                </button>
                <button
                  type="button"
                  onClick={() => setResetStep("request")}
                  className="w-full py-2 text-xs font-semibold text-zinc-500 hover:text-[#1A365D] cursor-pointer"
                >
                  {isAr ? "إعادة إرسال الرمز" : "Resend Code"}
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-xs font-mono text-start ps-10 pe-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-zinc-700">
                    {t("auth.password")}
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="text-[11px] font-semibold text-[#059669] hover:text-[#047857] cursor-pointer"
                  >
                    {isAr ? "نسيت كلمة المرور؟" : "Forgot password?"}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full text-xs font-mono text-start ps-10 pe-10 py-3 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-full text-xs font-bold bg-[#1A365D] hover:bg-[#122645] text-white shadow-md shadow-[#1A365D]/15 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{isLoading ? t("common.loading") : t("auth.sign_in")}</span>
              </button>
            </form>
          )}

          {/* Secondary Links */}
          <div className="mt-6 pt-5 border-t border-zinc-100 flex items-center justify-between gap-2 text-xs">
            <Link
              href="/ngo/yumnan-demo"
              className="font-semibold text-[#059669] hover:text-[#047857] transition-colors"
            >
              {isAr ? "البوابة النموذجية" : "Live Portal"}
            </Link>
            <Link
              href="/#request"
              className="font-semibold text-zinc-500 hover:text-[#1A365D] transition-colors"
            >
              {isAr ? "طلب تفعيل جمعية جديدة" : "Request NGO Activation"}
            </Link>
          </div>

          {/* Demo Fast-Switch Buttons (explicitly enabled via env only) */}
          {showDemoAccounts && (
            <div className="mt-6 pt-5 border-t border-zinc-100 space-y-2">
              <p className="text-[11px] font-bold text-zinc-400 text-center">
                {t("auth.demo_accounts")}
              </p>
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
          )}
        </div>

        {/* Footer Attribution */}
        <p className="text-[11px] font-medium text-zinc-400 text-center">
          {isAr
            ? "إحدى مبادرات شركة فلك القوت (الرقم الموحد: 7055666817)"
            : "An initiative by Falak Al-Qoot Company (Unified No.: 7055666817)"}
        </p>
      </div>

      {/* End Column: Deep Obsidian-Navy Institutional Brand Panel (7 cols) */}
      <div className="hidden lg:flex lg:col-span-7 bg-gradient-to-br from-[#0B1220] via-[#12213A] to-[#1A365D] text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden">
        {/* Subtle Architectural Grid Texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(#ffffff 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        <div className="relative space-y-3">
          <div className="text-xs font-bold text-emerald-400">
            {isAr ? "بوابة الدخول الموحدة" : "Unified Institutional Access"}
          </div>
          <h2 className="text-3xl xl:text-4xl font-black leading-[1.25] max-w-xl">
            {isAr ? (
              <>
                حوكمةٌ بتوفيق، وأثرٌ ببركة لإدارة{" "}
                <span className="text-emerald-400">الجمعيات والأوقاف</span>
              </>
            ) : (
              <>
                Disciplined Cloud Governance for{" "}
                <span className="text-emerald-400">Non-Profits & Awqaf</span>
              </>
            )}
          </h2>
          <p className="text-sm text-sky-100/75 max-w-lg leading-relaxed">
            {isAr
              ? "مساحة عمل معزولة بالكامل تجمع المحاسبة ومراكز التكلفة، امتثال المركز الوطني NCNP، المستفيدين، والأوقاف في تجربة واحدة."
              : "A fully isolated workspace uniting accounting, NCNP compliance, beneficiaries, and endowment stewardship."}
          </p>
        </div>

        {/* 3 Crisp Institutional Trust Cards */}
        <div className="relative grid grid-cols-1 gap-4 max-w-xl my-8">
          {[
            {
              icon: ShieldCheck,
              titleAr: "مصفوفة حوكمة NCNP لحظية",
              titleEn: "Live NCNP Compliance Matrix",
              descAr: "متابعة دائمة لمعايير الالتزام والشفافية والسلامة المالية مع محاضر مجالس معتمدة.",
              descEn: "Continuous tracking of compliance, transparency, and board minutes.",
            },
            {
              icon: Receipt,
              titleAr: "محاسبة غير ربحية وترحيل آلي",
              titleEn: "Automated Non-Profit Accounting",
              descAr: "دليل حسابات موحد، قيود يومية تلقائية، ومسيرات صرف سريع SARIE وحماية الأجور مدد.",
              descEn: "Unified chart of accounts, auto-posting, SARIE payouts, and WPS payroll.",
            },
            {
              icon: CheckCircle2,
              titleAr: "عزل تام وصلاحيات دقيقة للأدوار",
              titleEn: "Row-Level Isolation & Strict RBAC",
              descAr: "صلاحيات مخصصة للمدير التنفيذي، المحاسب، الباحث الاجتماعي، وعضو مجلس الإدارة.",
              descEn: "Dedicated access for executives, accountants, researchers, and board members.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.titleEn}
                className="flex items-start gap-4 p-4 rounded-2xl bg-white/6 border border-white/10 backdrop-blur-xs"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {isAr ? card.titleAr : card.titleEn}
                  </h3>
                  <p className="text-xs text-sky-100/70 mt-1 leading-relaxed">
                    {isAr ? card.descAr : card.descEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Ecosystem Footer Strip */}
        <div className="relative pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-bold text-sky-200/70">
          <span>NCNP • المركز الوطني</span>
          <span>SARIE • سريع</span>
          <span>WPS • مدد</span>
          <span>Mada • مدى</span>
        </div>
      </div>
    </div>
  );
}
