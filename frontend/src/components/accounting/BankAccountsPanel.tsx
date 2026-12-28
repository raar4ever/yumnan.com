"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { SarAmount } from "../../lib/formatMoney";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Drawer } from "../ui/Drawer";
import { Field, Input } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { AlertTriangle, Building2, Plus, RefreshCw } from "lucide-react";

interface BankAccountRow {
  id: number;
  account_code: string;
  account_name: string;
  bank_name: string | null;
  iban: string | null;
  opening_balance: number;
  current_balance: number;
  is_negative: boolean;
}

export function BankAccountsPanel({
  isAr,
  currency,
  refreshKey = 0,
  onChanged,
}: {
  isAr: boolean;
  currency: string;
  refreshKey?: number;
  onChanged?: () => void;
}) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { getReferenceOptions, quickCreateReference } = useMasterData();
  const [accounts, setAccounts] = useState<BankAccountRow[]>([]);
  const [hasNegative, setHasNegative] = useState(false);
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    account_name: "",
    bank_name: "",
    iban: "",
    opening_balance: "0",
  });

  const isValidSaudiIban = (raw: string): boolean => {
    const clean = raw.replace(/\s+/g, "").toUpperCase();
    if (!/^SA\d{22}$/.test(clean)) return false;
    const rearranged = clean.slice(4) + clean.slice(0, 4);
    let numeric = "";
    for (let i = 0; i < rearranged.length; i++) {
      const code = rearranged.charCodeAt(i);
      numeric += code >= 65 && code <= 90 ? String(code - 55) : rearranged[i];
    }
    let rem = 0;
    for (let i = 0; i < numeric.length; i++) {
      rem = (rem * 10 + Number(numeric[i])) % 97;
    }
    return rem === 1;
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        success?: boolean;
        data?: BankAccountRow[];
        has_negative_balance?: boolean;
      }>("/tenant/bank-accounts");
      if (res?.success && Array.isArray(res.data)) {
        setAccounts(res.data);
        setHasNegative(Boolean(res.has_negative_balance));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedIban = form.iban.replace(/\s+/g, "").toUpperCase();
    if (!isValidSaudiIban(cleanedIban)) {
      setFormError(
        tr(
          "رقم الآيبان غير صحيح. يجب أن يبدأ بـ SA ويتبعه 22 رقماً.",
          "Invalid Saudi IBAN: must be SA + 22 digits passing ISO 13616 MOD-97 checksum."
        )
      );
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/bank-accounts", {
        method: "POST",
        body: JSON.stringify({
          account_name: form.account_name,
          bank_name: form.bank_name,
          iban: cleanedIban,
          opening_balance: Number(form.opening_balance) || 0,
        }),
      });
      setOpenModal(false);
      setFormError(null);
      setForm({ account_name: "", bank_name: "", iban: "", opening_balance: "0" });
      setFeedback({ ok: true, text: res?.message || tr("تمت إضافة الحساب البنكي", "Bank account added") });
      await load();
      onChanged?.();
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : tr("تعذّرت إضافة الحساب البنكي", "Failed")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
        <div>
          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
            <Building2 className="w-4 h-4 text-brand" />
            <span>{tr("الحسابات البنكية والصناديق", "Bank & Cash Accounts")}</span>
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            {tr("إدارة الحسابات البنكية والأرصدة الافتتاحية.", "Manage bank accounts and opening balances.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setOpenModal(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("إضافة حساب بنكي", "Add Bank Account")}</span>
          </Button>
          <Button
            size="icon"
            variant="secondary"
            onClick={load}
            aria-label={tr("تحديث البيانات", "Refresh data")}
            title={tr("تحديث البيانات", "Refresh data")}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {hasNegative && (
        <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>
            {tr(
              "تنبيه مالي: يوجد حساب بنكي/نقدي برصيد سالب! يرجى مراجعة قيود الصرف والرصيد الافتتاحي.",
              "Financial Warning: One or more bank/cash accounts have a negative balance."
            )}
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-control border text-xs font-semibold ${
            feedback.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {accounts.map((acc) => (
          <div
            key={acc.id}
            className={`p-3.5 rounded-card border space-y-2 ${
              acc.is_negative ? "border-rose-300 bg-rose-50/40" : "border-line bg-surface-muted/40"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="font-mono text-2xs font-bold text-ink-muted">{acc.account_code}</span>
                <h4 className="text-xs font-bold text-ink truncate">{acc.account_name}</h4>
                {acc.bank_name && <p className="text-2xs text-ink-muted">{acc.bank_name}</p>}
              </div>
              {acc.is_negative ? (
                <Badge tone="danger">{tr("رصيد سالب", "Negative")}</Badge>
              ) : !acc.iban || !isValidSaudiIban(acc.iban) ? (
                <Badge tone="warning">{tr("ناقص آيبان", "Missing IBAN")}</Badge>
              ) : (
                <Badge tone="success">{tr("سليم", "Healthy")}</Badge>
              )}
            </div>
            <div dir="ltr" className="text-2xs font-mono text-ink-soft text-start truncate">
              {acc.iban || tr("لم يُسجّل آيبان بعد", "IBAN not set")}
            </div>
            <div className="flex items-baseline justify-between pt-2 border-t border-line text-xs">
              <span className="text-ink-muted">{tr("الرصيد الدفتري", "GL Balance")}</span>
              <SarAmount
                value={acc.current_balance}
                decimals={2}
                isAr={isAr}
                className={acc.is_negative ? "font-bold text-danger" : "font-bold text-ink"}
              />
            </div>
          </div>
        ))}
      </div>

      <Drawer
        open={openModal}
        onClose={() => setOpenModal(false)}
        title={tr("إضافة حساب بنكي للجمعية", "Add Organization Bank Account")}
        description={tr("يُنشأ كحساب فرعي تحت النقدية والبنوك مع قيد رصيد افتتاحي تلقائي.", "Created as a leaf bank account with optional opening balance JE.")}
        className="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpenModal(false)}>
              {tr("إلغاء", "Cancel")}
            </Button>
            <Button type="submit" form="add-bank-account-form" disabled={saving}>
              {saving ? tr("جارٍ الحفظ...", "Saving...") : tr("حفظ الحساب", "Save Account")}
            </Button>
          </div>
        }
      >
        <form id="add-bank-account-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {formError}
            </div>
          )}
          <Field label={tr("اسم الحساب في دليل الحسابات", "Account Name")} required>
            <Input
              type="text"
              required
              value={form.account_name}
              onChange={(e) => setForm({ ...form, account_name: e.target.value })}
            />
          </Field>
          <Field label={tr("اسم البنك", "Bank Name")} required>
            <SearchableSelect
              options={getReferenceOptions("saudi_bank", undefined, "name_ar")}
              value={form.bank_name}
              onChange={(val) => setForm({ ...form, bank_name: val })}
              placeholder={tr("اختر البنك من قائمة البنوك السعودية...", "Select Saudi bank...")}
              isAr={isAr}
              required
              onQuickCreate={(name) => quickCreateReference("saudi_bank", name, undefined, "name_ar")}
            />
          </Field>
          <Field label={tr("رقم الآيبان السعودي (SA + 22 رقماً)", "Saudi IBAN (SA + 22 digits)")} required>
            <Input
              type="text"
              dir="ltr"
              required
              pattern="^SA[0-9]{22}$"
              value={form.iban}
              onChange={(e) => setForm({ ...form, iban: e.target.value.toUpperCase() })}
              className="font-mono text-start"
            />
          </Field>
          <Field label={`${tr("الرصيد الافتتاحي", "Opening Balance")} (${currency})`}>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={form.opening_balance}
              onChange={(e) => setForm({ ...form, opening_balance: e.target.value })}
              className="font-mono"
            />
          </Field>
        </form>
      </Drawer>
    </SurfaceCard>
  );
}
