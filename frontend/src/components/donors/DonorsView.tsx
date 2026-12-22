"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { 
  Heart, 
  Building, 
  RefreshCw, 
  Plus, 
  Search, 
  X, 
  Award, 
  Landmark, 
  DollarSign, 
  Sparkles,
  Phone,
  Mail,
  Printer,
  QrCode,
  FileText,
  CheckCircle,
  AlertCircle,
  Clock,
  Send,
  Calendar,
  Gift,
  Check,
  ShoppingBag,
  ExternalLink,
  Receipt,
  Pencil
} from "lucide-react";

interface DonorItem {
  id: number;
  name: string;
  donor_type: string;
  donor_tier: string;
  phone: string | null;
  email: string | null;
  total_contributions: number;
}

interface AwqafItem {
  id: number;
  waqf_name: string;
  waqf_deed_number: string;
  annual_rental_value: number;
  waqf_condition_text: string;
  cost_center?: {
    id: number;
    center_name: string;
  };
}

interface WaqfLeaseInstallmentItem {
  id: number;
  waqf_lease_id: number;
  installment_number: number;
  due_date: string;
  amount: number;
  paid_amount: number;
  paid_at: string | null;
  payment_method: string | null;
  receipt_voucher_number: string | null;
  status: "pending" | "paid" | "overdue" | "partially_paid";
  notes: string | null;
}

interface WaqfLeaseItem {
  id: number;
  awqaf_asset_id: number | null;
  contract_number: string;
  tenant_name: string;
  tenant_id_number: string | null;
  tenant_phone: string;
  unit_name: string;
  annual_rent: number;
  payment_frequency: "annual" | "semi_annual" | "quarterly" | "monthly";
  start_date: string;
  end_date: string;
  total_due: number;
  total_collected: number;
  status: "active" | "expired" | "terminated" | "pending_payment";
  notes: string | null;
  awqaf_asset?: AwqafItem;
  installments: WaqfLeaseInstallmentItem[];
}

interface DonationCartItem {
  id: number;
  cart_token: string;
  donor_name: string;
  donor_phone: string;
  donor_email: string | null;
  program_name: string;
  amount: number;
  is_gift: boolean;
  recipient_name: string | null;
  recipient_phone: string | null;
  occasion: string | null;
  gift_message: string | null;
  gift_card_theme: string;
  status: "pending" | "completed" | "abandoned" | "recovered";
  abandoned_at: string | null;
  last_reminded_at: string | null;
  reminder_count: number;
  completed_at: string | null;
  receipt_voucher?: {
    voucher_number: string;
    amount: number;
    voucher_date: string;
  } | null;
}

interface DonorDataResponse {
  donors: DonorItem[];
  awqaf: AwqafItem[];
  metrics: {
    total_donors: number;
    total_contributions: number;
    total_awqaf_assets: number;
    total_annual_rental: number;
  };
}

export function DonorsView() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"donors" | "awqaf" | "leases" | "carts">("donors");
  const [data, setData] = useState<DonorDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Waqf Leases State
  const [leases, setLeases] = useState<WaqfLeaseItem[]>([]);
  const [leaseMetrics, setLeaseMetrics] = useState<any>(null);
  const [loadingLeases, setLoadingLeases] = useState(false);
  const [isLeaseModalOpen, setIsLeaseModalOpen] = useState(false);
  const [submittingLease, setSubmittingLease] = useState(false);
  const [leaseForm, setLeaseForm] = useState({
    awqaf_asset_id: 1,
    tenant_name: "",
    tenant_id_number: "",
    tenant_phone: "",
    unit_name: "",
    annual_rent: 60000,
    payment_frequency: "quarterly" as "annual" | "semi_annual" | "quarterly" | "monthly",
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split("T")[0],
    notes: "",
  });

  // Installments Management & Collection
  const [selectedLeaseForInstallments, setSelectedLeaseForInstallments] = useState<WaqfLeaseItem | null>(null);
  const [showInstallmentsModal, setShowInstallmentsModal] = useState(false);
  const [selectedInstallmentForCollect, setSelectedInstallmentForCollect] = useState<WaqfLeaseInstallmentItem | null>(null);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [submittingCollect, setSubmittingCollect] = useState(false);
  const [collectForm, setCollectForm] = useState({
    amount: 0,
    payment_method: "bank_transfer" as "bank_transfer" | "mada" | "cash" | "cheque",
    notes: "",
  });
  const [collectedVoucher, setCollectedVoucher] = useState<any | null>(null);

  // Abandoned Carts State
  const [carts, setCarts] = useState<DonationCartItem[]>([]);
  const [cartMetrics, setCartMetrics] = useState<any>(null);
  const [loadingCarts, setLoadingCarts] = useState(false);
  const [remindingCartId, setRemindingCartId] = useState<number | null>(null);
  const [reminderToast, setReminderToast] = useState<string | null>(null);

  // Donor Statement Modal State
  const [statementDonor, setStatementDonor] = useState<DonorItem | null>(null);
  const [statementVouchers, setStatementVouchers] = useState<any[]>([]);
  const [loadingStatement, setLoadingStatement] = useState(false);
  const [showStatementModal, setShowStatementModal] = useState(false);

  // Waqf Conditions Modal State
  const [selectedWaqfForConditions, setSelectedWaqfForConditions] = useState<AwqafItem | null>(null);
  const [showWaqfDetailsModal, setShowWaqfDetailsModal] = useState(false);

  // New Donor Modal State
  const [isDonorModalOpen, setIsDonorModalOpen] = useState(false);
  const [submittingDonor, setSubmittingDonor] = useState(false);
  const [donorForm, setDonorForm] = useState({
    name: "",
    donor_type: "individual",
    donor_tier: "regular",
    phone: "",
    email: "",
    total_contributions: 10000,
  });

  // New Waqf Modal State
  const [isWaqfModalOpen, setIsWaqfModalOpen] = useState(false);
  const [submittingWaqf, setSubmittingWaqf] = useState(false);
  const [waqfForm, setWaqfForm] = useState({
    waqf_name: "",
    waqf_deed_number: "",
    annual_rental_value: 150000,
    waqf_condition_text: "",
  });

  // Edit Donor Modal State
  const [editingDonor, setEditingDonor] = useState<DonorItem | null>(null);
  const [submittingEditDonor, setSubmittingEditDonor] = useState(false);
  const [editDonorForm, setEditDonorForm] = useState({
    name: "",
    donor_type: "individual",
    donor_tier: "regular",
    phone: "",
    email: "",
    total_contributions: 0,
  });

  const handleOpenEditDonor = (donor: DonorItem) => {
    setEditingDonor(donor);
    setEditDonorForm({
      name: donor.name,
      donor_type: donor.donor_type || "individual",
      donor_tier: donor.donor_tier || "regular",
      phone: donor.phone || "",
      email: donor.email || "",
      total_contributions: Number(donor.total_contributions) || 0,
    });
  };

  const handleUpdateDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDonor) return;
    setSubmittingEditDonor(true);
    try {
      const res = await apiRequest(`/tenant/donors/${editingDonor.id}`, {
        method: "PUT",
        body: JSON.stringify(editDonorForm),
      });
      if (res.success) {
        setEditingDonor(null);
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to update donor", e);
    } finally {
      setSubmittingEditDonor(false);
    }
  };

  // Edit Waqf Modal State
  const [editingWaqf, setEditingWaqf] = useState<AwqafItem | null>(null);
  const [submittingEditWaqf, setSubmittingEditWaqf] = useState(false);
  const [editWaqfForm, setEditWaqfForm] = useState({
    waqf_name: "",
    waqf_deed_number: "",
    annual_rental_value: 0,
    waqf_condition_text: "",
  });

  const handleOpenEditWaqf = (waqf: AwqafItem) => {
    setEditingWaqf(waqf);
    setEditWaqfForm({
      waqf_name: waqf.waqf_name,
      waqf_deed_number: waqf.waqf_deed_number,
      annual_rental_value: Number(waqf.annual_rental_value) || 0,
      waqf_condition_text: waqf.waqf_condition_text || "",
    });
  };

  const handleUpdateWaqf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWaqf) return;
    setSubmittingEditWaqf(true);
    try {
      const res = await apiRequest(`/tenant/awqaf/${editingWaqf.id}`, {
        method: "PUT",
        body: JSON.stringify(editWaqfForm),
      });
      if (res.success) {
        setEditingWaqf(null);
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to update waqf asset", e);
    } finally {
      setSubmittingEditWaqf(false);
    }
  };


  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/tenant/donors");
      if (res.success) {
        setData(res.data);
        if (res.data.awqaf?.length > 0 && !leaseForm.awqaf_asset_id) {
          setLeaseForm((prev) => ({ ...prev, awqaf_asset_id: res.data.awqaf[0].id }));
        }
      }
    } catch (e) {
      console.error("Failed to load donors data", e);
    } finally {
      setLoading(false);
    }
  };

  const fetchLeases = async () => {
    setLoadingLeases(true);
    try {
      const res = await apiRequest("/tenant/awqaf/leases");
      if (res.success && res.data) {
        setLeases(res.data.leases || []);
        setLeaseMetrics(res.data.metrics || null);
      }
    } catch (e) {
      console.error("Failed to load Waqf leases", e);
    } finally {
      setLoadingLeases(false);
    }
  };

  const fetchCarts = async () => {
    setLoadingCarts(true);
    try {
      const res = await apiRequest("/tenant/donors/abandoned-carts");
      if (res.success && res.data) {
        setCarts(res.data.carts || []);
        setCartMetrics(res.data.metrics || null);
      }
    } catch (e) {
      console.error("Failed to load abandoned carts", e);
    } finally {
      setLoadingCarts(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchLeases();
    fetchCarts();
  }, []);

  const handleOpenStatement = async (donor: DonorItem) => {
    setStatementDonor(donor);
    setShowStatementModal(true);
    setLoadingStatement(true);
    try {
      const res = await apiRequest(`/tenant/donors/${donor.id}/statement`);
      if (res.success && res.data) {
        setStatementVouchers(res.data.vouchers || []);
      }
    } catch (e) {
      console.error("Failed to load donor statement", e);
    } finally {
      setLoadingStatement(false);
    }
  };

  const handleCreateDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDonor(true);
    try {
      const res = await apiRequest("/tenant/donors", {
        method: "POST",
        body: JSON.stringify(donorForm),
      });
      if (res.success) {
        setIsDonorModalOpen(false);
        setDonorForm({
          name: "",
          donor_type: "individual",
          donor_tier: "regular",
          phone: "",
          email: "",
          total_contributions: 10000,
        });
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to register donor", e);
    } finally {
      setSubmittingDonor(false);
    }
  };

  const handleCreateWaqf = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingWaqf(true);
    try {
      const res = await apiRequest("/tenant/awqaf", {
        method: "POST",
        body: JSON.stringify(waqfForm),
      });
      if (res.success) {
        setIsWaqfModalOpen(false);
        setWaqfForm({
          waqf_name: "",
          waqf_deed_number: "",
          annual_rental_value: 150000,
          waqf_condition_text: "",
        });
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to register waqf", e);
    } finally {
      setSubmittingWaqf(false);
    }
  };

  const handleCreateLease = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingLease(true);
    try {
      const res = await apiRequest("/tenant/awqaf/leases", {
        method: "POST",
        body: JSON.stringify(leaseForm),
      });
      if (res.success) {
        setIsLeaseModalOpen(false);
        setLeaseForm({
          awqaf_asset_id: data?.awqaf[0]?.id || 1,
          tenant_name: "",
          tenant_id_number: "",
          tenant_phone: "",
          unit_name: "",
          annual_rent: 60000,
          payment_frequency: "quarterly",
          start_date: new Date().toISOString().split("T")[0],
          end_date: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split("T")[0],
          notes: "",
        });
        await fetchLeases();
      }
    } catch (e) {
      console.error("Failed to register lease", e);
    } finally {
      setSubmittingLease(false);
    }
  };

  const handleOpenCollectModal = (inst: WaqfLeaseInstallmentItem) => {
    setSelectedInstallmentForCollect(inst);
    setCollectForm({
      amount: Math.max(0, inst.amount - inst.paid_amount),
      payment_method: "bank_transfer",
      notes: "",
    });
    setShowCollectModal(true);
  };

  const handleProcessCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstallmentForCollect) return;
    setSubmittingCollect(true);
    try {
      const res = await apiRequest(`/tenant/awqaf/leases/installments/${selectedInstallmentForCollect.id}/collect`, {
        method: "POST",
        body: JSON.stringify(collectForm),
      });
      if (res.success && res.data) {
        setCollectedVoucher(res.data.receipt_voucher);
        setShowCollectModal(false);
        await fetchLeases();
        // Update selected lease in view if open
        if (selectedLeaseForInstallments) {
          const updated = res.data.lease;
          setSelectedLeaseForInstallments(updated);
        }
      }
    } catch (e) {
      console.error("Failed to collect installment", e);
    } finally {
      setSubmittingCollect(false);
    }
  };

  const handleSendReminder = async (cartId: number) => {
    setRemindingCartId(cartId);
    try {
      const res = await apiRequest(`/tenant/donors/abandoned-carts/${cartId}/remind`, {
        method: "POST",
      });
      if (res.success) {
        setReminderToast(t("donors.reminder_sent_success"));
        setTimeout(() => setReminderToast(null), 4000);
        await fetchCarts();
      }
    } catch (e) {
      console.error("Failed to send reminder", e);
    } finally {
      setRemindingCartId(null);
    }
  };

  const filteredDonors = data?.donors.filter((d) =>
    d.name.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {reminderToast && (
        <div className="fixed top-4 end-4 z-50 flex items-center gap-2 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg border border-emerald-500 animate-in fade-in duration-200">
          <CheckCircle className="w-4 h-4" />
          <span className="text-xs font-semibold">{reminderToast}</span>
        </div>
      )}

      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200/70">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900">
            {t("donors.title")}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">{t("donors.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              fetchData();
              fetchLeases();
              fetchCarts();
            }}
            disabled={loading || loadingLeases || loadingCarts}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${(loading || loadingLeases || loadingCarts) ? "animate-spin text-emerald-600" : ""}`} />
            <span>{t("common.refresh")}</span>
          </button>
          
          {activeTab === "donors" && (
            <button
              onClick={() => setIsDonorModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("donors.add_donor")}</span>
            </button>
          )}

          {activeTab === "awqaf" && (
            <button
              onClick={() => setIsWaqfModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("donors.add_waqf")}</span>
            </button>
          )}

          {activeTab === "leases" && (
            <button
              onClick={() => setIsLeaseModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("donors.add_lease")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Metrics Row - Dynamically reflects selected area */}
      {activeTab === "leases" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_total_leases")}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-zinc-900">
                {leaseMetrics?.total_leases || leases.length}
              </span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_total_due")}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tracking-tight text-zinc-900">
                {Number(leaseMetrics?.total_due || 0).toLocaleString()}
              </span>
              <span className="text-xs text-zinc-400 font-mono">{t("common.sar")}</span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_total_collected")}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tracking-tight text-emerald-600">
                {Number(leaseMetrics?.total_collected || 0).toLocaleString()}
              </span>
              <span className="text-xs text-zinc-400 font-mono">{t("common.sar")}</span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_overdue_installments")}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-rose-600">
                {leaseMetrics?.overdue_installments || 0}
              </span>
            </div>
          </div>
        </div>
      ) : activeTab === "carts" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_abandoned_carts")}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-amber-600">
                {cartMetrics?.abandoned_count || 0}
              </span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_abandoned_amount")}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tracking-tight text-amber-600">
                {Number(cartMetrics?.abandoned_amount || 0).toLocaleString()}
              </span>
              <span className="text-xs text-zinc-400 font-mono">{t("common.sar")}</span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_recovered_amount")}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tracking-tight text-emerald-600">
                {Number(cartMetrics?.recovered_amount || 0).toLocaleString()}
              </span>
              <span className="text-xs text-zinc-400 font-mono">{t("common.sar")}</span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_recovery_rate")}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-indigo-600">
                {cartMetrics?.recovery_rate || 0}%
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_total_donors")}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-zinc-900">
                {data?.metrics.total_donors || 0}
              </span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_total_contributions")}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tracking-tight text-emerald-600">
                {Number(data?.metrics.total_contributions || 0).toLocaleString()}
              </span>
              <span className="text-xs text-zinc-400 font-mono">{t("common.sar")}</span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_awqaf_count")}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tracking-tight text-zinc-900">
                {data?.metrics.total_awqaf_assets || 0}
              </span>
            </div>
          </div>

          <div className="surface-card p-4 bg-white space-y-1">
            <span className="text-[11px] font-medium text-zinc-500 block">
              {t("donors.metric_annual_rental")}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tracking-tight text-cyan-600">
                {Number(data?.metrics.total_annual_rental || 0).toLocaleString()}
              </span>
              <span className="text-xs text-zinc-400 font-mono">{t("common.sar")}</span>
            </div>
          </div>
        </div>
      )}

      {/* 4 Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-zinc-100/80 rounded-xl w-fit border border-zinc-200/60 overflow-x-auto max-w-full">
        <button
          onClick={() => setActiveTab("donors")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "donors"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <Heart className="w-3.5 h-3.5 text-rose-500" />
          <span>{t("donors.tab_donors")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-zinc-100 text-zinc-600 font-mono">
            {data?.donors.length || 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("awqaf")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "awqaf"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <Building className="w-3.5 h-3.5 text-cyan-600" />
          <span>{t("donors.tab_awqaf")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-zinc-100 text-zinc-600 font-mono">
            {data?.awqaf.length || 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("leases")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "leases"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t("donors.tab_leases")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-zinc-100 text-zinc-600 font-mono">
            {leases.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("carts")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "carts"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 text-amber-500" />
          <span>{t("donors.tab_abandoned_carts")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800 font-mono font-bold">
            {carts.filter((c) => c.status === "abandoned").length}
          </span>
        </button>
      </div>

      {/* TAB 1: Donors List */}
      {activeTab === "donors" && (
        <div className="surface-card bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={t("common.search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs ps-8 pe-3 py-1.5 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-zinc-200/80">
            <table className="w-full text-start text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium">
                <tr>
                  <th className="px-4 py-2.5 text-start">{t("donors.donor_name")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.donor_type")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.donor_tier")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.phone")}</th>
                  <th className="px-4 py-2.5 text-end">{t("donors.contributions")}</th>
                  <th className="px-4 py-2.5 text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredDonors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-400">
                      {t("common.no_data")}
                    </td>
                  </tr>
                ) : (
                  filteredDonors.map((d) => (
                    <tr key={d.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="px-4 py-3 font-semibold text-zinc-900">{d.name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 text-zinc-700">
                          {t(`donors.type_${d.donor_type}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/60">
                          <Award className="w-3 h-3 text-amber-500" />
                          {t(`donors.tier_${d.donor_tier}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-500">{d.phone || "—"}</td>
                      <td className="px-4 py-3 text-end font-mono font-bold text-emerald-700">
                        {Number(d.total_contributions).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditDonor(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                            title="تعديل بيانات الداعم"
                          >
                            <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                            <span>{t("common.edit") || "تعديل"}</span>
                          </button>
                          <button
                            onClick={() => handleOpenStatement(d)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{t("donors.view_statement")}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Awqaf Assets */}
      {activeTab === "awqaf" && (
        <div className="surface-card bg-white p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("donors.tab_awqaf")}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">{t("donors.waqf_conditions")}</p>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {data?.awqaf.length || 0} {t("donors.metric_awqaf_count")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data?.awqaf.map((w) => (
              <div
                key={w.id}
                className="p-5 rounded-xl border border-zinc-200/80 bg-zinc-50/40 hover:bg-white hover:border-zinc-300 transition-all space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-zinc-800">
                      {w.waqf_deed_number}
                    </span>
                    <h3 className="text-sm font-bold text-zinc-900 mt-1">{w.waqf_name}</h3>
                  </div>
                  <div className="text-end">
                    <span className="text-[10px] text-zinc-400 block font-medium">
                      {t("donors.annual_rental")}
                    </span>
                    <span className="font-mono font-bold text-cyan-700 text-sm">
                      {Number(w.annual_rental_value).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-zinc-600 bg-white p-3 rounded-lg border border-zinc-200/60 space-y-1">
                  <span className="font-semibold text-zinc-800 block text-[11px]">
                    {t("donors.waqf_conditions")}:
                  </span>
                  <p className="text-[11px] leading-relaxed text-zinc-600 line-clamp-2">
                    {w.waqf_condition_text}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => handleOpenEditWaqf(w)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{t("common.edit") || "تعديل"}</span>
                  </button>
                  <button
                    onClick={() => {
                      setSelectedWaqfForConditions(w);
                      setShowWaqfDetailsModal(true);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                  >
                    <Landmark className="w-3.5 h-3.5 text-cyan-600" />
                    <span>{t("donors.view_waqf_conditions")}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Waqf Tenant Lease Contracts & Rental Collection */}
      {activeTab === "leases" && (
        <div className="surface-card bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("donors.tab_leases")}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                إدارة عقود مستأجري العقارات الوقفية وجدولة الأقساط وتحصيل الإيرادات بسندات رسمية
              </p>
            </div>
            <button
              onClick={() => setIsLeaseModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("donors.add_lease")}</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-zinc-200/80">
            <table className="w-full text-start text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium">
                <tr>
                  <th className="px-4 py-2.5 text-start">{t("donors.contract_number")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.tenant_name")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.unit_name")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.payment_frequency")}</th>
                  <th className="px-4 py-2.5 text-end">{t("donors.annual_rent")}</th>
                  <th className="px-4 py-2.5 text-center">{t("donors.total_collected")} / {t("donors.total_due")}</th>
                  <th className="px-4 py-2.5 text-center">{t("common.status")}</th>
                  <th className="px-4 py-2.5 text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {leases.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-zinc-400">
                      {t("common.no_data")}
                    </td>
                  </tr>
                ) : (
                  leases.map((lease) => {
                    const percent = lease.total_due > 0 ? Math.round((lease.total_collected / lease.total_due) * 100) : 0;
                    return (
                      <tr key={lease.id} className="hover:bg-zinc-50/60 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-zinc-900">
                          {lease.contract_number}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-zinc-900">{lease.tenant_name}</div>
                          <div className="font-mono text-[10px] text-zinc-400">{lease.tenant_phone}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-zinc-800">{lease.unit_name}</span>
                          <span className="block text-[10px] text-zinc-400">
                            {lease.awqaf_asset?.waqf_name || "وقف الأصول العامة"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 text-zinc-700">
                            {t(`donors.freq_${lease.payment_frequency}`)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end font-mono font-bold text-zinc-900">
                          {Number(lease.annual_rent).toLocaleString()} {t("common.sar")}
                        </td>
                        <td className="px-4 py-3">
                          <div className="w-36 mx-auto space-y-1">
                            <div className="flex justify-between text-[10px] font-mono">
                              <span className="text-emerald-700 font-bold">{Number(lease.total_collected).toLocaleString()}</span>
                              <span className="text-zinc-400">/ {Number(lease.total_due).toLocaleString()}</span>
                            </div>
                            <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 rounded-full"
                                style={{ width: `${Math.min(100, percent)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {lease.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => {
                              setSelectedLeaseForInstallments(lease);
                              setShowInstallmentsModal(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{t("donors.view_installments")}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Abandoned Carts & Recovery */}
      {activeTab === "carts" && (
        <div className="surface-card bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("donors.tab_abandoned_carts")}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                متابعة المتبرعين الذين لم يكملوا عملية الدفع وإرسال تذكيرات ودية لاسترداد التبرع
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-zinc-200/80">
            <table className="w-full text-start text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium">
                <tr>
                  <th className="px-4 py-2.5 text-start">{t("donors.cart_donor")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.cart_program")}</th>
                  <th className="px-4 py-2.5 text-end">{t("donors.cart_amount")}</th>
                  <th className="px-4 py-2.5 text-start">{t("donors.cart_is_gift")}</th>
                  <th className="px-4 py-2.5 text-center">{t("donors.cart_reminders")}</th>
                  <th className="px-4 py-2.5 text-center">{t("donors.cart_status")}</th>
                  <th className="px-4 py-2.5 text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {carts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-400">
                      {t("common.no_data")}
                    </td>
                  </tr>
                ) : (
                  carts.map((cart) => (
                    <tr key={cart.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-zinc-900">{cart.donor_name}</div>
                        <div className="font-mono text-[10px] text-zinc-500">{cart.donor_phone}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-zinc-800">
                        {cart.program_name}
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-bold text-emerald-700">
                        {Number(cart.amount).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-4 py-3">
                        {cart.is_gift ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                              <Gift className="w-3 h-3 text-purple-500" />
                              {cart.recipient_name}
                            </span>
                            {cart.occasion && (
                              <span className="block text-[10px] text-zinc-400">
                                ({cart.occasion})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-zinc-400 text-[10px]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-mono font-bold text-zinc-700">{cart.reminder_count}</span>
                        {cart.last_reminded_at && (
                          <span className="block text-[10px] text-zinc-400">
                            {new Date(cart.last_reminded_at).toLocaleDateString()}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          cart.status === "recovered"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : cart.status === "completed"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {t(`donors.status_${cart.status}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {cart.status === "abandoned" ? (
                          <button
                            onClick={() => handleSendReminder(cart.id)}
                            disabled={remindingCartId === cart.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                          >
                            <Send className="w-3 h-3" />
                            <span>{remindingCartId === cart.id ? t("common.loading") : t("donors.send_reminder_btn")}</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>{t("donors.status_recovered")}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: Installment Schedule & Rent Collection */}
      {showInstallmentsModal && selectedLeaseForInstallments && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-2xl w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("donors.installments_modal_title")}
                </h3>
                <p className="text-xs text-zinc-500 font-mono mt-0.5">
                  {selectedLeaseForInstallments.contract_number} — {selectedLeaseForInstallments.tenant_name}
                </p>
              </div>
              <button
                onClick={() => setShowInstallmentsModal(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3 bg-zinc-50 rounded-xl border border-zinc-200/70 text-xs font-mono">
              <div>
                <span className="text-zinc-400 block text-[10px]">{t("donors.annual_rent")}</span>
                <span className="font-bold text-zinc-900">{Number(selectedLeaseForInstallments.annual_rent).toLocaleString()} {t("common.sar")}</span>
              </div>
              <div>
                <span className="text-zinc-400 block text-[10px]">{t("donors.total_collected")}</span>
                <span className="font-bold text-emerald-600">{Number(selectedLeaseForInstallments.total_collected).toLocaleString()} {t("common.sar")}</span>
              </div>
              <div>
                <span className="text-zinc-400 block text-[10px]">{t("donors.remaining_due")}</span>
                <span className="font-bold text-rose-600">{Math.max(0, selectedLeaseForInstallments.total_due - selectedLeaseForInstallments.total_collected).toLocaleString()} {t("common.sar")}</span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200/80 max-h-80 overflow-y-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-start">{t("donors.installment_no")}</th>
                    <th className="px-3 py-2 text-start">{t("donors.due_date")}</th>
                    <th className="px-3 py-2 text-end">{t("donors.installment_amount")}</th>
                    <th className="px-3 py-2 text-end">{t("donors.paid_amount")}</th>
                    <th className="px-3 py-2 text-center">{t("common.status")}</th>
                    <th className="px-3 py-2 text-center">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {selectedLeaseForInstallments.installments?.map((inst) => (
                    <tr key={inst.id} className="hover:bg-zinc-50/50">
                      <td className="px-3 py-2.5 font-bold font-mono text-zinc-900">
                        #{inst.installment_number}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-zinc-600">
                        {inst.due_date}
                      </td>
                      <td className="px-3 py-2.5 text-end font-mono font-bold text-zinc-900">
                        {Number(inst.amount).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-3 py-2.5 text-end font-mono font-bold text-emerald-600">
                        {Number(inst.paid_amount).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          inst.status === "paid"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : inst.status === "overdue"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {inst.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {inst.status !== "paid" ? (
                          <button
                            onClick={() => handleOpenCollectModal(inst)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-semibold cursor-pointer shadow-2xs"
                          >
                            <DollarSign className="w-3 h-3" />
                            <span>{t("donors.collect_installment")}</span>
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-zinc-400">
                            {inst.receipt_voucher_number || "سند معتمد"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowInstallmentsModal(false)}
                className="px-4 py-2 bg-zinc-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Payment Collection & Voucher Generation */}
      {showCollectModal && selectedInstallmentForCollect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">
                {t("donors.collect_modal_title")}
              </h3>
              <button
                onClick={() => setShowCollectModal(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleProcessCollect} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("common.amount")} ({t("common.sar")})
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={collectForm.amount}
                  onChange={(e) => setCollectForm({ ...collectForm, amount: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs font-mono font-bold px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.select_payment_method")}
                </label>
                <select
                  value={collectForm.payment_method}
                  onChange={(e) => setCollectForm({ ...collectForm, payment_method: e.target.value as any })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                >
                  <option value="bank_transfer">{t("donors.method_bank_transfer")}</option>
                  <option value="mada">{t("donors.method_mada")}</option>
                  <option value="cash">{t("donors.method_cash")}</option>
                  <option value="cheque">{t("donors.method_cheque")}</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("common.notes")}
                </label>
                <input
                  type="text"
                  placeholder="ملاحظات الحوالة أو رقم الشيك..."
                  value={collectForm.notes}
                  onChange={(e) => setCollectForm({ ...collectForm, notes: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCollectModal(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingCollect}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingCollect ? t("common.loading") : t("donors.confirm_collect_btn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Printable Receipt Voucher for Collected Rent */}
      {collectedVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900">سند قبض إيراد وقفي معتمد</h3>
              </div>
              <button
                onClick={() => setCollectedVoucher(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50/20 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] text-zinc-400 font-mono block">رقم السند المالي</span>
                  <span className="font-mono font-bold text-sm text-zinc-900">{collectedVoucher.voucher_number}</span>
                </div>
                <div className="text-end">
                  <span className="text-[10px] text-zinc-400 font-mono block">تاريخ التحصيل</span>
                  <span className="font-mono text-xs text-zinc-700">{collectedVoucher.voucher_date}</span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] text-zinc-500">استلمنا من المستأجر:</span>
                <div className="font-bold text-zinc-900 text-sm">{collectedVoucher.donor_name}</div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] text-zinc-500">المبلغ وقدره:</span>
                <div className="font-mono font-black text-xl text-emerald-700">
                  {Number(collectedVoucher.amount).toLocaleString()} {t("common.sar")}
                </div>
              </div>

              <div className="text-xs text-zinc-600 bg-white p-2.5 rounded-lg border border-zinc-200">
                {collectedVoucher.notes}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-zinc-200/60">
                <div className="flex items-center gap-2">
                  <QrCode className="w-10 h-10 text-zinc-800" />
                  <span className="text-[9px] text-zinc-400 leading-tight block">
                    توثيق محاسبي معتمد<br />المركز الوطني NCNP
                  </span>
                </div>
                <div className="text-end">
                  <span className="text-[10px] text-zinc-500 font-semibold block">إدارة الأوقاف والتحصيل</span>
                  <span className="text-[10px] text-emerald-600 font-bold">تم الإيداع المحاسبي</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة السند الرسمي</span>
              </button>
              <button
                onClick={() => setCollectedVoucher(null)}
                className="px-4 py-2 bg-zinc-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: New Waqf Lease Contract */}
      {isLeaseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">
                {t("donors.lease_modal_title")}
              </h3>
              <button
                onClick={() => setIsLeaseModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLease} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.select_waqf_asset")}
                </label>
                <select
                  required
                  value={leaseForm.awqaf_asset_id}
                  onChange={(e) => setLeaseForm({ ...leaseForm, awqaf_asset_id: parseInt(e.target.value) })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                >
                  {data?.awqaf.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.waqf_name} ({w.waqf_deed_number})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.tenant_name")}
                  </label>
                  <input
                    type="text"
                    required
                    value={leaseForm.tenant_name}
                    onChange={(e) => setLeaseForm({ ...leaseForm, tenant_name: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.tenant_id_number")}
                  </label>
                  <input
                    type="text"
                    value={leaseForm.tenant_id_number}
                    onChange={(e) => setLeaseForm({ ...leaseForm, tenant_id_number: e.target.value })}
                    className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.phone")}
                  </label>
                  <input
                    type="text"
                    required
                    value={leaseForm.tenant_phone}
                    onChange={(e) => setLeaseForm({ ...leaseForm, tenant_phone: e.target.value })}
                    className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.unit_name")}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: معرض تجاري 103"
                    value={leaseForm.unit_name}
                    onChange={(e) => setLeaseForm({ ...leaseForm, unit_name: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.annual_rent")} ({t("common.sar")})
                  </label>
                  <input
                    type="number"
                    step="1000"
                    required
                    value={leaseForm.annual_rent}
                    onChange={(e) => setLeaseForm({ ...leaseForm, annual_rent: parseFloat(e.target.value) || 0 })}
                    className="w-full text-xs font-mono font-bold px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.payment_frequency")}
                  </label>
                  <select
                    value={leaseForm.payment_frequency}
                    onChange={(e) => setLeaseForm({ ...leaseForm, payment_frequency: e.target.value as any })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="annual">{t("donors.freq_annual")}</option>
                    <option value="semi_annual">{t("donors.freq_semi_annual")}</option>
                    <option value="quarterly">{t("donors.freq_quarterly")}</option>
                    <option value="monthly">{t("donors.freq_monthly")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.start_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={leaseForm.start_date}
                    onChange={(e) => setLeaseForm({ ...leaseForm, start_date: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.end_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={leaseForm.end_date}
                    onChange={(e) => setLeaseForm({ ...leaseForm, end_date: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("common.notes")}
                </label>
                <textarea
                  rows={2}
                  value={leaseForm.notes}
                  onChange={(e) => setLeaseForm({ ...leaseForm, notes: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLeaseModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingLease}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingLease ? t("common.loading") : t("donors.schedule_installments_btn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Register New Donor */}
      {isDonorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">{t("donors.add_donor")}</h3>
              <button
                onClick={() => setIsDonorModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDonor} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.donor_name")}
                </label>
                <input
                  type="text"
                  required
                  value={donorForm.name}
                  onChange={(e) => setDonorForm({ ...donorForm, name: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.donor_type")}
                  </label>
                  <select
                    value={donorForm.donor_type}
                    onChange={(e) => setDonorForm({ ...donorForm, donor_type: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="individual">{t("donors.type_individual")}</option>
                    <option value="company">{t("donors.type_company")}</option>
                    <option value="grantor_foundation">{t("donors.type_grantor_foundation")}</option>
                    <option value="government">{t("donors.type_government")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.donor_tier")}
                  </label>
                  <select
                    value={donorForm.donor_tier}
                    onChange={(e) => setDonorForm({ ...donorForm, donor_tier: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="platinum">{t("donors.tier_platinum")}</option>
                    <option value="gold">{t("donors.tier_gold")}</option>
                    <option value="regular">{t("donors.tier_regular")}</option>
                    <option value="one_time">{t("donors.tier_one_time")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.phone")}
                </label>
                <input
                  type="text"
                  value={donorForm.phone}
                  onChange={(e) => setDonorForm({ ...donorForm, phone: e.target.value })}
                  className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.contributions")} ({t("common.sar")})
                </label>
                <input
                  type="number"
                  required
                  value={donorForm.total_contributions}
                  onChange={(e) => setDonorForm({ ...donorForm, total_contributions: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs font-mono font-bold px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDonorModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingDonor}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingDonor ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Register New Waqf Asset */}
      {isWaqfModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">{t("donors.add_waqf")}</h3>
              <button
                onClick={() => setIsWaqfModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateWaqf} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.waqf_name")}
                </label>
                <input
                  type="text"
                  required
                  value={waqfForm.waqf_name}
                  onChange={(e) => setWaqfForm({ ...waqfForm, waqf_name: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.waqf_deed_no")}
                </label>
                <input
                  type="text"
                  required
                  value={waqfForm.waqf_deed_number}
                  onChange={(e) => setWaqfForm({ ...waqfForm, waqf_deed_number: e.target.value })}
                  className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.annual_rental")} ({t("common.sar")})
                </label>
                <input
                  type="number"
                  required
                  value={waqfForm.annual_rental_value}
                  onChange={(e) => setWaqfForm({ ...waqfForm, annual_rental_value: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs font-mono font-bold px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.waqf_conditions")}
                </label>
                <textarea
                  required
                  rows={3}
                  value={waqfForm.waqf_condition_text}
                  onChange={(e) => setWaqfForm({ ...waqfForm, waqf_condition_text: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsWaqfModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingWaqf}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingWaqf ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Donor */}
      {editingDonor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900">تعديل بيانات الداعم</h3>
              </div>
              <button
                onClick={() => setEditingDonor(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateDonor} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.donor_name")}
                </label>
                <input
                  type="text"
                  required
                  value={editDonorForm.name}
                  onChange={(e) => setEditDonorForm({ ...editDonorForm, name: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.donor_type")}
                  </label>
                  <select
                    value={editDonorForm.donor_type}
                    onChange={(e) => setEditDonorForm({ ...editDonorForm, donor_type: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="individual">{t("donors.type_individual")}</option>
                    <option value="company">{t("donors.type_company")}</option>
                    <option value="grantor_foundation">{t("donors.type_grantor_foundation")}</option>
                    <option value="government">{t("donors.type_government")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.donor_tier")}
                  </label>
                  <select
                    value={editDonorForm.donor_tier}
                    onChange={(e) => setEditDonorForm({ ...editDonorForm, donor_tier: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                  >
                    <option value="platinum">{t("donors.tier_platinum")}</option>
                    <option value="gold">{t("donors.tier_gold")}</option>
                    <option value="regular">{t("donors.tier_regular")}</option>
                    <option value="one_time">{t("donors.tier_one_time")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.phone")}
                  </label>
                  <input
                    type="text"
                    value={editDonorForm.phone}
                    onChange={(e) => setEditDonorForm({ ...editDonorForm, phone: e.target.value })}
                    className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    البريد الإلكتروني
                  </label>
                  <input
                    type="email"
                    value={editDonorForm.email}
                    onChange={(e) => setEditDonorForm({ ...editDonorForm, email: e.target.value })}
                    className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.contributions")} ({t("common.sar")})
                </label>
                <input
                  type="number"
                  required
                  value={editDonorForm.total_contributions}
                  onChange={(e) => setEditDonorForm({ ...editDonorForm, total_contributions: parseFloat(e.target.value) || 0 })}
                  className="w-full text-xs font-mono font-bold px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingDonor(null)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditDonor}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingEditDonor ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Waqf Asset */}
      {editingWaqf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-cyan-600" />
                <h3 className="text-sm font-bold text-zinc-900">تعديل بيانات الأصل الوقفي</h3>
              </div>
              <button
                onClick={() => setEditingWaqf(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateWaqf} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.waqf_name")}
                </label>
                <input
                  type="text"
                  required
                  value={editWaqfForm.waqf_name}
                  onChange={(e) => setEditWaqfForm({ ...editWaqfForm, waqf_name: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.waqf_deed_no")}
                  </label>
                  <input
                    type="text"
                    required
                    value={editWaqfForm.waqf_deed_number}
                    onChange={(e) => setEditWaqfForm({ ...editWaqfForm, waqf_deed_number: e.target.value })}
                    className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("donors.annual_rental")} ({t("common.sar")})
                  </label>
                  <input
                    type="number"
                    required
                    value={editWaqfForm.annual_rental_value}
                    onChange={(e) => setEditWaqfForm({ ...editWaqfForm, annual_rental_value: parseFloat(e.target.value) || 0 })}
                    className="w-full text-xs font-mono font-bold px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("donors.waqf_conditions")}
                </label>
                <textarea
                  required
                  rows={3}
                  value={editWaqfForm.waqf_condition_text}
                  onChange={(e) => setEditWaqfForm({ ...editWaqfForm, waqf_condition_text: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingWaqf(null)}
                  className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditWaqf}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingEditWaqf ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Donor Statement & Contribution Certificate */}
      {showStatementModal && statementDonor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 max-w-2xl w-full overflow-hidden p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("donors.donor_statement_title")}
                </h3>
              </div>
              <button
                onClick={() => setShowStatementModal(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="text-base font-bold text-zinc-900">{statementDonor.name}</h4>
                  <p className="text-xs text-zinc-500 font-mono mt-0.5">{statementDonor.phone || "—"}</p>
                </div>
                <div className="text-end">
                  <span className="text-[10px] text-zinc-400 block font-medium">إجمالي المساهمات التاريخية</span>
                  <span className="font-mono font-black text-emerald-700 text-base">
                    {Number(statementDonor.total_contributions).toLocaleString()} {t("common.sar")}
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200/80 max-h-60 overflow-y-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-start">رقم السند</th>
                    <th className="px-3 py-2 text-start">التاريخ</th>
                    <th className="px-3 py-2 text-start">المشروع / الغرض</th>
                    <th className="px-3 py-2 text-end">المبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loadingStatement ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-zinc-400">
                        <RefreshCw className="w-4 h-4 animate-spin mx-auto text-emerald-600" />
                      </td>
                    </tr>
                  ) : statementVouchers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-zinc-400">
                        لا توجد سندات مسجلة لهذا الداعم
                      </td>
                    </tr>
                  ) : (
                    statementVouchers.map((v) => (
                      <tr key={v.id} className="hover:bg-zinc-50/50">
                        <td className="px-3 py-2 font-mono font-bold text-zinc-800">{v.voucher_number}</td>
                        <td className="px-3 py-2 font-mono text-zinc-500">{v.voucher_date}</td>
                        <td className="px-3 py-2 text-zinc-700">{v.cost_center?.center_name || "تبرع عام"}</td>
                        <td className="px-3 py-2 text-end font-mono font-bold text-emerald-700">
                          {Number(v.amount).toLocaleString()} {t("common.sar")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-emerald-50/50 border border-emerald-200/60 rounded-xl text-emerald-900 text-[11px] flex items-center gap-2">
              <QrCode className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>{t("donors.tax_deductible_note")}</span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t("donors.print_statement")}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowStatementModal(false)}
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Waqf Conditions & Deed Details */}
      {showWaqfDetailsModal && selectedWaqfForConditions && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-cyan-600" />
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("donors.waqf_modal_title")}
                </h3>
              </div>
              <button
                onClick={() => setShowWaqfDetailsModal(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-zinc-50 border border-zinc-200/70 rounded-xl space-y-1">
                <span className="text-zinc-400 font-mono text-[10px]">
                  {t("donors.waqf_deed_no")}: {selectedWaqfForConditions.waqf_deed_number}
                </span>
                <h4 className="text-sm font-bold text-zinc-900">
                  {selectedWaqfForConditions.waqf_name}
                </h4>
              </div>

              <div className="space-y-1">
                <span className="font-semibold text-zinc-700 block">
                  {t("donors.waqf_conditions")}:
                </span>
                <div className="p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-xl text-amber-950 leading-relaxed text-[11px] font-medium">
                  {selectedWaqfForConditions.waqf_condition_text}
                </div>
              </div>

              <div className="p-3 bg-zinc-50 border border-zinc-200/70 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 font-medium">
                    {t("donors.disbursement_channel")}:
                  </span>
                  <span className="font-bold text-zinc-800">
                    {selectedWaqfForConditions.cost_center?.center_name || t("accounting.general_center") || "برامج الأيتام والمساعدات"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 font-medium">
                    {t("donors.condition_compliance")}:
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{t("donors.condition_compliant")}</span>
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowWaqfDetailsModal(false)}
                  className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {t("common.close")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
