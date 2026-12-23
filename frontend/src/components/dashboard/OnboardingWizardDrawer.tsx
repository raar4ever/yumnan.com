"use client";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { currentRiyadhYear } from "../../lib/formatDate";
import { Drawer } from "../ui/Drawer";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Field, Input, Select } from "../ui/Field";
import { CheckCircle2, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";

interface OnboardingStep {
  key: string;
  label: string;
  done: boolean;
  target_tab: string;
}

export function OnboardingWizardDrawer({
  open,
  onClose,
  isAr,
  steps,
  onCompleted,
}: {
  open: boolean;
  onClose: () => void;
  isAr: boolean;
  steps: OnboardingStep[];
  onCompleted: () => void;
}) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const [stepIdx, setStepIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Step 1: Profile
  const [profile, setProfile] = useState({ ngo_name: "", tax_number: "", national_address: "" });
  // Step 2: Bank Account
  const [bank, setBank] = useState({ account_name: "", bank_name: "", iban: "", opening_balance: "0" });
  // Step 3: Fiscal Year + COA Template + Cost Center
  const [fiscalYearStart, setFiscalYearStart] = useState(`${currentRiyadhYear()}-01-01`);
  const [fiscalYearEnd, setFiscalYearEnd] = useState(`${currentRiyadhYear()}-12-31`);
  const [fiscalLock, setFiscalLock] = useState("");
  const [ccForm, setCcForm] = useState({ center_code: "", center_name: "", category: "program", allocated_budget: "0" });
  // Step 4: Invite Accountant / Auditor
  const [invite, setInvite] = useState({ name: "", email: "", phone: "", user_type: "accountant" });

  const runAction = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    try {
      const successText = await fn();
      setMsg({ ok: true, text: successText });
      onCompleted();
    } catch (err: unknown) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : tr("تعذّر تنفيذ الخطوة", "Step failed") });
    } finally {
      setBusy(false);
    }
  };

  const stepTitles = [
    tr("1. ملف الجمعية والترخيص", "1. Organization Profile"),
    tr("2. الحساب البنكي بالآيبان والرصيد الافتتاحي", "2. Bank Account & IBAN"),
    tr("3. السنة المالية وقالب دليل الحسابات ومراكز التكلفة", "3. Fiscal Year, NCNP COA & Cost Centers"),
    tr("4. دعوة المحاسب أو المدقق بالبريد", "4. Invite Team Member"),
    tr("5. معايير الحوكمة (المركز الوطني NCNP)", "5. NCNP Governance Standards"),
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={tr("معالج تهيئة الجمعية الجديدة", "New Organization Setup Wizard")}
      description={tr("أكمل الخطوات الخمس لتهيئة جمعيتك تشغيلياً ومحاسبياً وفق معايير المركز الوطني.", "Complete the 5 steps to launch your organization.")}
      className="max-w-xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="secondary"
            disabled={stepIdx === 0}
            onClick={() => {
              setMsg(null);
              setStepIdx((i) => Math.max(0, i - 1));
            }}
          >
            <ChevronRight className="w-4 h-4" />
            <span>{tr("السابق", "Previous")}</span>
          </Button>
          <span className="text-xs font-mono text-ink-muted">
            {stepIdx + 1} / 5
          </span>
          {stepIdx < 4 ? (
            <Button
              variant="primary"
              onClick={() => {
                setMsg(null);
                setStepIdx((i) => Math.min(4, i + 1));
              }}
            >
              <span>{tr("التالي", "Next")}</span>
              <ChevronLeft className="w-4 h-4" />
            </Button>
          ) : (
            <Button variant="accent" onClick={onClose}>
              <CheckCircle2 className="w-4 h-4" />
              <span>{tr("إنهاء المعالج", "Finish")}</span>
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {/* Progress Steps Strip */}
        <div className="flex flex-wrap gap-1.5">
          {stepTitles.map((title, i) => {
            const done = steps[i]?.done;
            return (
              <button
                key={title}
                type="button"
                onClick={() => {
                  setMsg(null);
                  setStepIdx(i);
                }}
                className={`px-2.5 py-1 rounded-control text-2xs font-bold border transition-colors cursor-pointer ${
                  i === stepIdx
                    ? "bg-brand text-white border-brand"
                    : done
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-surface-muted text-ink-muted border-line"
                }`}
              >
                {i + 1}. {done ? "✓" : ""}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink">{stepTitles[stepIdx]}</h3>
          {steps[stepIdx]?.done && <Badge tone="success">{tr("مكتمل", "Completed")}</Badge>}
        </div>

        {msg && (
          <div
            className={`p-3 rounded-control border text-xs font-semibold ${
              msg.ok
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {msg.text}
          </div>
        )}

        {stepIdx === 0 && (
          <div className="space-y-3">
            <Field label={tr("اسم الجمعية الرسمي", "Organization Name")} required>
              <Input
                type="text"
                value={profile.ngo_name}
                onChange={(e) => setProfile({ ...profile, ngo_name: e.target.value })}
              />
            </Field>
            <Field label={tr("الرقم الضريبي (اختياري)", "Tax Number")}>
              <Input
                type="text"
                dir="ltr"
                value={profile.tax_number}
                onChange={(e) => setProfile({ ...profile, tax_number: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field label={tr("العنوان الوطني", "National Address")}>
              <Input
                type="text"
                value={profile.national_address}
                onChange={(e) => setProfile({ ...profile, national_address: e.target.value })}
              />
            </Field>
            <Button
              disabled={busy || !profile.ngo_name.trim()}
              onClick={() =>
                runAction(async () => {
                  await apiRequest("/tenant/settings/profile", {
                    method: "POST",
                    body: JSON.stringify(profile),
                  });
                  return tr("تم حفظ بيانات ملف الجمعية بنجاح.", "Organization profile saved.");
                })
              }
            >
              {busy ? tr("جارٍ الحفظ...", "Saving...") : tr("حفظ ملف الجمعية", "Save Profile")}
            </Button>
          </div>
        )}

        {stepIdx === 1 && (
          <div className="space-y-3">
            <Field label={tr("اسم الحساب البنكي", "Bank Account Name")} required>
              <Input
                type="text"
                value={bank.account_name}
                onChange={(e) => setBank({ ...bank, account_name: e.target.value })}
              />
            </Field>
            <Field label={tr("اسم البنك", "Bank Name")} required>
              <Input
                type="text"
                value={bank.bank_name}
                onChange={(e) => setBank({ ...bank, bank_name: e.target.value })}
              />
            </Field>
            <Field label={tr("رقم الآيبان السعودي (SA + 22 رقماً)", "Saudi IBAN")} required>
              <Input
                type="text"
                dir="ltr"
                value={bank.iban}
                onChange={(e) => setBank({ ...bank, iban: e.target.value.toUpperCase() })}
                className="font-mono text-start"
              />
            </Field>
            <Field label={tr("الرصيد الافتتاحي (ر.س)", "Opening Balance (SAR)")}>
              <Input
                type="number"
                min={0}
                value={bank.opening_balance}
                onChange={(e) => setBank({ ...bank, opening_balance: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Button
              disabled={busy || !bank.account_name || !bank.iban}
              onClick={() =>
                runAction(async () => {
                  const res = await apiRequest<{ message?: string }>("/tenant/bank-accounts", {
                    method: "POST",
                    body: JSON.stringify({
                      ...bank,
                      opening_balance: Number(bank.opening_balance) || 0,
                    }),
                  });
                  return res?.message || tr("تم إضافة الحساب البنكي بنجاح.", "Bank account added.");
                })
              }
            >
              {busy ? tr("جارٍ الحفظ...", "Saving...") : tr("حفظ الحساب البنكي", "Save Bank Account")}
            </Button>
          </div>
        )}

        {stepIdx === 2 && (
          <div className="space-y-4">
            <div className="p-3 rounded-card border border-line bg-surface-muted/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-ink">{tr("قالب دليل الحسابات القياسي (NCNP)", "Standard NCNP Chart of Accounts")}</span>
                <Button
                  size="sm"
                  variant="accent"
                  disabled={busy}
                  onClick={() =>
                    runAction(async () => {
                      const res = await apiRequest<{ message?: string }>("/tenant/accounting/apply-ncnp-template", {
                        method: "POST",
                        body: JSON.stringify({}),
                      });
                      return res?.message || tr("تم تطبيق قالب دليل الحسابات (NCNP).", "NCNP COA template applied.");
                    })
                  }
                >
                  {tr("تطبيق قالب دليل الحسابات", "Apply NCNP Template")}
                </Button>
              </div>
              <p className="text-2xs text-ink-muted">
                {tr("يُهيئ الحسابات القياسية للجمعيات الأهلية (البنوك، الزكاة، الصدقات، الأوقاف، المساعدات، الرواتب والتأمينات).", "Initializes standard NCNP non-profit accounts.")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("بداية السنة المالية", "Fiscal Year Start")}>
                <Input
                  type="date"
                  value={fiscalYearStart}
                  onChange={(e) => setFiscalYearStart(e.target.value)}
                  className="font-mono"
                />
              </Field>
              <Field label={tr("نهاية السنة المالية", "Fiscal Year End")}>
                <Input
                  type="date"
                  value={fiscalYearEnd}
                  onChange={(e) => setFiscalYearEnd(e.target.value)}
                  className="font-mono"
                />
              </Field>
            </div>

            <Field label={tr("تاريخ إقفال الفترة السابقة (اختياري)", "Prior Period Lock Date (optional)")}>
              <Input
                type="date"
                value={fiscalLock}
                onChange={(e) => setFiscalLock(e.target.value)}
                className="font-mono"
              />
            </Field>
            <Button
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  await apiRequest("/tenant/accounting/fiscal-lock", {
                    method: "PUT",
                    body: JSON.stringify({
                      fiscal_year_start: fiscalYearStart || null,
                      fiscal_year_end: fiscalYearEnd || null,
                      fiscal_lock_date: fiscalLock || null,
                    }),
                  });
                  return tr("تم حفظ إعدادات السنة المالية والفترة بنجاح.", "Fiscal year settings saved.");
                })
              }
            >
              {busy ? tr("جارٍ الحفظ...", "Saving...") : tr("حفظ السنة المالية", "Save Fiscal Year")}
            </Button>

            <div className="pt-3 border-t border-line space-y-2.5">
              <span className="text-xs font-bold text-ink block">{tr("إضافة مركز تكلفة وموازنة (اختياري)", "Add Cost Center & Budget")}</span>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label={tr("رمز المركز", "Code")}>
                  <Input
                    type="text"
                    dir="ltr"
                    value={ccForm.center_code}
                    onChange={(e) => setCcForm({ ...ccForm, center_code: e.target.value })}
                    className="font-mono"
                  />
                </Field>
                <Field label={tr("الموازنة (ر.س)", "Budget (SAR)")}>
                  <Input
                    type="number"
                    min={0}
                    value={ccForm.allocated_budget}
                    onChange={(e) => setCcForm({ ...ccForm, allocated_budget: e.target.value })}
                    className="font-mono"
                  />
                </Field>
              </div>
              <Field label={tr("اسم مركز التكلفة", "Cost Center Name")}>
                <Input
                  type="text"
                  value={ccForm.center_name}
                  onChange={(e) => setCcForm({ ...ccForm, center_name: e.target.value })}
                />
              </Field>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy || !ccForm.center_code || !ccForm.center_name}
                onClick={() =>
                  runAction(async () => {
                    await apiRequest("/tenant/cost-centers", {
                      method: "POST",
                      body: JSON.stringify({
                        center_code: ccForm.center_code,
                        center_name: ccForm.center_name,
                        category: ccForm.category,
                        allocated_budget: Number(ccForm.allocated_budget) || 0,
                      }),
                    });
                    setCcForm({ center_code: "", center_name: "", category: "program", allocated_budget: "0" });
                    return tr("تمت إضافة مركز التكلفة وموازنته بنجاح.", "Cost center created.");
                  })
                }
              >
                {tr("إضافة مركز التكلفة", "Add Cost Center")}
              </Button>
            </div>
          </div>
        )}

        {stepIdx === 3 && (
          <div className="space-y-3">
            <Field label={tr("اسم الموظف", "Full Name")} required>
              <Input
                type="text"
                value={invite.name}
                onChange={(e) => setInvite({ ...invite, name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("البريد الإلكتروني", "Email")} required>
                <Input
                  type="email"
                  dir="ltr"
                  value={invite.email}
                  onChange={(e) => setInvite({ ...invite, email: e.target.value })}
                  className="font-mono"
                />
              </Field>
              <Field label={tr("الجوال", "Phone")} required>
                <Input
                  type="text"
                  dir="ltr"
                  value={invite.phone}
                  maxLength={10}
                  inputMode="numeric"
                  pattern="05[0-9]{8}"
                  placeholder="05XXXXXXXX"
                  onChange={(e) => setInvite({ ...invite, phone: sanitizeSaudiPhone(e.target.value) })}
                  className="font-mono"
                />
              </Field>
            </div>
            <Field label={tr("الدور", "Role")}>
              <Select
                value={invite.user_type}
                onChange={(e) => setInvite({ ...invite, user_type: e.target.value })}
              >
                <option value="accountant">{tr("محاسب مالي", "Accountant")}</option>
                <option value="auditor">{tr("مدقق داخلي", "Auditor")}</option>
                <option value="researcher">{tr("باحث اجتماعي", "Researcher")}</option>
                <option value="board_member">{tr("عضو مجلس إدارة", "Board Member")}</option>
              </Select>
            </Field>
            <Button
              disabled={busy || !invite.name || !invite.email || !invite.phone}
              onClick={() =>
                runAction(async () => {
                  const res = await apiRequest<{ message?: string; temporary_password?: string }>("/tenant/settings/users", {
                    method: "POST",
                    body: JSON.stringify({
                      ...invite,
                      send_invite: true,
                      must_change_password: true,
                    }),
                  });
                  return res?.temporary_password
                    ? `${res.message} — كلمة المرور المؤقتة: ${res.temporary_password}`
                    : (res?.message || tr("تم إرسال الدعوة بنجاح.", "Invite sent."));
                })
              }
            >
              {busy ? tr("جارٍ الإرسال...", "Sending...") : tr("إرسال الدعوة البريدية", "Send Invite")}
            </Button>
          </div>
        )}

        {stepIdx === 4 && (
          <div className="space-y-3">
            <p className="text-xs text-ink-soft leading-relaxed">
              {tr(
                "تحميل معايير الحوكمة المنشورة للمركز الوطني لتنمية القطاع غير الربحي (6 معايير تبدأ من 0% بانتظار التقييم وإرفاق الأدلة).",
                "Load the 6 official NCNP governance standards (starting at 0%, ready for evidence & evaluation)."
              )}
            </p>
            <Button
              variant="accent"
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  const res = await apiRequest<{ message?: string }>("/tenant/compliance-tracker/seed-ncnp", {
                    method: "POST",
                    body: JSON.stringify({}),
                  });
                  return res?.message || tr("تم تحميل معايير المركز الوطني بنجاح.", "NCNP standards loaded.");
                })
              }
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{busy ? tr("جارٍ التحميل...", "Loading...") : tr("تحميل معايير المركز الوطني (NCNP)", "Load NCNP Standards")}</span>
            </Button>
          </div>
        )}
      </div>
    </Drawer>
  );
}
