"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { 
  Package, 
  Boxes, 
  AlertTriangle, 
  ArrowDownLeft, 
  ArrowUpRight, 
  RefreshCw, 
  Plus, 
  Search, 
  X, 
  BadgeCheck, 
  FileText, 
  Building2,
  DollarSign,
  Printer,
  QrCode,
  CheckCircle,
  ClipboardCheck,
  Pencil
} from "lucide-react";

interface InventoryTransactionItem {
  id: number;
  transaction_type: "donation_in" | "purchase_in" | "distribution_out" | "damaged_out" | "adjustment";
  quantity: number;
  unit_cost: number;
  total_cost: number;
  donor_name: string | null;
  beneficiary_name: string | null;
  reference_document: string | null;
  created_at: string;
  item?: {
    id: number;
    item_code: string;
    item_name: string;
    unit_of_measure: string;
  };
}

interface InventoryItem {
  id: number;
  item_code: string;
  item_name: string;
  category: string;
  unit_of_measure: string;
  warehouse_location: string;
  current_quantity: number;
  min_reorder_level: number;
  cost_per_unit: number;
  is_in_kind_donation: boolean;
  expiry_date: string | null;
}

interface InventoryResponse {
  items: InventoryItem[];
  transactions: InventoryTransactionItem[];
  metrics: {
    total_items: number;
    total_stock_units: number;
    total_inventory_valuation: number;
    low_stock_count: number;
    in_kind_receipts_count: number;
  };
}

export function InventoryView() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"stock" | "transactions" | "audit">("stock");
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Periodic Audit State
  const [physicalCounts, setPhysicalCounts] = useState<Record<number, number>>({});
  const [auditNotes, setAuditNotes] = useState("");
  const [submittingAudit, setSubmittingAudit] = useState(false);
  const [showAuditMinutesModal, setShowAuditMinutesModal] = useState(false);

  // Official In-Kind Voucher Modal State
  const [selectedTxForVoucher, setSelectedTxForVoucher] = useState<InventoryTransactionItem | null>(null);
  const [showVoucherModal, setShowVoucherModal] = useState(false);

  // New Item Modal
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [submittingItem, setSubmittingItem] = useState(false);
  const [itemForm, setItemForm] = useState({
    item_code: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
    item_name: "",
    category: "سلال غذائية",
    unit_of_measure: "كرتون",
    warehouse_location: "المستودع المركزي - الرياض",
    current_quantity: 100,
    min_reorder_level: 20,
    cost_per_unit: 150,
    is_in_kind_donation: true,
  });

  // New Transaction Modal
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [txForm, setTxForm] = useState({
    inventory_item_id: "",
    transaction_type: "donation_in",
    quantity: 10,
    unit_cost: 150,
    donor_name: "",
    beneficiary_name: "",
    reference_document: `DOC-${Math.floor(10000 + Math.random() * 90000)}`,
    notes: "",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/inventory");
      if (res && res.data) {
        setData(res.data);
        if (res.data.items?.length > 0 && !txForm.inventory_item_id) {
          const first = res.data.items[0];
          setTxForm((prev) => ({
            ...prev,
            inventory_item_id: String(first.id),
            unit_cost: Number(first.cost_per_unit),
          }));
        }
      }
    } catch (err) {
      console.error("Failed to load inventory data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingItem(true);
      await apiRequest("/tenant/inventory/items", {
        method: "POST",
        body: JSON.stringify(itemForm),
      });
      setIsItemModalOpen(false);
      setItemForm({
        item_code: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        item_name: "",
        category: "سلال غذائية",
        unit_of_measure: "كرتون",
        warehouse_location: "المستودع المركزي - الرياض",
        current_quantity: 100,
        min_reorder_level: 20,
        cost_per_unit: 150,
        is_in_kind_donation: true,
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to create item:", err);
    } finally {
      setSubmittingItem(false);
    }
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingTx(true);
      await apiRequest("/tenant/inventory/transactions", {
        method: "POST",
        body: JSON.stringify(txForm),
      });
      setIsTxModalOpen(false);
      setTxForm({
        inventory_item_id: data?.items[0] ? String(data.items[0].id) : "",
        transaction_type: "donation_in",
        quantity: 10,
        unit_cost: 150,
        donor_name: "",
        beneficiary_name: "",
        reference_document: `DOC-${Math.floor(10000 + Math.random() * 90000)}`,
        notes: "",
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to record transaction:", err);
    } finally {
      setSubmittingTx(false);
    }
  };

  // Edit Item Modal State
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [submittingEditItem, setSubmittingEditItem] = useState(false);
  const [editItemForm, setEditItemForm] = useState({
    item_name: "",
    category: "",
    unit_of_measure: "",
    warehouse_location: "",
    min_reorder_level: 20,
    cost_per_unit: 0,
    is_in_kind_donation: false,
    expiry_date: "",
  });

  const handleOpenEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setEditItemForm({
      item_name: item.item_name,
      category: item.category,
      unit_of_measure: item.unit_of_measure,
      warehouse_location: item.warehouse_location,
      min_reorder_level: Number(item.min_reorder_level) || 0,
      cost_per_unit: Number(item.cost_per_unit) || 0,
      is_in_kind_donation: Boolean(item.is_in_kind_donation),
      expiry_date: item.expiry_date || "",
    });
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      setSubmittingEditItem(true);
      const payload = {
        ...editItemForm,
        expiry_date: editItemForm.expiry_date ? editItemForm.expiry_date : null,
      };
      await apiRequest(`/tenant/inventory/items/${editingItem.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setEditingItem(null);
      await fetchData();
    } catch (err) {
      console.error("Failed to update item:", err);
    } finally {
      setSubmittingEditItem(false);
    }
  };

  const handleApplyAudit = async () => {
    if (!data?.items) return;
    try {
      setSubmittingAudit(true);
      for (const item of data.items) {
        const physical = physicalCounts[item.id] !== undefined ? physicalCounts[item.id] : item.current_quantity;
        if (physical !== item.current_quantity) {
          await apiRequest("/tenant/inventory/transactions", {
            method: "POST",
            body: JSON.stringify({
              inventory_item_id: item.id,
              transaction_type: "adjustment",
              quantity: physical,
              unit_cost: item.cost_per_unit,
              reference_document: `AUDIT-ADJ-2026-Q4`,
              notes: auditNotes || "تسوية جردية معتمدة بموجب محضر لجنة الجرد الدوري",
            }),
          });
        }
      }
      await fetchData();
      setShowAuditMinutesModal(true);
    } catch (err) {
      console.error("Failed to post inventory audit adjustments:", err);
    } finally {
      setSubmittingAudit(false);
    }
  };

  const filteredItems = (data?.items || []).filter((item) => {
    const matchesSearch =
      item.item_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.item_code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === "all" || item.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const categories = Array.from(new Set((data?.items || []).map((i) => i.category)));

  const getTxTypeBadge = (type: string) => {
    switch (type) {
      case "donation_in":
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1 w-fit">
            <ArrowDownLeft className="w-3 h-3" />
            {t("inventory.type_donation_in")}
          </span>
        );
      case "distribution_out":
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1 w-fit">
            <ArrowUpRight className="w-3 h-3" />
            {t("inventory.type_distribution_out")}
          </span>
        );
      case "purchase_in":
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 flex items-center gap-1 w-fit">
            <ArrowDownLeft className="w-3 h-3" />
            {t("inventory.type_purchase_in")}
          </span>
        );
      case "damaged_out":
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1 w-fit">
            {t("inventory.type_damaged_out")}
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-500/10 text-slate-400 border border-slate-500/20 flex items-center gap-1 w-fit">
            {t("inventory.type_adjustment")}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800 backdrop-blur-xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Package className="w-7 h-7 text-amber-400" />
            {t("inventory.title")}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t("inventory.subtitle")}</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsTxModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium rounded-xl border border-slate-700 transition"
          >
            <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
            {t("inventory.record_movement")}
          </button>
          <button
            onClick={() => setIsItemModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-amber-600/25 transition"
          >
            <Plus className="w-4 h-4" />
            {t("inventory.add_item")}
          </button>
          <button
            onClick={fetchData}
            className="p-2 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-xl border border-slate-700 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Boxes className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("inventory.metric_total_items")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.total_items ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("inventory.metric_total_units")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{Number(data?.metrics.total_stock_units ?? 0).toLocaleString()}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("inventory.metric_valuation")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">
              {Number(data?.metrics.total_inventory_valuation ?? 0).toLocaleString()} <span className="text-xs font-normal text-slate-400">{t("common.sar")}</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("inventory.metric_low_stock")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.low_stock_count ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <ArrowDownLeft className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("inventory.metric_in_kind")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.in_kind_receipts_count ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab("stock")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition ${
            activeTab === "stock"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <Boxes className="w-4 h-4" />
          {t("inventory.tab_stock")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.items.length ?? 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("transactions")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition ${
            activeTab === "transactions"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <FileText className="w-4 h-4" />
          {t("inventory.tab_transactions")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.transactions.length ?? 0}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab("audit");
            if (data?.items && Object.keys(physicalCounts).length === 0) {
              const init: Record<number, number> = {};
              data.items.forEach((item) => {
                init[item.id] = item.current_quantity;
              });
              setPhysicalCounts(init);
            }
          }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition ${
            activeTab === "audit"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          {t("inventory.tab_audit")}
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 font-mono">
            NCNP
          </span>
        </button>
      </div>

      {/* Tab 1: Current Stock */}
      {activeTab === "stock" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/40 p-3 rounded-2xl border border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-3" />
              <input
                type="text"
                placeholder={t("common.search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900/80 border border-slate-700 rounded-xl ps-9 pe-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-amber-500"
              >
                <option value="all">{t("common.all")} ({t("inventory.category")})</option>
                {categories.filter(Boolean).map((cat, idx) => (
                  <option key={`${cat}-${idx}`} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium">
                    <th className="py-3.5 px-4 text-start">{t("inventory.item_code")}</th>
                    <th className="py-3.5 px-4 text-start">{t("inventory.item_name")}</th>
                    <th className="py-3.5 px-4 text-start">{t("inventory.category")}</th>
                    <th className="py-3.5 px-4 text-start">{t("inventory.warehouse_location")}</th>
                    <th className="py-3.5 px-4 text-start">{t("inventory.current_qty")}</th>
                    <th className="py-3.5 px-4 text-start">{t("inventory.cost_per_unit")}</th>
                    <th className="py-3.5 px-4 text-start">{t("common.amount")}</th>
                    <th className="py-3.5 px-4 text-center">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-400" />
                        {t("common.loading")}
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {t("common.empty_state")}
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const isLowStock = item.current_quantity <= item.min_reorder_level;
                      const val = Number(item.current_quantity) * Number(item.cost_per_unit);
                      return (
                        <tr key={item.id} className="hover:bg-slate-800/30 transition">
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-400">{item.item_code}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-white">{item.item_name}</div>
                            {item.is_in_kind_donation && (
                              <span className="text-[11px] text-emerald-400 flex items-center gap-1 mt-0.5">
                                <BadgeCheck className="w-3 h-3" />
                                {t("inventory.type_donation_in")}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-300 border border-slate-700/60">
                              {item.category}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-300 text-xs flex items-center gap-1.5 pt-4">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            {item.warehouse_location}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white font-mono">{item.current_quantity}</span>
                              <span className="text-xs text-slate-400">{item.unit_of_measure}</span>
                              {isLowStock && (
                                <span className="p-1 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30" title={t("inventory.low_stock_warning")}>
                                  <AlertTriangle className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {t("inventory.min_reorder")}: {item.min_reorder_level}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                            {Number(item.cost_per_unit).toLocaleString()} {t("common.sar")}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-emerald-400 font-mono">
                            {val.toLocaleString()} <span className="text-xs font-normal text-slate-400">{t("common.sar")}</span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              onClick={() => handleOpenEditItem(item)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition cursor-pointer"
                              title={t("common.edit") || "تعديل"}
                            >
                              <Pencil className="w-3.5 h-3.5 text-amber-400" />
                              <span>{t("common.edit") || "تعديل"}</span>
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
        </div>
      )}

      {/* Tab 2: Transactions */}
      {activeTab === "transactions" && (
        <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium">
                  <th className="py-3.5 px-4 text-start">{t("inventory.movement_type")}</th>
                  <th className="py-3.5 px-4 text-start">{t("inventory.item_name")}</th>
                  <th className="py-3.5 px-4 text-start">{t("inventory.current_qty")}</th>
                  <th className="py-3.5 px-4 text-start">{t("common.amount")}</th>
                  <th className="py-3.5 px-4 text-start">{t("inventory.donor_party")} / {t("inventory.beneficiary_party")}</th>
                  <th className="py-3.5 px-4 text-start">{t("inventory.ref_document")}</th>
                  <th className="py-3.5 px-4 text-start">{t("common.date")}</th>
                  <th className="py-3.5 px-4 text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-400" />
                      {t("common.loading")}
                    </td>
                  </tr>
                ) : (data?.transactions || []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      {t("common.empty_state")}
                    </td>
                  </tr>
                ) : (
                  (data?.transactions || []).map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3.5 px-4">{getTxTypeBadge(tx.transaction_type)}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">
                        {tx.item?.item_name || `Item #${tx.id}`}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-white">
                        {tx.quantity} {tx.item?.unit_of_measure}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-emerald-400 font-semibold">
                        {Number(tx.total_cost).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 text-xs">
                        {tx.donor_name ? (
                          <span className="text-emerald-400">{tx.donor_name}</span>
                        ) : tx.beneficiary_name ? (
                          <span className="text-blue-400">{tx.beneficiary_name}</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-400">{tx.reference_document || "—"}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-400">
                        {tx.created_at ? tx.created_at.split("T")[0] : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => {
                            setSelectedTxForVoucher(tx);
                            setShowVoucherModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-amber-400" />
                          <span>{t("inventory.view_voucher")}</span>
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

      {/* Tab 3: Periodic Inventory Audit & Physical Reconciliation */}
      {activeTab === "audit" && (
        <div className="space-y-6">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-amber-950/40 via-slate-900/60 to-slate-900/40 p-5 rounded-2xl border border-amber-900/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white">{t("inventory.audit_session_title")}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 font-mono border border-amber-500/30">
                    NCNP-AUDIT-Q4
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{t("inventory.audit_session_desc")}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => setShowAuditMinutesModal(true)}
                className="px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer flex items-center gap-2 transition shadow-xs"
              >
                <Printer className="w-3.5 h-3.5 text-amber-400" />
                <span>{t("inventory.print_audit_minutes")}</span>
              </button>
              <button
                onClick={handleApplyAudit}
                disabled={submittingAudit}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer flex items-center gap-2 transition shadow-md shadow-amber-600/20 disabled:opacity-50"
              >
                <BadgeCheck className="w-4 h-4 text-white" />
                <span>{submittingAudit ? t("common.saving") : t("inventory.apply_audit_results")}</span>
              </button>
            </div>
          </div>

          {/* Audit Items Reconciliation Table */}
          <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium">
                    <th className="py-3.5 px-4 text-start">{t("inventory.item_code")}</th>
                    <th className="py-3.5 px-4 text-start">{t("inventory.item_name")}</th>
                    <th className="py-3.5 px-4 text-start">{t("inventory.warehouse_location")}</th>
                    <th className="py-3.5 px-4 text-center">{t("inventory.book_quantity")}</th>
                    <th className="py-3.5 px-4 text-center">{t("inventory.physical_quantity")}</th>
                    <th className="py-3.5 px-4 text-center">{t("inventory.variance")}</th>
                    <th className="py-3.5 px-4 text-end">{t("inventory.financial_variance")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-400" />
                        {t("common.loading")}
                      </td>
                    </tr>
                  ) : (data?.items || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        {t("common.empty_state")}
                      </td>
                    </tr>
                  ) : (
                    data?.items.map((item) => {
                      const bookQty = Number(item.current_quantity ?? (item as any).current_stock ?? 0);
                      const unitCost = Number(item.cost_per_unit ?? (item as any).estimated_unit_value ?? 0);
                      const physicalQty = physicalCounts[item.id] !== undefined ? physicalCounts[item.id] : bookQty;
                      const diff = physicalQty - bookQty;
                      const finDiff = diff * unitCost;

                      return (
                        <tr key={item.id} className="hover:bg-slate-800/30 transition">
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-400">{item.item_code}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-white">{item.item_name}</div>
                            <div className="text-xs text-slate-500">{item.category}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-300">{item.warehouse_location}</td>
                          <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-200">
                            {bookQty} <span className="text-[11px] font-normal text-slate-500">{item.unit_of_measure}</span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-xl p-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setPhysicalCounts((prev) => ({
                                    ...prev,
                                    [item.id]: Math.max(0, physicalQty - 1),
                                  }))
                                }
                                className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-sm cursor-pointer"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="0"
                                value={physicalQty}
                                onChange={(e) =>
                                  setPhysicalCounts((prev) => ({
                                    ...prev,
                                    [item.id]: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-16 text-center bg-transparent text-sm font-mono font-bold text-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPhysicalCounts((prev) => ({
                                    ...prev,
                                    [item.id]: physicalQty + 1,
                                  }))
                                }
                                className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-sm cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {diff === 0 ? (
                              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
                                {t("inventory.matched")}
                              </span>
                            ) : diff > 0 ? (
                              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono">
                                +{diff} {t("inventory.surplus")}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 font-mono">
                                {diff} {t("inventory.deficit")}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs">
                            {diff === 0 ? (
                              <span className="text-slate-500">0.00 {t("common.sar")}</span>
                            ) : diff > 0 ? (
                              <span className="text-emerald-400 font-bold">+{finDiff.toLocaleString()} {t("common.sar")}</span>
                            ) : (
                              <span className="text-rose-400 font-bold">{finDiff.toLocaleString()} {t("common.sar")}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Audit Justification Notes */}
          <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800 space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">{t("inventory.audit_notes")}</label>
            <textarea
              rows={2}
              value={auditNotes}
              onChange={(e) => setAuditNotes(e.target.value)}
              placeholder="تسجيل مبررات الفروقات وتوصيات لجنة الجرد المستودعي المعتمدة..."
              className="w-full bg-slate-900/80 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      )}

      {/* Modal 1: Add Item */}
      {isItemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-400" />
                {t("inventory.add_item")}
              </h3>
              <button
                onClick={() => setIsItemModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.item_code")}</label>
                  <input
                    type="text"
                    required
                    value={itemForm.item_code}
                    onChange={(e) => setItemForm({ ...itemForm, item_code: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.item_name")}</label>
                  <input
                    type="text"
                    required
                    value={itemForm.item_name}
                    onChange={(e) => setItemForm({ ...itemForm, item_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.category")}</label>
                  <input
                    type="text"
                    required
                    value={itemForm.category}
                    onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.unit")}</label>
                  <input
                    type="text"
                    required
                    value={itemForm.unit_of_measure}
                    onChange={(e) => setItemForm({ ...itemForm, unit_of_measure: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.warehouse_location")}</label>
                  <input
                    type="text"
                    required
                    value={itemForm.warehouse_location}
                    onChange={(e) => setItemForm({ ...itemForm, warehouse_location: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.current_qty")}</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={itemForm.current_quantity}
                    onChange={(e) => setItemForm({ ...itemForm, current_quantity: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.min_reorder")}</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={itemForm.min_reorder_level}
                    onChange={(e) => setItemForm({ ...itemForm, min_reorder_level: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.cost_per_unit")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={itemForm.cost_per_unit}
                    onChange={(e) => setItemForm({ ...itemForm, cost_per_unit: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsItemModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingItem}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-amber-600/25 transition disabled:opacity-50"
                >
                  {submittingItem ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 1.5: Edit Item */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Pencil className="w-5 h-5 text-amber-400" />
                <span>{t("common.edit") || "تعديل"} {editingItem.item_name}</span>
              </h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateItem} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.item_code")}</label>
                  <input
                    type="text"
                    disabled
                    value={editingItem.item_code}
                    className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl px-3.5 py-2 text-sm text-slate-400 font-mono cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.item_name")}</label>
                  <input
                    type="text"
                    required
                    value={editItemForm.item_name}
                    onChange={(e) => setEditItemForm({ ...editItemForm, item_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.category")}</label>
                  <input
                    type="text"
                    required
                    value={editItemForm.category}
                    onChange={(e) => setEditItemForm({ ...editItemForm, category: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.unit")}</label>
                  <input
                    type="text"
                    required
                    value={editItemForm.unit_of_measure}
                    onChange={(e) => setEditItemForm({ ...editItemForm, unit_of_measure: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.warehouse_location")}</label>
                  <input
                    type="text"
                    required
                    value={editItemForm.warehouse_location}
                    onChange={(e) => setEditItemForm({ ...editItemForm, warehouse_location: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.min_reorder")}</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={editItemForm.min_reorder_level}
                    onChange={(e) => setEditItemForm({ ...editItemForm, min_reorder_level: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.cost_per_unit")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={editItemForm.cost_per_unit}
                    onChange={(e) => setEditItemForm({ ...editItemForm, cost_per_unit: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">تاريخ انتهاء الصلاحية</label>
                  <input
                    type="date"
                    value={editItemForm.expiry_date}
                    onChange={(e) => setEditItemForm({ ...editItemForm, expiry_date: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="edit_is_in_kind"
                  checked={editItemForm.is_in_kind_donation}
                  onChange={(e) => setEditItemForm({ ...editItemForm, is_in_kind_donation: e.target.checked })}
                  className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500"
                />
                <label htmlFor="edit_is_in_kind" className="text-xs text-slate-300">
                  {t("inventory.type_donation_in")} (تبرع عيني)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditItem}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-amber-600/25 transition disabled:opacity-50"
                >
                  {submittingEditItem ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Record Movement / Voucher */}
      {isTxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-emerald-400" />
                {t("inventory.record_movement")}
              </h3>
              <button
                onClick={() => setIsTxModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTransaction} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.item_name")}</label>
                <select
                  value={txForm.inventory_item_id}
                  onChange={(e) => {
                    const selId = e.target.value;
                    const itm = data?.items.find((i) => String(i.id) === selId);
                    setTxForm({
                      ...txForm,
                      inventory_item_id: selId,
                      unit_cost: itm ? Number(itm.cost_per_unit) : txForm.unit_cost,
                    });
                  }}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  {(data?.items || []).map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.item_name} ({i.item_code}) — {i.current_quantity} {i.unit_of_measure}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.movement_type")}</label>
                <select
                  value={txForm.transaction_type}
                  onChange={(e) => setTxForm({ ...txForm, transaction_type: e.target.value as any })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="donation_in">{t("inventory.type_donation_in")}</option>
                  <option value="distribution_out">{t("inventory.type_distribution_out")}</option>
                  <option value="purchase_in">{t("inventory.type_purchase_in")}</option>
                  <option value="damaged_out">{t("inventory.type_damaged_out")}</option>
                  <option value="adjustment">{t("inventory.type_adjustment")}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.current_qty")}</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={txForm.quantity}
                    onChange={(e) => setTxForm({ ...txForm, quantity: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.cost_per_unit")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={txForm.unit_cost}
                    onChange={(e) => setTxForm({ ...txForm, unit_cost: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              {txForm.transaction_type === "donation_in" ? (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.donor_party")}</label>
                  <input
                    type="text"
                    value={txForm.donor_name}
                    onChange={(e) => setTxForm({ ...txForm, donor_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.beneficiary_party")}</label>
                  <input
                    type="text"
                    value={txForm.beneficiary_name}
                    onChange={(e) => setTxForm({ ...txForm, beneficiary_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("inventory.ref_document")}</label>
                <input
                  type="text"
                  value={txForm.reference_document}
                  onChange={(e) => setTxForm({ ...txForm, reference_document: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsTxModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingTx}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-amber-600/25 transition disabled:opacity-50"
                >
                  {submittingTx ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Printable Official Warehouse / In-Kind Voucher */}
      {showVoucherModal && selectedTxForVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none text-slate-800">
            {/* Header / Actions Bar (Hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedTxForVoucher.transaction_type === "donation_in"
                    ? t("inventory.voucher_title_in")
                    : selectedTxForVoucher.transaction_type === "distribution_out"
                    ? t("inventory.voucher_title_out")
                    : t("inventory.voucher_title_general")}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t("inventory.print_voucher")}</span>
                </button>
                <button
                  onClick={() => setShowVoucherModal(false)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Official Voucher Document */}
            <div className="border border-slate-200/90 rounded-2xl p-7 bg-slate-50/20 space-y-6">
              {/* Document Letterhead */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-4 text-start">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">المملكة العربية السعودية</h4>
                  <p className="text-[10px] text-slate-500">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-emerald-800 mt-1">{t("brand.name")}</h2>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                    ترخيص رقم: NCNP-LIC-2024-9981
                  </span>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-slate-300 rounded-lg flex items-center justify-center bg-white shadow-xs ms-auto">
                    <QrCode className="w-12 h-12 text-slate-800" />
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 block mt-1">
                    {selectedTxForVoucher.reference_document || `IN-TX-2026-${selectedTxForVoucher.id}`}
                  </span>
                </div>
              </div>

              {/* Title & Voucher Type */}
              <div className="text-center space-y-1">
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest block">
                  مستند قيد ومستودع معتمد
                </span>
                <h3 className="text-lg font-black text-slate-900 border-b-2 border-amber-500/80 pb-1 inline-block">
                  {selectedTxForVoucher.transaction_type === "donation_in"
                    ? t("inventory.voucher_title_in")
                    : selectedTxForVoucher.transaction_type === "distribution_out"
                    ? t("inventory.voucher_title_out")
                    : t("inventory.voucher_title_general")}
                </h3>
              </div>

              {/* Metadata Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">رقم المستند</span>
                  <span className="font-mono font-bold text-slate-800 block mt-0.5">
                    {selectedTxForVoucher.reference_document || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">تاريخ القيد</span>
                  <span className="font-mono text-slate-700 block mt-0.5">
                    {selectedTxForVoucher.created_at ? selectedTxForVoucher.created_at.split("T")[0] : "2026-10-21"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">نوع الحركة المستودعية</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">
                    {t(`inventory.type_${selectedTxForVoucher.transaction_type}`) || selectedTxForVoucher.transaction_type}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">
                    {selectedTxForVoucher.donor_name ? t("inventory.donor_party") : t("inventory.beneficiary_party")}
                  </span>
                  <span className="font-bold text-emerald-800 block mt-0.5">
                    {selectedTxForVoucher.donor_name || selectedTxForVoucher.beneficiary_name || "المستودع الرئيسي"}
                  </span>
                </div>
              </div>

              {/* Items Details Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-xs">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                      <th className="px-3 py-2 text-start">{t("inventory.item_code")}</th>
                      <th className="px-3 py-2 text-start">{t("inventory.item_name")}</th>
                      <th className="px-3 py-2 text-center">{t("inventory.current_qty")}</th>
                      <th className="px-3 py-2 text-end">{t("inventory.cost_per_unit")}</th>
                      <th className="px-3 py-2 text-end">{t("common.amount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="font-mono">
                      <td className="px-3 py-2.5 text-slate-500 text-[11px]">
                        {selectedTxForVoucher.item?.item_code || "SKU-9921"}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-slate-900 font-sans">
                        {selectedTxForVoucher.item?.item_name || "مادة عينية معتمدة"}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-slate-800">
                        {selectedTxForVoucher.quantity} {selectedTxForVoucher.item?.unit_of_measure || "وحدة"}
                      </td>
                      <td className="px-3 py-2.5 text-end text-slate-600">
                        {Number(selectedTxForVoucher.unit_cost).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold text-emerald-700 text-sm">
                        {Number(selectedTxForVoucher.total_cost).toLocaleString()} {t("common.sar")}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Regulatory NCNP Statement */}
              <div className="flex items-center gap-2 p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-amber-950 text-xs">
                <CheckCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-[11px] font-medium leading-relaxed">
                  {t("inventory.in_kind_disclaimer")}
                </p>
              </div>

              {/* Signatures & Seal Block */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200 text-center">
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("inventory.warehouse_keeper")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-24 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">مطابقة الجرد والتسليم</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("inventory.recipient_signature")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-24 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">استلام سليم بالمواصفات</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    ختم المستودع والجمعية
                  </span>
                  <div className="w-14 h-14 border border-amber-300 rounded-full mx-auto flex items-center justify-center text-[9px] text-amber-700 font-mono bg-amber-50/50">
                    ختم معتمد
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Certified Official Inventory Audit Minutes */}
      {showAuditMinutesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none text-slate-800">
            {/* Header / Actions Bar (Hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:hidden">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {t("inventory.audit_minutes_title")}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t("inventory.print_audit_minutes")}</span>
                </button>
                <button
                  onClick={() => setShowAuditMinutesModal(false)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Official Minutes Document */}
            <div className="border border-slate-200/90 rounded-2xl p-7 bg-slate-50/20 space-y-6">
              {/* Document Letterhead */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-4 text-start">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">المملكة العربية السعودية</h4>
                  <p className="text-[10px] text-slate-500">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-amber-800 mt-1">{t("brand.name")}</h2>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono bg-amber-50 text-amber-700 border border-amber-200">
                    ترخيص رقم: NCNP-LIC-2024-9981
                  </span>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-slate-300 rounded-lg flex items-center justify-center bg-white shadow-xs ms-auto">
                    <QrCode className="w-12 h-12 text-slate-800" />
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 block mt-1">
                    REF-INV-AUDIT-2026-Q4
                  </span>
                </div>
              </div>

              {/* Title & Audit Info */}
              <div className="text-center space-y-2">
                <h3 className="text-lg font-black text-slate-900 border-b-2 border-slate-900 pb-1 inline-block">
                  {t("inventory.audit_minutes_title")}
                </h3>
                <p className="text-xs text-slate-600">
                  محضر رسمي معتمد صادر عن لجنة الجرد المستودعي الدوري لحصر ومطابقة الأرصدة الفعلية
                </p>
              </div>

              {/* Audit Meta Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">تاريخ انعقاد الجرد</span>
                  <span className="font-mono font-bold text-slate-800 block mt-0.5">
                    {new Date().toISOString().split("T")[0]}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">الموقع المستودعي</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">
                    المستودع المركزي - الرياض
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">دورة الجرد</span>
                  <span className="font-semibold text-amber-800 block mt-0.5">
                    الجرد الدوري الشامل - Q4
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">حالة الاعتماد النظامي</span>
                  <span className="font-bold text-emerald-700 block mt-0.5">
                    معتمد ومطابق للحوكمة
                  </span>
                </div>
              </div>

              {/* Counted Items Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-xs">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                      <th className="px-3 py-2 text-start">{t("inventory.item_code")}</th>
                      <th className="px-3 py-2 text-start">{t("inventory.item_name")}</th>
                      <th className="px-3 py-2 text-center">{t("inventory.book_quantity")}</th>
                      <th className="px-3 py-2 text-center">{t("inventory.physical_quantity")}</th>
                      <th className="px-3 py-2 text-center">{t("inventory.variance")}</th>
                      <th className="px-3 py-2 text-end">{t("inventory.financial_variance")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.items || []).map((item) => {
                      const bookQty = Number(item.current_quantity ?? (item as any).current_stock ?? 0);
                      const unitCost = Number(item.cost_per_unit ?? (item as any).estimated_unit_value ?? 0);
                      const physicalQty = physicalCounts[item.id] !== undefined ? physicalCounts[item.id] : bookQty;
                      const diff = physicalQty - bookQty;
                      const finDiff = diff * unitCost;

                      return (
                        <tr key={item.id} className="border-b border-slate-100 font-mono">
                          <td className="px-3 py-2 text-slate-500 text-[11px]">{item.item_code}</td>
                          <td className="px-3 py-2 font-bold text-slate-900 font-sans">{item.item_name}</td>
                          <td className="px-3 py-2 text-center text-slate-700">{bookQty}</td>
                          <td className="px-3 py-2 text-center font-bold text-slate-900">{physicalQty}</td>
                          <td className="px-3 py-2 text-center">
                            {diff === 0 ? (
                              <span className="text-slate-500 text-[11px] font-sans">متطابق</span>
                            ) : diff > 0 ? (
                              <span className="text-emerald-700 font-bold">+{diff} فائض</span>
                            ) : (
                              <span className="text-rose-600 font-bold">{diff} عجز</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-end font-bold">
                            {diff === 0 ? (
                              <span className="text-slate-400">0.00 {t("common.sar")}</span>
                            ) : diff > 0 ? (
                              <span className="text-emerald-700">+{finDiff.toLocaleString()} {t("common.sar")}</span>
                            ) : (
                              <span className="text-rose-600">{finDiff.toLocaleString()} {t("common.sar")}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Justifications & Notes */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-xs space-y-1">
                <span className="font-bold text-slate-900 block">{t("inventory.audit_notes")}:</span>
                <p className="text-[11px] leading-relaxed">
                  {auditNotes || "أقرت لجنة الجرد مطابقة الأرصدة الفعلية للمستودع وإجراء التسويات القيدية اللازمة لضبط المخزون الدفتري وفق اشتراطات السلامة المالية."}
                </p>
              </div>

              {/* Regulatory NCNP Statement */}
              <div className="flex items-center gap-2 p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-amber-950 text-xs">
                <CheckCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-[11px] font-medium leading-relaxed">
                  {t("inventory.audit_disclaimer")}
                </p>
              </div>

              {/* Quadruple Signatures & Seal Block */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-slate-200 text-center">
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("inventory.warehouse_keeper")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-24 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">حصر المخزون</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("inventory.inventory_committee_head")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-24 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">اعتماد اللجنة</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("inventory.internal_auditor")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-24 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">مطابقة الحوكمة</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    ختم الجمعية واللجنة
                  </span>
                  <div className="w-14 h-14 border border-amber-300 rounded-full mx-auto flex items-center justify-center text-[9px] text-amber-700 font-mono bg-amber-50/50">
                    ختم معتمد
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

