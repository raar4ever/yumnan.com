"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { KpiCard } from "../ui/KpiCard";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { OrgLogo, useActiveOrg } from "../ui/OrgLogo";
import {
  FileText,
  Plus,
  Printer,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  QrCode,
  Building2,
  X,
  RefreshCw,
  Search,
} from "lucide-react";

interface CostCenter {
  id: number;
  center_code: string;
  center_name: string;
}

interface ReceiptVoucher {
  id: number;
  voucher_number: string;
  voucher_date: string;
  amount: number;
  donor_name: string;
  donor_phone: string | null;
  payment_method: string;
  cost_center_id: number | null;
  restriction_type: string;
  notes: string | null;
  status: string;
  journal_entry_id?: number | null;
  journal_entry?: { id: number; entry_number: string } | null;
  cost_center?: CostCenter;
}

interface PaymentVoucher {
  id: number;
  voucher_number: string;
  voucher_date: string;
  amount: number;
  payee_name: string;
  beneficiary_id: number | null;
  cost_center_id: number | null;
  payment_method: string;
  status: string;
  beneficiary?: {
    id: number;
    full_name: string;
    national_id: string;
    iban: string | null;
    bank_name: string | null;
  };
  cost_center?: CostCenter;
  approver?: {
    id: number;
    name: string;
  };
}

interface VouchersData {
  receipt_vouchers: ReceiptVoucher[];
  payment_vouchers: PaymentVoucher[];
  stats: {
    total_receipts_amount: number;
    total_payments_amount: number;
    receipts_count: number;
    payments_count: number;
    unposted_receipts_count?: number;
  };
}

type VoucherSubTab = "receipts" | "waqf_receipts" | "payments";
type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

interface ReceiptFormState {
  donor_id: string;
  donor_name: string;
  donor_phone: string;
  campaign_id: string;
  amount: string;
  cost_center_id: string | number;
  payment_method: string;
  restriction_type: string;
  notes: string;
}

const RECEIPT_FORM_ID = "new-receipt-voucher-form";

export function VouchersTab({ costCenters }: { costCenters: CostCenter[] }) {
  const activeOrg = useActiveOrg();
  const { t, locale } = useLanguage();
  const { data: master } = useMasterData();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const currency = tr("ر.س", "SAR");

  const [data, setData] = useState<VouchersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<VoucherSubTab>("receipts");
  const [searchQuery, setSearchQuery] = useState("");

  // Drawer & Print Preview
  const [isNewReceiptOpen, setIsNewReceiptOpen] = useState(false);
  const [selectedVoucherForPrint, setSelectedVoucherForPrint] = useState<{
    type: "receipt" | "payment";
    voucher: ReceiptVoucher | PaymentVoucher;
  } | null>(null);

  // Form State
  const [receiptForm, setReceiptForm] = useState<ReceiptFormState>({
    donor_id: "",
    donor_name: "",
    donor_phone: "",
    campaign_id: "",
    amount: "",
    cost_center_id: costCenters[0]?.id || "",
    payment_method: "bank_transfer",
    restriction_type: "unrestricted",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [postingVoucherId, setPostingVoucherId] = useState<number | "all" | null>(null);
  const [voucherFeedback, setVoucherFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handlePostReceiptVoucher = async (id: number) => {
    setPostingVoucherId(id);
    setVoucherFeedback(null);
    try {
      const res = await apiRequest<{ success?: boolean; message?: string }>(
        `/tenant/receipt-vouchers/${id}/post`,
        { method: "POST", body: JSON.stringify({}) }
      );
      setVoucherFeedback({ ok: true, text: res?.message || tr("تم ترحيل السند للمحاسبة", "Voucher posted") });
      await fetchVouchers();
    } catch (err: unknown) {
      setVoucherFeedback({
        ok: false,
        text: err instanceof Error ? err.message : tr("تعذّر ترحيل السند", "Failed to post voucher"),
      });
    } finally {
      setPostingVoucherId(null);
    }
  };

  const handlePostAllUnposted = async () => {
    setPostingVoucherId("all");
    setVoucherFeedback(null);
    try {
      const res = await apiRequest<{ success?: boolean; message?: string }>(
        "/tenant/receipt-vouchers/post-all",
        { method: "POST", body: JSON.stringify({}) }
      );
      setVoucherFeedback({ ok: true, text: res?.message || tr("تم ترحيل السندات غير المرحّلة", "Unposted vouchers posted") });
      await fetchVouchers();
    } catch (err: unknown) {
      setVoucherFeedback({
        ok: false,
        text: err instanceof Error ? err.message : tr("تعذّر الترحيل الجماعي", "Failed to post vouchers"),
      });
    } finally {
      setPostingVoucherId(null);
    }
  };

  const fetchVouchers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/vouchers");
      if (res.success && res.data) {
        setData(res.data as VouchersData);
      }
    } catch (e) {
      console.error("Failed to load vouchers", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/tenant/vouchers")
      .then((res) => {
        if (active && res.success && res.data) {
          setData(res.data as VouchersData);
        }
      })
      .catch((e) => {
        console.error("Failed to load vouchers", e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedVoucherForPrint) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedVoucherForPrint(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedVoucherForPrint]);

  const paymentMethodLabel = (method: string): string => {
    const map: Record<string, string> = {
      bank_transfer: tr("تحويل بنكي", "Bank transfer"),
      bank: tr("تحويل بنكي", "Bank transfer"),
      online: tr("دفع إلكتروني", "Online"),
      cash: tr("نقدي", "Cash"),
      pos: tr("نقطة بيع", "POS"),
      check: tr("شيك", "Check"),
      mada: tr("مدى", "Mada"),
      apple_pay: "Apple Pay",
      credit_card: tr("بطاقة ائتمانية", "Credit card"),
      sarie: tr("تحويل سريع", "SARIE transfer"),
    };
    return map[method.toLowerCase()] || method;
  };

  const voucherStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const normalized = status.toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      approved: { label: tr("معتمد", "Approved"), tone: "success" },
      issued: { label: tr("صادر", "Issued"), tone: "success" },
      completed: { label: tr("مكتمل", "Completed"), tone: "success" },
      paid: { label: tr("مدفوع", "Paid"), tone: "success" },
      posted: { label: tr("مرحّل", "Posted"), tone: "success" },
      pending: { label: tr("معلّق", "Pending"), tone: "warning" },
      draft: { label: tr("مسودة", "Draft"), tone: "neutral" },
      cancelled: { label: tr("ملغي", "Cancelled"), tone: "danger" },
      void: { label: tr("ملغي", "Void"), tone: "danger" },
      rejected: { label: tr("مرفوض", "Rejected"), tone: "danger" },
    };
    return map[normalized] || { label: status, tone: "neutral" };
  };

  const handleCreateReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptForm.donor_name || !receiptForm.amount) return;

    try {
      setSubmitting(true);
      const res = await apiRequest("/tenant/receipt-vouchers", {
        method: "POST",
        body: JSON.stringify({
          ...receiptForm,
          donor_id: receiptForm.donor_id ? parseInt(receiptForm.donor_id, 10) : null,
          campaign_id: receiptForm.campaign_id ? parseInt(receiptForm.campaign_id, 10) : null,
          amount: parseFloat(receiptForm.amount),
          cost_center_id: receiptForm.cost_center_id
            ? parseInt(String(receiptForm.cost_center_id), 10)
            : null,
        }),
      });

      if (res.success) {
        setIsNewReceiptOpen(false);
        setReceiptForm({
          donor_id: "",
          donor_name: "",
          donor_phone: "",
          campaign_id: "",
          amount: "",
          cost_center_id: costCenters[0]?.id || "",
          payment_method: "bank_transfer",
          restriction_type: "unrestricted",
          notes: "",
        });
        await fetchVouchers();
      }
    } catch (e) {
      console.error("Error creating receipt voucher", e);
    } finally {
      setSubmitting(false);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const allReceipts = data?.receipt_vouchers || [];
  const donationReceipts = allReceipts.filter((rv) => !rv.voucher_number.startsWith("RV-WQF"));
  const waqfReceipts = allReceipts.filter((rv) => rv.voucher_number.startsWith("RV-WQF"));

  const filterReceiptList = (list: ReceiptVoucher[]) =>
    list.filter((rv) => {
      if (!normalizedQuery) return true;
      return (
        rv.voucher_number.toLowerCase().includes(normalizedQuery) ||
        rv.donor_name.toLowerCase().includes(normalizedQuery) ||
        Boolean(rv.cost_center && rv.cost_center.center_name.toLowerCase().includes(normalizedQuery))
      );
    });

  const filteredReceipts = filterReceiptList(donationReceipts);
  const filteredWaqfReceipts = filterReceiptList(waqfReceipts);

  const filteredPayments =
    data?.payment_vouchers.filter((pv) => {
      if (!normalizedQuery) return true;
      return (
        pv.voucher_number.toLowerCase().includes(normalizedQuery) ||
        pv.payee_name.toLowerCase().includes(normalizedQuery) ||
        Boolean(pv.cost_center && pv.cost_center.center_name.toLowerCase().includes(normalizedQuery))
      );
    }) || [];

  const printStatus = selectedVoucherForPrint
    ? voucherStatusMeta(selectedVoucherForPrint.voucher.status)
    : null;

  const donationReceiptsTotal = donationReceipts.reduce((sum, rv) => sum + Number(rv.amount || 0), 0);
  const waqfReceiptsTotal = waqfReceipts.reduce((sum, rv) => sum + Number(rv.amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={tr("سندات التبرع", "Donation receipts")}
          value={donationReceiptsTotal.toLocaleString("en-US")}
          unit={currency}
          subtext={tr(`${donationReceipts.length} سند تبرع`, `${donationReceipts.length} donation vouchers`)}
          tone="emerald"
          icon={<TrendingUp className="w-5 h-5" />}
        />
        <KpiCard
          label={tr("إيرادات الأوقاف", "Waqf rent receipts")}
          value={waqfReceiptsTotal.toLocaleString("en-US")}
          unit={currency}
          subtext={tr(`${waqfReceipts.length} سند وقف — منفصل عن التبرعات`, `${waqfReceipts.length} Waqf vouchers`)}
          tone="sky"
          icon={<FileText className="w-5 h-5" />}
        />
        <KpiCard
          label={tr("إجمالي أوامر الصرف", "Total payments")}
          value={(data?.stats.total_payments_amount || 0).toLocaleString("en-US")}
          unit={currency}
          tone="rose"
          icon={<TrendingDown className="w-5 h-5" />}
        />
        <KpiCard
          label={tr("أوامر الصرف", "Payments count")}
          value={data?.stats.payments_count || 0}
          tone="amber"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
      </div>

      {/* Sub-tabs & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <Tabs
          value={activeSubTab}
          onChange={setActiveSubTab}
          items={[
            {
              id: "receipts",
              label: tr("سندات التبرع", "Donation vouchers"),
              icon: TrendingUp,
              count: donationReceipts.length,
            },
            {
              id: "waqf_receipts",
              label: tr("سندات الأوقاف", "Waqf receipts"),
              icon: FileText,
              count: waqfReceipts.length,
            },
            {
              id: "payments",
              label: tr("أوامر الصرف", "Payment vouchers"),
              icon: TrendingDown,
              count: data?.stats.payments_count || 0,
            },
          ]}
        />

        <div className="flex flex-wrap items-end gap-2">
          <Field label={tr("بحث", "Search")} className="w-full sm:w-64">
            <div className="relative">
              <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-ink-muted pointer-events-none" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ps-9"
              />
            </div>
          </Field>

          <Button
            variant="secondary"
            size="icon"
            onClick={fetchVouchers}
            aria-label={tr("تحديث البيانات", "Refresh data")}
            title={tr("تحديث البيانات", "Refresh data")}
            className="h-10 w-10"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>

          {(data?.stats.unposted_receipts_count ?? 0) > 0 && (
            <Button
              variant="accent"
              disabled={postingVoucherId === "all"}
              onClick={handlePostAllUnposted}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {postingVoucherId === "all"
                  ? tr("جارٍ الترحيل...", "Posting...")
                  : tr(
                      `ترحيل غير المرحّلة (${data?.stats.unposted_receipts_count})`,
                      `Post unposted (${data?.stats.unposted_receipts_count})`
                    )}
              </span>
            </Button>
          )}

          <Button onClick={() => setIsNewReceiptOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>{tr("سند قبض جديد", "New receipt")}</span>
          </Button>
        </div>
      </div>

      {voucherFeedback && (
        <div
          className={`p-3 rounded-control border text-xs font-semibold ${
            voucherFeedback.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {voucherFeedback.text}
        </div>
      )}

      {/* Tables View */}
      {loading ? (
        <SurfaceCard className="flex items-center justify-center py-14">
          <RefreshCw className="w-6 h-6 animate-spin text-brand" />
        </SurfaceCard>
      ) : activeSubTab === "receipts" || activeSubTab === "waqf_receipts" ? (
        (activeSubTab === "waqf_receipts" ? filteredWaqfReceipts : filteredReceipts).length === 0 ? (
          <EmptyState
            icon={FileText}
            title={
              activeSubTab === "waqf_receipts"
                ? tr("لا توجد سندات أوقاف", "No Waqf receipts")
                : tr("لا توجد سندات تبرع", "No donation vouchers")
            }
            description={
              normalizedQuery
                ? tr("لم نعثر على نتائج مطابقة لبحثك.", "No matching vouchers found.")
                : activeSubTab === "waqf_receipts"
                ? tr("تظهر هنا سندات تحصيل إيجارات الأوقاف منفصلة عن التبرعات.", "Waqf rent receipts appear here separately from donations.")
                : tr("أصدر أول سند قبض لتوثيق التبرعات.", "Issue your first receipt voucher to record donations.")
            }
            action={
              !normalizedQuery && activeSubTab === "receipts" ? (
                <Button onClick={() => setIsNewReceiptOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{tr("سند قبض جديد", "New receipt")}</span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <SurfaceCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                    <th className="py-3 px-4 text-start">{tr("رقم السند", "Voucher #")}</th>
                    <th className="py-3 px-4 text-start">{tr("التاريخ", "Date")}</th>
                    <th className="py-3 px-4 text-start">
                      {activeSubTab === "waqf_receipts" ? tr("المستأجر / الجهة", "Tenant / Party") : tr("المتبرع", "Donor")}
                    </th>
                    <th className="py-3 px-4 text-start">{tr("مركز التكلفة", "Cost center")}</th>
                    <th className="py-3 px-4 text-start">{tr("طريقة الدفع", "Method")}</th>
                    <th className="py-3 px-4 text-start">{tr("الترحيل", "GL Status")}</th>
                    <th className="py-3 px-4 text-end">{tr("المبلغ", "Amount")}</th>
                    <th className="py-3 px-4 text-center">{tr("إجراء", "Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(activeSubTab === "waqf_receipts" ? filteredWaqfReceipts : filteredReceipts).map((rv) => (
                    <tr key={rv.id} className="hover:bg-surface-muted/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-success">
                        {rv.voucher_number}
                      </td>
                      <td className="py-3 px-4 text-ink-soft tabular-nums">{rv.voucher_date}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink">{rv.donor_name}</div>
                        {rv.donor_phone && (
                          <div dir="ltr" className="text-2xs text-ink-muted font-mono text-start">
                            {rv.donor_phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-ink-soft">
                        {rv.cost_center?.center_name || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone="info">{paymentMethodLabel(rv.payment_method)}</Badge>
                      </td>
                      <td className="py-3 px-4">
                        {rv.journal_entry_id ? (
                          <Badge tone="success" className="font-mono text-[10px]">
                            {rv.journal_entry?.entry_number || tr("مرحّل", "Posted")}
                          </Badge>
                        ) : (
                          <Badge tone="warning">{tr("غير مرحّل", "Unposted")}</Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-ink text-end tabular-nums">
                        {Number(rv.amount).toLocaleString("en-US")} {currency}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {!rv.journal_entry_id && (
                            <Button
                              variant="accent"
                              size="sm"
                              disabled={postingVoucherId === rv.id}
                              onClick={() => handlePostReceiptVoucher(rv.id)}
                            >
                              {postingVoucherId === rv.id ? "..." : tr("ترحيل", "Post")}
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelectedVoucherForPrint({ type: "receipt", voucher: rv })}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{tr("طباعة", "Print")}</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        )
      ) : filteredPayments.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={tr("لا توجد أوامر صرف", "No payment vouchers")}
          description={
            normalizedQuery
              ? tr("لم نعثر على نتائج مطابقة لبحثك.", "No matching vouchers found.")
              : tr("ستظهر هنا أوامر الصرف المعتمدة للمستفيدين.", "Approved payment vouchers will appear here.")
          }
        />
      ) : (
        <SurfaceCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                  <th className="py-3 px-4 text-start">{tr("رقم الأمر", "Voucher #")}</th>
                  <th className="py-3 px-4 text-start">{tr("التاريخ", "Date")}</th>
                  <th className="py-3 px-4 text-start">{tr("المستفيد", "Payee")}</th>
                  <th className="py-3 px-4 text-start">{tr("مركز التكلفة", "Cost center")}</th>
                  <th className="py-3 px-4 text-start">{tr("الآيبان", "IBAN")}</th>
                  <th className="py-3 px-4 text-end">{tr("المبلغ", "Amount")}</th>
                  <th className="py-3 px-4 text-center">{tr("إجراء", "Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredPayments.map((pv) => (
                  <tr key={pv.id} className="hover:bg-surface-muted/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-danger">
                      {pv.voucher_number}
                    </td>
                    <td className="py-3 px-4 text-ink-soft tabular-nums">{pv.voucher_date}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink">{pv.payee_name}</div>
                      {pv.beneficiary?.national_id && (
                        <div className="text-2xs text-ink-muted font-mono">
                          {pv.beneficiary.national_id}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-ink-soft">
                      {pv.cost_center?.center_name || "—"}
                    </td>
                    <td dir="ltr" className="py-3 px-4 font-mono text-2xs text-ink-muted text-start">
                      {pv.beneficiary?.iban || "—"}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-danger text-end tabular-nums">
                      {Number(pv.amount).toLocaleString("en-US")} {currency}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedVoucherForPrint({ type: "payment", voucher: pv })}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{tr("طباعة", "Print")}</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}

      {/* New Receipt Voucher Drawer */}
      <Drawer
        open={isNewReceiptOpen}
        onClose={() => setIsNewReceiptOpen(false)}
        title={tr("سند قبض جديد", "New receipt voucher")}
        description={tr("توثيق تبرع جديد وإصدار سند قبض رسمي.", "Record a donation and issue an official receipt.")}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={RECEIPT_FORM_ID}
              disabled={submitting}
              className="flex-1"
            >
              {submitting ? tr("جارٍ الحفظ...", "Saving...") : tr("حفظ وإصدار", "Save & issue")}
            </Button>
            <Button variant="secondary" onClick={() => setIsNewReceiptOpen(false)}>
              {tr("إلغاء", "Cancel")}
            </Button>
          </div>
        }
      >
        <form id={RECEIPT_FORM_ID} onSubmit={handleCreateReceipt} className="space-y-4">
          <Field label={tr("المتبرع", "Donor")} required>
            <SearchableSelect
              options={master.donors.map((d) => ({
                value: String(d.id),
                label: d.name,
                sublabel: d.phone || undefined,
              }))}
              value={receiptForm.donor_id}
              onChange={(val) => {
                const found = master.donors.find((d) => String(d.id) === val);
                setReceiptForm({
                  ...receiptForm,
                  donor_id: val,
                  donor_name: found?.name || "",
                  donor_phone: found?.phone ? sanitizeSaudiPhone(found.phone) : receiptForm.donor_phone,
                });
              }}
              placeholder={tr("اختر المتبرع من السجل...", "Select donor...")}
              isAr={isAr}
              required
            />
          </Field>

          <Field label={tr("الحملة (اختياري)", "Campaign (Optional)")}>
            <SearchableSelect
              options={master.campaigns.map((c) => ({
                value: String(c.id),
                label: c.title,
                sublabel: c.code,
              }))}
              value={receiptForm.campaign_id}
              onChange={(val) => {
                const camp = master.campaigns.find((c) => String(c.id) === val);
                setReceiptForm({
                  ...receiptForm,
                  campaign_id: val,
                  cost_center_id: camp?.cost_center_id ? String(camp.cost_center_id) : receiptForm.cost_center_id,
                });
              }}
              placeholder={tr("اختر الحملة...", "Select campaign...")}
              isAr={isAr}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("رقم الجوال", "Phone number")}>
              <Input
                type="text"
                dir="ltr"
                value={receiptForm.donor_phone}
                maxLength={10}
                inputMode="numeric"
                pattern="05[0-9]{8}"
                placeholder="05XXXXXXXX"
                onChange={(e) => setReceiptForm({ ...receiptForm, donor_phone: sanitizeSaudiPhone(e.target.value) })}
              />
            </Field>
            <Field label={`${tr("المبلغ", "Amount")} (${currency})`} required>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                className="font-mono font-bold"
                value={receiptForm.amount}
                onChange={(e) => setReceiptForm({ ...receiptForm, amount: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("مركز التكلفة", "Cost center")}>
              <Select
                value={receiptForm.cost_center_id}
                onChange={(e) => setReceiptForm({ ...receiptForm, cost_center_id: e.target.value })}
              >
                <option value="">{tr("عام (الكل)", "General")}</option>
                {costCenters.map((cc) => (
                  <option key={cc.id} value={cc.id}>
                    {cc.center_name} ({cc.center_code})
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={tr("طريقة الدفع", "Payment method")}>
              <Select
                value={receiptForm.payment_method}
                onChange={(e) => setReceiptForm({ ...receiptForm, payment_method: e.target.value })}
              >
                <option value="bank_transfer">{paymentMethodLabel("bank_transfer")}</option>
                <option value="online">{paymentMethodLabel("online")}</option>
                <option value="cash">{paymentMethodLabel("cash")}</option>
                <option value="pos">{paymentMethodLabel("pos")}</option>
                <option value="check">{paymentMethodLabel("check")}</option>
              </Select>
            </Field>
          </div>

          <Field label={tr("نوع التقييد", "Restriction type")}>
            <Select
              value={receiptForm.restriction_type}
              onChange={(e) => setReceiptForm({ ...receiptForm, restriction_type: e.target.value })}
            >
              <option value="unrestricted">{tr("غير مقيّد", "Unrestricted")}</option>
              <option value="temporarily_restricted">
                {tr("مقيّد مؤقتاً", "Temporarily restricted")}
              </option>
              <option value="permanently_restricted">
                {tr("مقيّد دائماً", "Permanently restricted")}
              </option>
            </Select>
          </Field>

          <Field label={tr("الملاحظات", "Notes")}>
            <Textarea
              rows={3}
              value={receiptForm.notes}
              onChange={(e) => setReceiptForm({ ...receiptForm, notes: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      {/* Official Printable Voucher Modal */}
      {selectedVoucherForPrint && printStatus && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-night/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={tr("معاينة وطباعة السند", "Voucher print preview")}
        >
          <div className="bg-surface rounded-card border border-line shadow-pop w-full max-w-2xl overflow-hidden print:p-0 print:border-none print:shadow-none">
            {/* Modal Actions Bar (hidden on print) */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-line bg-surface-muted print:hidden">
              <span className="text-sm font-bold text-ink">
                {tr("السند الرسمي", "Official voucher")}
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>{tr("طباعة", "Print")}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedVoucherForPrint(null)}
                  aria-label={tr("إغلاق", "Close")}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Branded Official Certificate Sheet */}
            <div className="p-8 bg-surface text-ink space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b-2 border-brand/25 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <OrgLogo
                    logoUrl={activeOrg?.portal_logo_url}
                    name={activeOrg?.ngo_name || t("brand.name")}
                    size="md"
                  />
                  <div className="space-y-0.5 min-w-0">
                    <h2 className="text-lg font-semibold text-brand truncate">
                      {activeOrg?.ngo_name || t("brand.name")}
                    </h2>
                    <div className="text-2xs text-ink-muted font-medium">
                      {tr("سند محاسبي رسمي صادر عبر منصة يُمنان", "Official accounting voucher issued via Yumnan")}
                    </div>
                  </div>
                </div>

                <div className="text-end space-y-1.5 font-mono shrink-0">
                  <Badge tone={selectedVoucherForPrint.type === "receipt" ? "brand" : "danger"}>
                    {selectedVoucherForPrint.type === "receipt"
                      ? tr("سند قبض رسمي", "Official receipt")
                      : tr("أمر صرف معتمد", "Payment order")}
                  </Badge>
                  <div className="text-xs font-bold text-ink">
                    {selectedVoucherForPrint.voucher.voucher_number}
                  </div>
                  {selectedVoucherForPrint.type === "receipt" &&
                    (selectedVoucherForPrint.voucher as ReceiptVoucher).journal_entry?.entry_number && (
                      <div className="text-2xs font-bold text-brand">
                        {tr("مرجع القيد:", "GL Ref:")}{" "}
                        {(selectedVoucherForPrint.voucher as ReceiptVoucher).journal_entry?.entry_number}
                      </div>
                    )}
                  <div className="text-2xs text-ink-muted">
                    {selectedVoucherForPrint.voucher.voucher_date}
                  </div>
                </div>
              </div>

              {/* Amount Highlight Banner */}
              <div className="bg-surface-muted border border-line rounded-card p-4 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-ink-muted font-semibold block mb-0.5">
                    {tr("المبلغ", "Amount")}
                  </span>
                  <span className="text-2xl font-semibold font-mono text-ink tabular-nums">
                    {Number(selectedVoucherForPrint.voucher.amount).toLocaleString("en-US")}{" "}
                    {currency}
                  </span>
                </div>
                <div className="w-16 h-16 rounded-control bg-surface border border-line flex items-center justify-center p-1 text-ink">
                  <QrCode className="w-12 h-12" />
                </div>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3 rounded-control border border-line bg-surface-muted/50 space-y-1">
                  <span className="text-ink-muted block font-medium">
                    {selectedVoucherForPrint.type === "receipt"
                      ? tr("اسم المتبرع", "Donor name")
                      : tr("اسم المستفيد", "Payee name")}
                  </span>
                  <span className="font-bold text-ink text-sm block">
                    {selectedVoucherForPrint.type === "receipt"
                      ? (selectedVoucherForPrint.voucher as ReceiptVoucher).donor_name
                      : (selectedVoucherForPrint.voucher as PaymentVoucher).payee_name}
                  </span>
                </div>

                <div className="p-3 rounded-control border border-line bg-surface-muted/50 space-y-1">
                  <span className="text-ink-muted block font-medium">
                    {tr("مركز التكلفة", "Cost center")}
                  </span>
                  <span className="font-bold text-ink text-sm block">
                    {selectedVoucherForPrint.voucher.cost_center?.center_name || "—"}
                  </span>
                </div>

                <div className="p-3 rounded-control border border-line bg-surface-muted/50 space-y-1">
                  <span className="text-ink-muted block font-medium">
                    {tr("طريقة الدفع", "Payment method")}
                  </span>
                  <span className="font-bold text-ink block">
                    {paymentMethodLabel(selectedVoucherForPrint.voucher.payment_method)}
                  </span>
                </div>

                <div className="p-3 rounded-control border border-line bg-surface-muted/50 space-y-1">
                  <span className="text-ink-muted block font-medium">
                    {tr("الحالة", "Status")}
                  </span>
                  <Badge tone={printStatus.tone}>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{printStatus.label}</span>
                  </Badge>
                </div>
              </div>

              {/* Verified Text */}
              <div className="p-3 rounded-control bg-success-soft border border-success/20 text-2xs text-success flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t("vouchers.zatca_ncnp_verified")}</span>
              </div>

              {/* Signature Blocks */}
              <div className="pt-6 border-t border-line grid grid-cols-3 gap-4 text-center text-xs">
                <div>
                  <div className="font-bold text-ink-soft mb-8">{t("vouchers.accountant_sig")}</div>
                  <div className="h-0.5 w-24 mx-auto bg-line-strong" />
                </div>
                <div>
                  <div className="font-bold text-ink-soft mb-8">{t("vouchers.cfo_sig")}</div>
                  <div className="h-0.5 w-24 mx-auto bg-line-strong" />
                </div>
                <div>
                  <div className="font-bold text-ink-soft mb-8">{t("vouchers.ceo_sig")}</div>
                  <div className="h-0.5 w-24 mx-auto bg-line-strong" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
