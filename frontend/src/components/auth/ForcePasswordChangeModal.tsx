"use client";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Field, Input } from "../ui/Field";
import { Button } from "../ui/Button";
import { Lock, ShieldCheck } from "lucide-react";

export function ForcePasswordChangeModal() {
  const { refreshProfile, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError("يجب أن لا تقل كلمة المرور الجديدة عن 8 أحرف.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("كلمة المرور الجديدة وتأكيدها غير متطابقين.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          new_password_confirmation: confirmPassword,
        }),
      });
      await refreshProfile();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "تعذّر تحديث كلمة المرور. تحقق من كلمة المرور الحالية.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas p-4">
      <SurfaceCard className="w-full max-w-md space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-control bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-ink">تغيير كلمة المرور الإجباري</h1>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              حمايةً لحسابك، يرجى تعيين كلمة مرور شخصية جديدة قبل الدخول إلى لوحة التحكم.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="كلمة المرور المؤقتة الحالية" required>
            <Input
              type="password"
              dir="ltr"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="font-mono"
            />
          </Field>

          <Field label="كلمة المرور الجديدة (8 أحرف فأكثر)" required>
            <Input
              type="password"
              dir="ltr"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="font-mono"
            />
          </Field>

          <Field label="تأكيد كلمة المرور الجديدة" required>
            <Input
              type="password"
              dir="ltr"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="font-mono"
            />
          </Field>

          <div className="flex items-center justify-between gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => void logout()}>
              تسجيل الخروج
            </Button>
            <Button type="submit" disabled={submitting}>
              <ShieldCheck className="w-4 h-4" />
              <span>{submitting ? "جارٍ التحديث..." : "حفظ ومتابعة"}</span>
            </Button>
          </div>
        </form>
      </SurfaceCard>
    </div>
  );
}
