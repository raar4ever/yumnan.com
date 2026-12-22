"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import {
  FileText,
  Plus,
  Printer,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  QrCode,
  Building2,
  Calendar,
  CreditCard,
  User,
  X,
  RefreshCw,
  Search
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
  };
}

export function VouchersTab({ costCenters }: { costCenters: CostCenter[] }) {
  const { t, locale } = useLanguage();
  const [data, setData] = useState<VouchersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<"receipts" | "payments">("receipts");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Modals
  const [isNewReceiptOpen, setIsNewReceiptOpen] = useState(false);
  const [selectedVoucherForPrint, setSelectedVoucherForPrint] = useState<{
    type: "receipt" | "payment";
    voucher: ReceiptVoucher | PaymentVoucher;
  } | null>(null);

  // Form State
  const [receiptForm, setReceiptForm] = useState({
    donor_name: "",
    donor_phone: "",
    amount: "",
    cost_center_id: costCenters[0]?.id || "",
    payment_method: "bank_transfer",
    restriction_type: "unrestricted",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchVouchers = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/vouchers");
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (e) {
      console.error("Failed to load vouchers", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const handleCreateReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptForm.donor_name || !receiptForm.amount) return;

    try {
      setSubmitting(true);
      const res = await apiRequest("/tenant/receipt-vouchers", {
        method: "POST",
        body: JSON.stringify({
          ...receiptForm,
          amount: parseFloat(receiptForm.amount),
          cost_center_id: receiptForm.cost_center_id ? parseInt(String(receiptForm.cost_center_id)) : null,
        }),
      });

      if (res.success) {
        setIsNewReceiptOpen(false);
        setReceiptForm({
          donor_name: "",
          donor_phone: "",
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

  const filteredReceipts = data?.receipt_vouchers.filter((rv) => {
    const q = searchQuery.toLowerCase();
    return (
      rv.voucher_number.toLowerCase().includes(q) ||
      rv.donor_name.toLowerCase().includes(q) ||
      (rv.cost_center && rv.cost_center.center_name.toLowerCase().includes(q))
    );
  }) || [];

  const filteredPayments = data?.payment_vouchers.filter((pv) => {
    const q = searchQuery.toLowerCase();
    return (
      pv.voucher_number.toLowerCase().includes(q) ||
      pv.payee_name.toLowerCase().includes(q) ||
      (pv.cost_center && pv.cost_center.center_name.toLowerCase().includes(q))
    );
  }) || [];

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-zinc-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-semibold">{t("vouchers.all_receipts_total")}</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold font-mono text-zinc-900">
            {(data?.stats.total_receipts_amount || 0).toLocaleString()} {t("common.sar")}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-zinc-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-semibold">{t("vouchers.all_payments_total")}</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold font-mono text-zinc-900">
            {(data?.stats.total_payments_amount || 0).toLocaleString()} {t("common.sar")}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-zinc-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-semibold">{t("vouchers.receipts_count")}</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold font-mono text-zinc-900">
            {data?.stats.receipts_count || 0}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-zinc-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 mb-2">
            <span className="text-xs font-semibold">{t("vouchers.payments_count")}</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-bold font-mono text-zinc-900">
            {data?.stats.payments_count || 0}
          </div>
        </div>
      </div>

      {/* Sub-tabs & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-3 rounded-xl border border-zinc-200/80 shadow-2xs">
        <div className="flex items-center gap-1.5 p-1 bg-zinc-100 rounded-lg">
          <button
            onClick={() => setActiveSubTab("receipts")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === "receipts"
                ? "bg-white text-zinc-900 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t("vouchers.receipt_vouchers")} ({data?.stats.receipts_count || 0})
          </button>
          <button
            onClick={() => setActiveSubTab("payments")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeSubTab === "payments"
                ? "bg-white text-zinc-900 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t("vouchers.payment_vouchers")} ({data?.stats.payments_count || 0})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 text-zinc-400" />
            <input
              type="text"
              placeholder={t("common.search")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs ps-8 pe-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <button
            onClick={() => setIsNewReceiptOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-all shadow-2xs cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t("vouchers.new_receipt")}</span>
          </button>
        </div>
      </div>

      {/* Tables View */}
      {loading ? (
        <div className="flex items-center justify-center p-12 bg-white rounded-xl border border-zinc-200/80">
          <RefreshCw className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : activeSubTab === "receipts" ? (
        <div className="bg-white rounded-xl border border-zinc-200/80 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600">
                <tr>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.voucher_number")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.voucher_date")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.donor_name")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.cost_center")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.payment_method")}</th>
                  <th className="py-3 px-4 font-semibold text-end">{t("common.amount")}</th>
                  <th className="py-3 px-4 font-semibold text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-400">
                      {t("common.empty_state")}
                    </td>
                  </tr>
                ) : (
                  filteredReceipts.map((rv) => (
                    <tr key={rv.id} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-emerald-700">
                        {rv.voucher_number}
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{rv.voucher_date}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-zinc-900">{rv.donor_name}</div>
                        {rv.donor_phone && (
                          <div className="text-[11px] text-zinc-400 font-mono">{rv.donor_phone}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-zinc-600">
                        {rv.cost_center?.center_name || "-"}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/50">
                          {t(`vouchers.method_${rv.payment_method}`) || rv.payment_method}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-zinc-900 text-end">
                        {Number(rv.amount).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setSelectedVoucherForPrint({ type: "receipt", voucher: rv })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded text-[11px] font-medium transition-all cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 text-zinc-600" />
                          <span>{t("vouchers.print_voucher")}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-zinc-200/80 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600">
                <tr>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.voucher_number")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.voucher_date")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("beneficiaries.full_name")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("vouchers.cost_center")}</th>
                  <th className="py-3 px-4 font-semibold text-start">{t("sarie.iban")}</th>
                  <th className="py-3 px-4 font-semibold text-end">{t("common.amount")}</th>
                  <th className="py-3 px-4 font-semibold text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-400">
                      {t("common.empty_state")}
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((pv) => (
                    <tr key={pv.id} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-red-700">
                        {pv.voucher_number}
                      </td>
                      <td className="py-3 px-4 text-zinc-600">{pv.voucher_date}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-zinc-900">{pv.payee_name}</div>
                        {pv.beneficiary?.national_id && (
                          <div className="text-[11px] text-zinc-400 font-mono">
                            {pv.beneficiary.national_id}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-zinc-600">
                        {pv.cost_center?.center_name || "-"}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-zinc-500">
                        {pv.beneficiary?.iban || "-"}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-red-700 text-end">
                        {Number(pv.amount).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setSelectedVoucherForPrint({ type: "payment", voucher: pv })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded text-[11px] font-medium transition-all cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 text-zinc-600" />
                          <span>{t("vouchers.print_voucher")}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Receipt Voucher Modal */}
      {isNewReceiptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 bg-zinc-50/50">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-zinc-900 text-sm">
                  {t("vouchers.new_receipt")}
                </h3>
              </div>
              <button
                onClick={() => setIsNewReceiptOpen(false)}
                className="text-zinc-400 hover:text-zinc-700 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateReceipt} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  {t("vouchers.donor_name")} *
                </label>
                <input
                  type="text"
                  required
                  value={receiptForm.donor_name}
                  onChange={(e) => setReceiptForm({ ...receiptForm, donor_name: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {t("vouchers.donor_phone")}
                  </label>
                  <input
                    type="text"
                    value={receiptForm.donor_phone}
                    onChange={(e) => setReceiptForm({ ...receiptForm, donor_phone: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    placeholder="+9665xxxxxxxx"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {t("common.amount")} ({t("common.sar")}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={receiptForm.amount}
                    onChange={(e) => setReceiptForm({ ...receiptForm, amount: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {t("vouchers.cost_center")}
                  </label>
                  <select
                    value={receiptForm.cost_center_id}
                    onChange={(e) => setReceiptForm({ ...receiptForm, cost_center_id: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="">- {t("common.all")} -</option>
                    {costCenters.map((cc) => (
                      <option key={cc.id} value={cc.id}>
                        {cc.center_name} ({cc.center_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {t("vouchers.payment_method")}
                  </label>
                  <select
                    value={receiptForm.payment_method}
                    onChange={(e) => setReceiptForm({ ...receiptForm, payment_method: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="bank_transfer">{t("vouchers.method_bank")}</option>
                    <option value="online">{t("vouchers.method_online")}</option>
                    <option value="cash">{t("vouchers.method_cash")}</option>
                    <option value="pos">{t("vouchers.method_pos")}</option>
                    <option value="check">{t("vouchers.method_check")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  {t("vouchers.restriction_type")}
                </label>
                <select
                  value={receiptForm.restriction_type}
                  onChange={(e) => setReceiptForm({ ...receiptForm, restriction_type: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="unrestricted">{t("accounting.unrestricted")}</option>
                  <option value="temporarily_restricted">{t("accounting.temporarily_restricted")}</option>
                  <option value="permanently_restricted">{t("accounting.permanently_restricted")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  {t("vouchers.notes")}
                </label>
                <textarea
                  rows={2}
                  value={receiptForm.notes}
                  onChange={(e) => setReceiptForm({ ...receiptForm, notes: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsNewReceiptOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Printable Voucher Modal */}
      {selectedVoucherForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-2xl overflow-hidden print:p-0 print:border-none print:shadow-none">
            {/* Modal Actions Bar (hidden on print) */}
            <div className="flex items-center justify-between px-6 py-3 border-b border-zinc-100 bg-zinc-50 print:hidden">
              <span className="text-xs font-bold text-zinc-600">
                {t("vouchers.print_voucher")}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t("vouchers.print_voucher")}</span>
                </button>
                <button
                  onClick={() => setSelectedVoucherForPrint(null)}
                  className="text-zinc-400 hover:text-zinc-700 p-1 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Branded Official Certificate Sheet */}
            <div className="p-8 bg-white text-zinc-900 space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between border-b-2 border-emerald-600/30 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-6 h-6 text-emerald-700" />
                    <h2 className="text-lg font-black text-emerald-950">
                      {locale === "ar" ? t("public_portal.portal_title") : "Yumnan Model Orphan Care Association"}
                    </h2>
                  </div>
                  <div className="text-[11px] text-zinc-500 font-medium">
                    {locale === "ar" ? t("settings.type_ncnp_license") + " - 1024" : "License No. 1024 - National Center for Non-Profit Sector (NCNP)"}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono">
                    الرقم الضريبي: 310492817200003
                  </div>
                </div>

                <div className="text-end space-y-1 font-mono">
                  <div className="inline-block px-3 py-1 rounded bg-zinc-100 border border-zinc-200 text-xs font-black text-zinc-800">
                    {selectedVoucherForPrint.type === "receipt" ? "سند قبض رسمي معتمد" : "أمر صرف مساعدة معتمد"}
                  </div>
                  <div className="text-xs font-bold text-zinc-900">
                    {selectedVoucherForPrint.voucher.voucher_number}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {selectedVoucherForPrint.voucher.voucher_date}
                  </div>
                </div>
              </div>

              {/* Amount Highlight Banner */}
              <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs text-zinc-500 font-semibold block mb-0.5">
                    {t("common.amount")}
                  </span>
                  <span className="text-2xl font-black font-mono text-zinc-900">
                    {Number(selectedVoucherForPrint.voucher.amount).toLocaleString()} {t("common.sar")}
                  </span>
                </div>
                <div className="w-16 h-16 rounded-lg bg-white border border-zinc-200 flex items-center justify-center p-1 text-zinc-800">
                  <QrCode className="w-12 h-12" />
                </div>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-white">
                <div className="p-3 rounded-lg border border-zinc-100 bg-zinc-50/50 space-y-1">
                  <span className="text-zinc-400 block font-medium">
                    {selectedVoucherForPrint.type === "receipt" ? t("vouchers.donor_name") : t("beneficiaries.full_name")}
                  </span>
                  <span className="font-bold text-zinc-900 text-sm block">
                    {selectedVoucherForPrint.type === "receipt"
                      ? (selectedVoucherForPrint.voucher as ReceiptVoucher).donor_name
                      : (selectedVoucherForPrint.voucher as PaymentVoucher).payee_name}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-zinc-100 bg-zinc-50/50 space-y-1">
                  <span className="text-zinc-400 block font-medium">{t("vouchers.cost_center")}</span>
                  <span className="font-bold text-zinc-900 text-sm block">
                    {selectedVoucherForPrint.voucher.cost_center?.center_name || "-"}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-zinc-100 bg-zinc-50/50 space-y-1">
                  <span className="text-zinc-400 block font-medium">{t("vouchers.payment_method")}</span>
                  <span className="font-bold text-zinc-800 block uppercase">
                    {selectedVoucherForPrint.voucher.payment_method}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-zinc-100 bg-zinc-50/50 space-y-1">
                  <span className="text-zinc-400 block font-medium">{t("common.status")}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {selectedVoucherForPrint.voucher.status}
                  </span>
                </div>
              </div>

              {/* Verified Text */}
              <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200/50 text-[11px] text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t("vouchers.zatca_ncnp_verified")}</span>
              </div>

              {/* Signature Blocks */}
              <div className="pt-6 border-t border-zinc-200 grid grid-cols-3 gap-4 text-center text-xs">
                <div>
                  <div className="font-bold text-zinc-700 mb-8">{t("vouchers.accountant_sig")}</div>
                  <div className="h-0.5 w-24 mx-auto bg-zinc-300"></div>
                </div>
                <div>
                  <div className="font-bold text-zinc-700 mb-8">{t("vouchers.cfo_sig")}</div>
                  <div className="h-0.5 w-24 mx-auto bg-zinc-300"></div>
                </div>
                <div>
                  <div className="font-bold text-zinc-700 mb-8">{t("vouchers.ceo_sig")}</div>
                  <div className="h-0.5 w-24 mx-auto bg-zinc-300"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
