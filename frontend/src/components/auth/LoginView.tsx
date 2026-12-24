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

  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A45D] focus-visible:ring-offset-2";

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
        err?.message ||
          (isAr
            ? "رمز التحقق غير صحيح أو منتهي الصلاحية."
            : "Invalid or expired verification code."),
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#FAF9F6] font-sans overflow-x-clip">
      {/* Start Column: Clean Alabaster/White Auth Form (5 cols) */}
      <div className="lg:col-span-5 flex flex-col justify-between px-6 sm:px-10 lg:px-12 py-6 bg-white border-e border-[#E7E2D8]">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className={`min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-[#102A43] transition-colors ${focusRing} rounded-lg px-2`}
          >
            <BackArrow className="w-4 h-4" />
            <span>{isAr ? "العودة للرئيسية" : "Back to Home"}</span>
          </Link>

          <button
            type="button"
            onClick={toggleLocale}
            className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E2DDD2] bg-[#FAF9F6] hover:bg-[#F1EDE5] text-xs font-bold text-[#102A43] transition-colors cursor-pointer ${focusRing}`}
          >
            <Globe className="w-3.5 h-3.5 text-[#8F6B24]" />
            <span>{isAr ? "EN" : "العربية"}</span>
          </button>
        </div>

        {/* Center Form Container */}
        <div className="w-full max-w-sm mx-auto py-10">
          <div className="mb-8 space-y-2">
            <Link href="/" className={`inline-flex items-center mb-4 rounded-lg ${focusRing}`}>
              <BrandLogo variant="wordmark" size="lg" />
            </Link>

            <h1 className="text-2xl sm:text-[26px] font-bold text-[#102A43] leading-tight">
              {forgotMode
                ? isAr
                  ? "استعادة كلمة المرور"
                  : "Reset Password"
                : isAr
                ? "تسجيل الدخول"
                : "Sign In"}
            </h1>
            <p className="text-sm text-zinc-500 leading-relaxed">
              {forgotMode
                ? isAr
                  ? "أدخل بريدك الإلكتروني لاستلام رمز إعادة التعيين."
                  : "Enter your email to receive a reset verification code."
                : isAr
                ? "ادخل إلى لوحة إدارة جمعيتك أو وقفك."
                : "Access your organization's management workspace."}
            </p>
          </div>

          {errorMsg && !forgotMode && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold"
            >
              {errorMsg}
            </div>
          )}

          {forgotMode ? (
            resetStep === "request" ? (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-bold text-[#102A43] mb-1.5">
                    {t("auth.email")}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-email"
                      type="email"
                      dir="ltr"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-12 text-sm text-start ps-10 pe-4 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:bg-white focus:outline-none focus:border-[#102A43] focus:ring-2 focus:ring-[#102A43]/15 transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={resetLoading}
                  className={`w-full min-h-[48px] rounded-xl text-sm font-bold bg-[#102A43] hover:bg-[#1B3A5C] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${focusRing}`}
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
                  className={`w-full min-h-[44px] text-xs font-semibold text-zinc-500 hover:text-[#102A43] cursor-pointer rounded-xl ${focusRing}`}
                >
                  {isAr ? "العودة لتسجيل الدخول" : "Back to Sign In"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetVerifySubmit} className="space-y-4">
                <div>
                  <label htmlFor="reset-code" className="block text-xs font-bold text-[#102A43] mb-1.5">
                    {isAr ? "رمز التحقق (6 أرقام)" : "Verification Code (6 digits)"}
                  </label>
                  <input
                    id="reset-code"
                    type="text"
                    dir="ltr"
                    maxLength={6}
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full h-12 text-center tracking-[0.45em] text-base font-bold tabular-nums rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:bg-white focus:outline-none focus:border-[#102A43] focus:ring-2 focus:ring-[#102A43]/15"
                  />
                </div>
                <div>
                  <label htmlFor="new-password" className="block text-xs font-bold text-[#102A43] mb-1.5">
                    {isAr ? "كلمة المرور الجديدة" : "New Password"}
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    dir="ltr"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-12 text-sm text-start px-4 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:bg-white focus:outline-none focus:border-[#102A43] focus:ring-2 focus:ring-[#102A43]/15"
                  />
                </div>
                <div>
                  <label htmlFor="confirm-password" className="block text-xs font-bold text-[#102A43] mb-1.5">
                    {isAr ? "تأكيد كلمة المرور الجديدة" : "Confirm New Password"}
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    dir="ltr"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-12 text-sm text-start px-4 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:bg-white focus:outline-none focus:border-[#102A43] focus:ring-2 focus:ring-[#102A43]/15"
                  />
                </div>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className={`w-full min-h-[48px] rounded-xl text-sm font-bold bg-[#102A43] hover:bg-[#1B3A5C] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${focusRing}`}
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
                  className={`w-full min-h-[44px] text-xs font-semibold text-zinc-500 hover:text-[#102A43] cursor-pointer rounded-xl ${focusRing}`}
                >
                  {isAr ? "إعادة إرسال الرمز" : "Resend Code"}
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold text-[#102A43] mb-1.5">
                  {t("auth.email")}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    dir="ltr"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-12 text-sm text-start ps-10 pe-4 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:bg-white focus:outline-none focus:border-[#102A43] focus:ring-2 focus:ring-[#102A43]/15 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-bold text-[#102A43]">
                    {t("auth.password")}
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className={`text-xs font-semibold text-[#8F6B24] hover:text-[#102A43] transition-colors cursor-pointer rounded px-1 ${focusRing}`}
                  >
                    {isAr ? "نسيت كلمة المرور؟" : "Forgot password?"}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-12 text-sm text-start ps-10 pe-12 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] text-[#102A43] focus:bg-white focus:outline-none focus:border-[#102A43] focus:ring-2 focus:ring-[#102A43]/15 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className={`w-10 h-10 flex items-center justify-center absolute end-1 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-[#102A43] rounded-lg cursor-pointer ${focusRing}`}
                    aria-label={
                      showPassword
                        ? isAr
                          ? "إخفاء كلمة المرور"
                          : "Hide password"
                        : isAr
                        ? "إظهار كلمة المرور"
                        : "Show password"
                    }
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className={`w-full min-h-[48px] rounded-xl text-sm font-bold bg-[#102A43] hover:bg-[#1B3A5C] text-white shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 ${focusRing}`}
              >
                <span>{isLoading ? t("common.loading") : t("auth.sign_in")}</span>
              </button>
            </form>
          )}

          {/* Secondary Links */}
          <div className="mt-7 pt-5 border-t border-[#F1EDE5] flex items-center justify-between gap-2 text-xs">
            <Link
              href="/ngo/yumnan-demo"
              className={`min-h-[40px] inline-flex items-center font-bold text-[#102A43] hover:text-[#8F6B24] transition-colors rounded px-1 ${focusRing}`}
            >
              {isAr ? "البوابة النموذجية" : "Demo Portal"}
            </Link>
            <Link
              href="/#request"
              className={`min-h-[40px] inline-flex items-center font-semibold text-zinc-600 hover:text-[#102A43] transition-colors rounded px-1 ${focusRing}`}
            >
              {isAr ? "تواصل معنا للانضمام" : "Contact Us to Join"}
            </Link>
          </div>

          {showDemoAccounts && (
            <div className="mt-6 pt-5 border-t border-[#F1EDE5] space-y-2">
              <p className="text-xs font-bold text-zinc-500 text-center">
                {t("auth.demo_accounts")}
              </p>
              <button
                type="button"
                onClick={() => handleQuickLogin("admin@yumnan.com")}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] hover:bg-[#F1EDE5] text-[#102A43] text-xs font-semibold text-start flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#8F6B24]" />
                  <span>{t("auth.super_admin_btn")}</span>
                </div>
                <span className="text-xs text-zinc-500">admin@yumnan.com</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin("director@yumnan.com")}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E2DDD2] bg-[#FAF9F6] hover:bg-[#F1EDE5] text-[#102A43] text-xs font-semibold text-start flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#102A43]" />
                  <span>{t("auth.ngo_admin_btn")}</span>
                </div>
                <span className="text-xs text-zinc-500">director@yumnan.com</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Attribution */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-zinc-500">
          <span>
            {isAr
              ? "إحدى مبادرات شركة فلك القوت (7055666817)"
              : "By Falak Al-Qoot Company (7055666817)"}
          </span>
          <span className="text-zinc-300">•</span>
          <Link href="/privacy" className="hover:text-[#102A43] underline">
            {isAr ? "الخصوصية" : "Privacy"}
          </Link>
          <Link href="/terms" className="hover:text-[#102A43] underline">
            {isAr ? "الشروط" : "Terms"}
          </Link>
        </div>
      </div>

      {/* End Column: Deep Institutional Navy Brand Panel (7 cols) */}
      <div className="hidden lg:flex lg:col-span-7 bg-gradient-to-br from-[#0B1F33] via-[#102A43] to-[#1B3A5C] text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: "radial-gradient(#E5D5B0 1px, transparent 1px)",
            backgroundSize: "30px 30px",
          }}
        />

        <div className="relative space-y-3.5 max-w-xl">
          <div className="text-xs font-bold text-[#E5C67B]">
            {isAr ? "بوابة الدخول الموحدة" : "Unified Institutional Access"}
          </div>
          <h2 className="text-3xl xl:text-4xl font-bold leading-[1.3]">
            {isAr ? (
              <>
                إدارة منظّمة لعمل{" "}
                <span className="text-[#E5C67B]">الجمعيات والأوقاف</span>
              </>
            ) : (
              <>
                Structured Operations for{" "}
                <span className="text-[#E5C67B]">Nonprofits &amp; Endowments</span>
              </>
            )}
          </h2>
          <p className="text-sm text-[#DCE6F0] max-w-lg leading-relaxed">
            {isAr
              ? "لوحة عمل موحدة تجمع المحاسبة ومراكز التكلفة والحوكمة والمستفيدين والأوقاف في مكان واحد."
              : "A unified workspace bringing together accounting, cost centers, governance, beneficiaries, and endowments."}
          </p>
        </div>

        {/* 3 Institutional Value Cards */}
        <div className="relative grid grid-cols-1 gap-4 max-w-xl my-8">
          {[
            {
              icon: ShieldCheck,
              titleAr: "الحوكمة والامتثال",
              titleEn: "Governance & Compliance",
              descAr: "متابعة معايير الحوكمة وحفظ الشواهد ومحاضر اجتماعات مجلس الإدارة.",
              descEn: "Track governance standards, supporting evidence, and board meeting minutes.",
            },
            {
              icon: Receipt,
              titleAr: "المحاسبة ومراكز التكلفة",
              titleEn: "Accounting & Cost Centers",
              descAr: "دليل حسابات موحد، قيود يومية، ومسيرات الصرف وحماية الأجور.",
              descEn: "Unified chart of accounts, journal entries, payout batches, and payroll files.",
            },
            {
              icon: CheckCircle2,
              titleAr: "صلاحيات دقيقة حسب الدور",
              titleEn: "Role-Based Access Control",
              descAr: "صلاحيات مخصصة للمدير التنفيذي، المحاسب، المدقق، والباحث الاجتماعي.",
              descEn: "Dedicated permissions for executives, accountants, auditors, and caseworkers.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.titleEn}
                className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.06] border border-[#C8A45D]/20 backdrop-blur-xs"
              >
                <div className="w-10 h-10 rounded-xl bg-[#C8A45D]/15 border border-[#C8A45D]/35 text-[#E5C67B] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {isAr ? card.titleAr : card.titleEn}
                  </h3>
                  <p className="text-xs text-[#DCE6F0]/80 mt-1 leading-relaxed">
                    {isAr ? card.descAr : card.descEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Clean Footer Strip */}
        <div className="relative pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#E5D5B0]/85">
          <span>{isAr ? "إدارة المستفيدين" : "Beneficiaries"}</span>
          <span>{isAr ? "المحاسبة والأوقاف" : "Accounting & Awqaf"}</span>
          <span>{isAr ? "الحوكمة والشفافية" : "Governance & Transparency"}</span>
        </div>
      </div>
    </div>
  );
}
