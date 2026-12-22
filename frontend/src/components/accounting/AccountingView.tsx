"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
import { 
  Download,
  FolderTree, 
  RefreshCw, 
  Layers, 
  FileSpreadsheet, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  AlertTriangle,
  Search,
  X,
  ChevronDown,
  ChevronRight,
  Receipt,
  Pencil
} from "lucide-react";
import { VouchersTab } from "./VouchersTab";

interface AccountItem {
  id: number;
  account_code: string;
  account_name: string;
  account_type: string;
  restriction_type: string;
  level: number;
  children?: AccountItem[];
}

interface CostCenterItem {
  id: number;
  center_code: string;
  center_name: string;
  category: string;
  allocated_budget: number;
}

interface JournalEntryLine {
  id?: number;
  account_id: number;
  account_code?: string;
  account_name?: string;
  cost_center_id?: number | null;
  cost_center_name?: string | null;
  debit: number;
  credit: number;
  memo?: string;
}

interface JournalEntryItem {
  id: number;
  entry_number: string;
  entry_date: string;
  entry_type: string;
  source_module: string;
  description: string;
  status: string;
  posted_by_name: string | null;
  total_debit: number;
  total_credit: number;
  lines: JournalEntryLine[];
}

interface FinancialStatementsData {
  trial_balance: {
    accounts: Array<{
      account_id: number;
      account_code: string;
      account_name: string;
      account_type: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
    total_debit: number;
    total_credit: number;
    is_balanced: boolean;
  };
  statement_of_activities: {
    total_revenues: number;
    total_expenses: number;
    net_surplus_deficit: number;
  };
  statement_of_financial_position: {
    total_assets: number;
    total_liabilities: number;
    net_assets: number;
  };
}

export function AccountingView() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"coa" | "cost_centers" | "entries" | "reports" | "vouchers">("coa");
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterItem[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntryItem[]>([]);
  const [statements, setStatements] = useState<FinancialStatementsData | null>(null);
  const [statementsSubTab, setStatementsSubTab] = useState<"trial_balance" | "activities" | "position">("trial_balance");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedAccounts, setExpandedAccounts] = useState<Record<number, boolean>>({});

  // New Journal Entry Modal State
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [submittingEntry, setSubmittingEntry] = useState(false);
  const [entryForm, setEntryForm] = useState({
    entry_date: new Date().toISOString().split("T")[0],
    description: "",
    entry_type: "manual",
    lines: [
      { account_id: 0, cost_center_id: null as number | null, debit: 0, credit: 0, memo: "" },
      { account_id: 0, cost_center_id: null as number | null, debit: 0, credit: 0, memo: "" },
    ],
  });

  // Account Modal States
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [submittingAccount, setSubmittingAccount] = useState(false);
  const [accountForm, setAccountForm] = useState({
    account_code: "",
    account_name: "",
    account_type: "asset",
    restriction_type: "unrestricted",
    parent_id: null as number | null,
    level: 1,
  });

  const [editingAccount, setEditingAccount] = useState<AccountItem | null>(null);
  const [submittingEditAccount, setSubmittingEditAccount] = useState(false);
  const [editAccountForm, setEditAccountForm] = useState({
    account_name: "",
    account_type: "asset",
    restriction_type: "unrestricted",
  });

  // Cost Center Modal States
  const [isCostCenterModalOpen, setIsCostCenterModalOpen] = useState(false);
  const [submittingCostCenter, setSubmittingCostCenter] = useState(false);
  const [costCenterForm, setCostCenterForm] = useState({
    center_code: "",
    center_name: "",
    category: "programs",
    allocated_budget: 0,
  });

  const [editingCostCenter, setEditingCostCenter] = useState<CostCenterItem | null>(null);
  const [submittingEditCostCenter, setSubmittingEditCostCenter] = useState(false);
  const [editCostCenterForm, setEditCostCenterForm] = useState({
    center_name: "",
    category: "programs",
    allocated_budget: 0,
  });

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAccount(true);
    try {
      const res = await apiRequest("/tenant/chart-of-accounts", {
        method: "POST",
        body: JSON.stringify(accountForm),
      });
      if (res.success) {
        setIsAccountModalOpen(false);
        setAccountForm({
          account_code: "",
          account_name: "",
          account_type: "asset",
          restriction_type: "unrestricted",
          parent_id: null,
          level: 1,
        });
        await fetchAccountingData();
      }
    } catch (e) {
      console.error("Failed to create account", e);
    } finally {
      setSubmittingAccount(false);
    }
  };

  const handleOpenEditAccount = (acc: AccountItem) => {
    setEditingAccount(acc);
    setEditAccountForm({
      account_name: acc.account_name,
      account_type: acc.account_type,
      restriction_type: acc.restriction_type || "unrestricted",
    });
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    setSubmittingEditAccount(true);
    try {
      const res = await apiRequest(`/tenant/chart-of-accounts/${editingAccount.id}`, {
        method: "PUT",
        body: JSON.stringify(editAccountForm),
      });
      if (res.success) {
        setEditingAccount(null);
        await fetchAccountingData();
      }
    } catch (e) {
      console.error("Failed to update account", e);
    } finally {
      setSubmittingEditAccount(false);
    }
  };

  const handleCreateCostCenter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCostCenter(true);
    try {
      const res = await apiRequest("/tenant/cost-centers", {
        method: "POST",
        body: JSON.stringify(costCenterForm),
      });
      if (res.success) {
        setIsCostCenterModalOpen(false);
        setCostCenterForm({
          center_code: "",
          center_name: "",
          category: "programs",
          allocated_budget: 0,
        });
        await fetchAccountingData();
      }
    } catch (e) {
      console.error("Failed to create cost center", e);
    } finally {
      setSubmittingCostCenter(false);
    }
  };

  const handleOpenEditCostCenter = (cc: CostCenterItem) => {
    setEditingCostCenter(cc);
    setEditCostCenterForm({
      center_name: cc.center_name,
      category: cc.category,
      allocated_budget: Number(cc.allocated_budget) || 0,
    });
  };

  const handleUpdateCostCenter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCostCenter) return;
    setSubmittingEditCostCenter(true);
    try {
      const res = await apiRequest(`/tenant/cost-centers/${editingCostCenter.id}`, {
        method: "PUT",
        body: JSON.stringify(editCostCenterForm),
      });
      if (res.success) {
        setEditingCostCenter(null);
        await fetchAccountingData();
      }
    } catch (e) {
      console.error("Failed to update cost center", e);
    } finally {
      setSubmittingEditCostCenter(false);
    }
  };


  const fetchAccountingData = async () => {
    setLoading(true);
    try {
      const [accRes, ccRes, jeRes, stmtRes] = await Promise.all([
        apiRequest("/tenant/chart-of-accounts"),
        apiRequest("/tenant/cost-centers"),
        apiRequest("/tenant/journal-entries"),
        apiRequest("/tenant/financial-statements"),
      ]);
      if (accRes.success) setAccounts(accRes.data);
      if (ccRes.success) setCostCenters(ccRes.data);
      if (jeRes.success) setJournalEntries(jeRes.data);
      if (stmtRes.success && stmtRes.data) setStatements(stmtRes.data);
    } catch (e) {
      console.error("Failed to load accounting data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccountingData();
  }, []);

  // Flattened accounts for select dropdown
  const flattenAccounts = (list: AccountItem[]): AccountItem[] => {
    let result: AccountItem[] = [];
    list.forEach((acc) => {
      result.push(acc);
      if (acc.children && acc.children.length > 0) {
        result = result.concat(flattenAccounts(acc.children));
      }
    });
    return result;
  };

  const flatAccounts = flattenAccounts(accounts);

  const toggleExpand = (id: number) => {
    setExpandedAccounts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Balancing logic for journal entry modal
  const totalDebit = entryForm.lines.reduce((acc, curr) => acc + (Number(curr.debit) || 0), 0);
  const totalCredit = entryForm.lines.reduce((acc, curr) => acc + (Number(curr.credit) || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;

  const handleAddLine = () => {
    setEntryForm({
      ...entryForm,
      lines: [
        ...entryForm.lines,
        { account_id: 0, cost_center_id: null, debit: 0, credit: 0, memo: "" },
      ],
    });
  };

  const handleRemoveLine = (index: number) => {
    if (entryForm.lines.length <= 2) return;
    const newLines = [...entryForm.lines];
    newLines.splice(index, 1);
    setEntryForm({ ...entryForm, lines: newLines });
  };

  const handleLineChange = (index: number, field: string, value: any) => {
    const newLines = [...entryForm.lines];
    newLines[index] = { ...newLines[index], [field]: value };
    setEntryForm({ ...entryForm, lines: newLines });
  };

  const handleCreateJournalEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBalanced) return;

    setSubmittingEntry(true);
    try {
      const res = await apiRequest("/tenant/journal-entries", {
        method: "POST",
        body: JSON.stringify(entryForm),
      });
      if (res.success) {
        setIsEntryModalOpen(false);
        setEntryForm({
          entry_date: new Date().toISOString().split("T")[0],
          description: "",
          entry_type: "manual",
          lines: [
            { account_id: 0, cost_center_id: null, debit: 0, credit: 0, memo: "" },
            { account_id: 0, cost_center_id: null, debit: 0, credit: 0, memo: "" },
          ],
        });
        await fetchAccountingData();
      }
    } catch (e) {
      console.error("Failed to post journal entry", e);
    } finally {
      setSubmittingEntry(false);
    }
  };

  const renderAccountRow = (acc: AccountItem, depth = 0) => {
    const hasChildren = acc.children && acc.children.length > 0;
    const isExpanded = expandedAccounts[acc.id] ?? true;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matches =
        acc.account_name.toLowerCase().includes(query) ||
        acc.account_code.includes(query);
      if (!matches && !hasChildren) return null;
    }

    return (
      <React.Fragment key={acc.id}>
        <tr className="hover:bg-zinc-50/70 border-b border-zinc-100 text-xs transition-colors">
          <td
            className="py-2.5 px-4 font-mono font-bold text-zinc-800"
            style={{ paddingInlineStart: `${depth * 20 + 16}px` }}
          >
            <span className="inline-flex items-center gap-1.5">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleExpand(acc.id)}
                  className="p-0.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                </button>
              ) : (
                <span className="w-3.5" />
              )}
              <FolderTree className="w-3.5 h-3.5 text-zinc-400" />
              <span>{acc.account_code}</span>
            </span>
          </td>
          <td className="py-2.5 px-4 font-semibold text-zinc-800">{acc.account_name}</td>
          <td className="py-2.5 px-4 uppercase text-[10px] font-mono text-zinc-500">
            {acc.account_type}
          </td>
          <td className="py-2.5 px-4">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200/60">
              {t(`accounting.${acc.restriction_type}`) || acc.restriction_type}
            </span>
          </td>
          <td className="py-2.5 px-4 text-center font-mono text-zinc-400 text-[11px]">{acc.level}</td>
          <td className="py-2.5 px-4 text-center">
            <button
              type="button"
              onClick={() => handleOpenEditAccount(acc)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 hover:bg-emerald-50 text-zinc-600 hover:text-emerald-700 text-[10px] font-semibold transition-colors cursor-pointer"
            >
              <Pencil className="w-2.5 h-2.5" />
              <span>{t("common.edit")}</span>
            </button>
          </td>
        </tr>
        {hasChildren &&
          isExpanded &&
          acc.children!.map((child) => renderAccountRow(child, depth + 1))}
      </React.Fragment>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200/70">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900">
            {t("accounting.title")}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">{t("accounting.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAccountingData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 shadow-2xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${loading ? "animate-spin" : ""}`} />
            <span>{t("common.refresh")}</span>
          </button>
          <button
            onClick={() => {
              if (activeTab === "coa") {
                const headers = ["كود الحساب", "اسم الحساب", "النوع", "التقييد الشرعي", "المستوى"];
                const rows = accounts.map((a) => [a.account_code, a.account_name, a.account_type, a.restriction_type, a.level]);
                exportToCsv("دليل_الحسابات_يمنان", headers, rows);
              } else if (activeTab === "entries") {
                const headers = ["رقم القيد", "التاريخ", "البيان والوصف", "إجمالي المدين", "إجمالي الدائن", "الحالة"];
                const rows = journalEntries.map((j) => [j.entry_number, j.entry_date, j.description, j.total_debit, j.total_credit, j.status]);
                exportToCsv("سجل_القيود_اليومية_يمنان", headers, rows);
              } else {
                const headers = ["كود المركز", "اسم مركز التكلفة", "التصنيف", "الموازنة المعتمدة (ر.س)"];
                const rows = costCenters.map((c) => [c.center_code, c.center_name, c.category, c.allocated_budget]);
                exportToCsv("مراكز_التكلفة_والمشاريع_يمنان", headers, rows);
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-2xs transition-colors cursor-pointer"
            title="تصدير إلى Excel"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">تصدير Excel</span>
          </button>
          <button
            onClick={() => setIsEntryModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t("accounting.new_entry")}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-zinc-100/80 rounded-xl w-fit border border-zinc-200/60">
        <button
          onClick={() => setActiveTab("coa")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "coa"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <FolderTree className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t("accounting.tab_coa")}</span>
        </button>
        <button
          onClick={() => setActiveTab("cost_centers")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "cost_centers"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-cyan-600" />
          <span>{t("accounting.tab_cost_centers")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-zinc-100 text-zinc-600 font-mono">
            {costCenters.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("entries")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "entries"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t("accounting.tab_journal_entries")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-50 text-emerald-700 font-mono">
            {journalEntries.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("reports")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "reports"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <FolderTree className="w-3.5 h-3.5 text-blue-600" />
          <span>{t("reports.title")}</span>
        </button>
        <button
          onClick={() => setActiveTab("vouchers")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "vouchers"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <Receipt className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t("vouchers.tab_vouchers")}</span>
        </button>
      </div>

      {/* TAB 1: Chart of Accounts Tree */}
      {activeTab === "coa" && (
        <div className="surface-card bg-white overflow-hidden space-y-4 p-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute inset-y-0 start-3 my-auto text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("common.search")}
                className="w-full ps-9 pe-3 py-1.5 bg-zinc-50/70 border border-zinc-200 rounded-lg text-xs text-zinc-800 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-400"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-400 font-medium">
                {t("accounting.coa_subtitle")}
              </span>
              <button
                type="button"
                onClick={() => setIsAccountModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t("accounting.add_account") || "إضافة حساب"}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-zinc-100 rounded-xl">
            <table className="w-full text-start text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-50/80 text-[11px] font-semibold text-zinc-500 border-b border-zinc-200">
                  <th className="py-2.5 px-4 text-start">{t("accounting.account_code")}</th>
                  <th className="py-2.5 px-4 text-start">{t("accounting.account_name")}</th>
                  <th className="py-2.5 px-4 text-start">{t("accounting.account_type")}</th>
                  <th className="py-2.5 px-4 text-start">{t("accounting.restriction")}</th>
                  <th className="py-2.5 px-4 text-center">{t("accounting.level")}</th>
                  <th className="py-2.5 px-4 text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                      {t("common.loading")}
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-400">
                      {t("common.empty_state")}
                    </td>
                  </tr>
                ) : (
                  accounts.map((acc) => renderAccountRow(acc, 0))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Cost Centers & Project Budgets */}
      {activeTab === "cost_centers" && (
        <div className="surface-card bg-white p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("accounting.tab_cost_centers")}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">{t("accounting.project_budget")}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-zinc-400">
                {costCenters.length} {t("common.all")}
              </span>
              <button
                type="button"
                onClick={() => setIsCostCenterModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t("accounting.add_cost_center") || "إضافة مركز تكلفة"}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {costCenters.map((cc) => (
              <div
                key={cc.id}
                className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 hover:bg-white hover:border-zinc-300 transition-all space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-zinc-800">
                      {cc.center_code}
                    </span>
                    <h3 className="text-sm font-bold text-zinc-900 mt-0.5">{cc.center_name}</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                      {cc.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenEditCostCenter(cc)}
                      className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 transition-colors cursor-pointer"
                      title={t("common.edit")}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-zinc-200/60">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-zinc-500">{t("accounting.project_budget")}</span>
                    <span className="font-mono font-bold text-zinc-900">
                      {Number(cc.allocated_budget).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                  <div className="w-full bg-zinc-200 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-600 h-full rounded-full w-2/5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Journal Entries & Vouchers */}
      {activeTab === "entries" && (
        <div className="surface-card bg-white p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("accounting.tab_journal_entries")}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">{t("accounting.balance_status")}</p>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {journalEntries.length} {t("accounting.entry_number")}
            </span>
          </div>

          <div className="space-y-3">
            {journalEntries.map((je) => (
              <div
                key={je.id}
                className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/40 hover:bg-white hover:border-zinc-300 transition-all space-y-3 shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md font-mono text-xs font-bold bg-zinc-900 text-white">
                      {je.entry_number}
                    </span>
                    <span className="text-xs font-mono text-zinc-500">{je.entry_date}</span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70 uppercase">
                      {je.entry_type}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-zinc-500">{t("accounting.posted_by")}:</span>
                    <span className="font-semibold text-zinc-800">{je.posted_by_name || "—"}</span>
                    <div className="flex items-center gap-1 font-mono font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200/60">
                      <span>{Number(je.total_debit).toLocaleString()}</span>
                      <span className="text-[10px] text-zinc-500">{t("common.sar")}</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-zinc-700 font-medium">{je.description}</p>

                {/* Entry Lines */}
                <div className="overflow-x-auto border border-zinc-200/60 rounded-lg bg-white">
                  <table className="w-full text-start text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 text-zinc-400 border-b border-zinc-100">
                        <th className="py-1.5 px-3 text-start font-medium">{t("accounting.account")}</th>
                        <th className="py-1.5 px-3 text-start font-medium">{t("accounting.select_cost_center")}</th>
                        <th className="py-1.5 px-3 text-end font-medium">{t("accounting.debit")}</th>
                        <th className="py-1.5 px-3 text-end font-medium">{t("accounting.credit")}</th>
                        <th className="py-1.5 px-3 text-start font-medium">{t("accounting.line_memo")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {je.lines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-zinc-50/50">
                          <td className="py-1.5 px-3 font-semibold text-zinc-800">
                            {line.account_code ? `${line.account_code} - ` : ""}
                            {line.account_name}
                          </td>
                          <td className="py-1.5 px-3 text-zinc-500">
                            {line.cost_center_name || "—"}
                          </td>
                          <td className="py-1.5 px-3 text-end font-mono font-bold text-zinc-900">
                            {Number(line.debit) > 0 ? Number(line.debit).toLocaleString() : "—"}
                          </td>
                          <td className="py-1.5 px-3 text-end font-mono font-bold text-zinc-900">
                            {Number(line.credit) > 0 ? Number(line.credit).toLocaleString() : "—"}
                          </td>
                          <td className="py-1.5 px-3 text-zinc-500">{line.memo || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Regulatory Financial Statements & Trial Balance */}
      {activeTab === "reports" && statements && (
        <div className="space-y-6">
          {/* Financial Statements KPI Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-700 shrink-0">
                <FolderTree className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("reports.metric_total_assets")}</div>
                <div className="text-xl font-bold font-mono text-zinc-900 mt-0.5">
                  {Number(statements.statement_of_financial_position.total_assets).toLocaleString()}{" "}
                  <span className="text-[10px] text-zinc-400 font-sans">{t("common.sar")}</span>
                </div>
              </div>
            </div>

            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200/80 flex items-center justify-center text-purple-700 shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("reports.metric_net_assets")}</div>
                <div className="text-xl font-bold font-mono text-zinc-900 mt-0.5">
                  {Number(statements.statement_of_financial_position.net_assets).toLocaleString()}{" "}
                  <span className="text-[10px] text-zinc-400 font-sans">{t("common.sar")}</span>
                </div>
              </div>
            </div>

            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-700 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("reports.metric_total_revenues")}</div>
                <div className="text-xl font-bold font-mono text-emerald-700 mt-0.5">
                  {Number(statements.statement_of_activities.total_revenues).toLocaleString()}{" "}
                  <span className="text-[10px] text-zinc-400 font-sans">{t("common.sar")}</span>
                </div>
              </div>
            </div>

            <div className="surface-card p-4 bg-white flex items-center gap-3.5">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                statements.statement_of_activities.net_surplus_deficit >= 0
                  ? "bg-emerald-50 border-emerald-200/80 text-emerald-700"
                  : "bg-rose-50 border-rose-200/80 text-rose-700"
              }`}>
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-500 font-medium">{t("reports.metric_net_surplus")}</div>
                <div className={`text-xl font-bold font-mono mt-0.5 ${
                  statements.statement_of_activities.net_surplus_deficit >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}>
                  {Number(statements.statement_of_activities.net_surplus_deficit).toLocaleString()}{" "}
                  <span className="text-[10px] text-zinc-400 font-sans">{t("common.sar")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Statements Sub-Tabs */}
          <div className="surface-card bg-white overflow-hidden space-y-4 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setStatementsSubTab("trial_balance")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    statementsSubTab === "trial_balance"
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {t("reports.tab_trial_balance")}
                </button>
                <button
                  onClick={() => setStatementsSubTab("activities")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    statementsSubTab === "activities"
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {t("reports.tab_activities")}
                </button>
                <button
                  onClick={() => setStatementsSubTab("position")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                    statementsSubTab === "position"
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {t("reports.tab_position")}
                </button>
              </div>

              {statementsSubTab === "trial_balance" && (
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200/60">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t("reports.balanced_trial_notice")}
                  </span>
                </div>
              )}
            </div>

            {/* Trial Balance Table */}
            {statementsSubTab === "trial_balance" && (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200/80 text-zinc-500 font-medium bg-zinc-50/50">
                      <th className="py-2.5 px-3 text-start">{t("reports.account_code")}</th>
                      <th className="py-2.5 px-3 text-start">{t("reports.account_name")}</th>
                      <th className="py-2.5 px-3 text-start">{t("reports.account_type")}</th>
                      <th className="py-2.5 px-3 text-end">{t("reports.debit_balance")}</th>
                      <th className="py-2.5 px-3 text-end">{t("reports.credit_balance")}</th>
                      <th className="py-2.5 px-3 text-end">{t("reports.net_balance")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 font-mono">
                    {statements.trial_balance.accounts.map((row) => (
                      <tr key={row.account_id} className="hover:bg-zinc-50/60 transition">
                        <td className="py-2 px-3 font-bold text-zinc-800">{row.account_code}</td>
                        <td className="py-2 px-3 font-sans font-medium text-zinc-900">{row.account_name}</td>
                        <td className="py-2 px-3 uppercase text-[10px] text-zinc-500">{row.account_type}</td>
                        <td className="py-2 px-3 text-end font-bold text-zinc-900">
                          {row.debit > 0 ? Number(row.debit).toLocaleString() : "—"}
                        </td>
                        <td className="py-2 px-3 text-end font-bold text-zinc-900">
                          {row.credit > 0 ? Number(row.credit).toLocaleString() : "—"}
                        </td>
                        <td className="py-2 px-3 text-end font-bold text-emerald-700">
                          {Number(row.balance).toLocaleString()} {t("common.sar")}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-zinc-100/70 font-bold border-t-2 border-zinc-300">
                      <td colSpan={3} className="py-3 px-3 font-sans text-zinc-900">
                        {t("reports.balanced_trial_notice")}
                      </td>
                      <td className="py-3 px-3 text-end text-zinc-900">
                        {Number(statements.trial_balance.total_debit).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="py-3 px-3 text-end text-zinc-900">
                        {Number(statements.trial_balance.total_credit).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="py-3 px-3 text-end text-emerald-700">
                        0.00 {t("common.sar")}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {/* Statement of Activities */}
            {statementsSubTab === "activities" && (
              <div className="space-y-4 max-w-2xl text-xs">
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-zinc-200">
                    <span className="font-semibold text-zinc-800 text-sm">{t("reports.metric_total_revenues")}</span>
                    <span className="font-mono font-bold text-sm text-emerald-700">
                      {Number(statements.statement_of_activities.total_revenues).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-zinc-200">
                    <span className="font-semibold text-zinc-800 text-sm">{t("accounting.Expenses")}</span>
                    <span className="font-mono font-bold text-sm text-rose-700">
                      {Number(statements.statement_of_activities.total_expenses).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3 bg-white px-4 rounded-lg border border-zinc-200/80 shadow-2xs">
                    <span className="font-bold text-zinc-900 text-base">{t("reports.metric_net_surplus")}</span>
                    <span className="font-mono font-bold text-base text-emerald-700">
                      {Number(statements.statement_of_activities.net_surplus_deficit).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Statement of Financial Position */}
            {statementsSubTab === "position" && (
              <div className="space-y-4 max-w-2xl text-xs">
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-zinc-200">
                    <span className="font-semibold text-zinc-800 text-sm">{t("reports.metric_total_assets")}</span>
                    <span className="font-mono font-bold text-sm text-blue-700">
                      {Number(statements.statement_of_financial_position.total_assets).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-zinc-200">
                    <span className="font-semibold text-zinc-800 text-sm">{t("accounting.Liabilities")}</span>
                    <span className="font-mono font-bold text-sm text-zinc-700">
                      {Number(statements.statement_of_financial_position.total_liabilities).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-zinc-200">
                    <span className="font-semibold text-zinc-800 text-sm">{t("reports.metric_net_assets")}</span>
                    <span className="font-mono font-bold text-sm text-purple-700">
                      {Number(statements.statement_of_financial_position.net_assets).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3 bg-white px-4 rounded-lg border border-zinc-200/80 shadow-2xs">
                    <span className="font-bold text-zinc-900 text-base">إجمالي الالتزامات وصافي الأصول (تطابق الميزانية)</span>
                    <span className="font-mono font-bold text-base text-zinc-900">
                      {Number(statements.statement_of_financial_position.total_liabilities + statements.statement_of_financial_position.net_assets).toLocaleString()} {t("common.sar")}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Vouchers & Receipts */}
      {activeTab === "vouchers" && (
        <VouchersTab costCenters={costCenters} />
      )}

      {/* MODAL: Create Balanced Journal Entry */}
      {isEntryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-2xl w-full overflow-hidden p-6 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">{t("accounting.new_entry")}</h3>
              <button
                onClick={() => setIsEntryModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateJournalEntry} className="space-y-4 text-xs overflow-y-auto pe-1 flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.entry_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={entryForm.entry_date}
                    onChange={(e) => setEntryForm({ ...entryForm, entry_date: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.entry_description")}
                  </label>
                  <input
                    type="text"
                    required
                    value={entryForm.description}
                    onChange={(e) => setEntryForm({ ...entryForm, description: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Dynamic Lines Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-800">{t("accounting.tab_journal_entries")}</span>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="flex items-center gap-1 text-emerald-600 font-semibold hover:text-emerald-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t("accounting.add_line")}</span>
                  </button>
                </div>

                <div className="space-y-2 border border-zinc-200/80 rounded-xl p-3 bg-zinc-50/50">
                  {entryForm.lines.map((line, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row items-center gap-2 p-2 bg-white rounded-lg border border-zinc-200/60 shadow-2xs">
                      {/* Account selector */}
                      <select
                        required
                        value={line.account_id}
                        onChange={(e) => handleLineChange(idx, "account_id", parseInt(e.target.value))}
                        className="w-full sm:w-1/3 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-md text-[11px] focus:outline-hidden"
                      >
                        <option value={0}>{t("accounting.select_account")}</option>
                        {flatAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.account_code} - {acc.account_name}
                          </option>
                        ))}
                      </select>

                      {/* Cost Center selector */}
                      <select
                        value={line.cost_center_id || ""}
                        onChange={(e) =>
                          handleLineChange(
                            idx,
                            "cost_center_id",
                            e.target.value ? parseInt(e.target.value) : null
                          )
                        }
                        className="w-full sm:w-1/4 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-md text-[11px] focus:outline-hidden"
                      >
                        <option value="">{t("accounting.select_cost_center")}</option>
                        {costCenters.map((cc) => (
                          <option key={cc.id} value={cc.id}>
                            {cc.center_name}
                          </option>
                        ))}
                      </select>

                      {/* Debit */}
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder={t("accounting.debit")}
                        value={line.debit || ""}
                        onChange={(e) =>
                          handleLineChange(idx, "debit", parseFloat(e.target.value) || 0)
                        }
                        className="w-full sm:w-24 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-md text-[11px] font-mono text-end focus:outline-hidden"
                      />

                      {/* Credit */}
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder={t("accounting.credit")}
                        value={line.credit || ""}
                        onChange={(e) =>
                          handleLineChange(idx, "credit", parseFloat(e.target.value) || 0)
                        }
                        className="w-full sm:w-24 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-md text-[11px] font-mono text-end focus:outline-hidden"
                      />

                      {/* Remove Line */}
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(idx)}
                        disabled={entryForm.lines.length <= 2}
                        className="p-1.5 text-zinc-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Real-time Balancing Meter */}
              <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-between text-xs">
                <div className="flex items-center gap-4 font-mono font-bold">
                  <div>
                    <span className="text-[10px] text-zinc-400 block font-sans">{t("accounting.total_debit")}</span>
                    <span className="text-zinc-800">{totalDebit.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 block font-sans">{t("accounting.total_credit")}</span>
                    <span className="text-zinc-800">{totalCredit.toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 font-semibold text-xs">
                  {isBalanced ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t("accounting.balanced")}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 px-2 py-1 rounded-md border border-rose-200">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {t("accounting.unbalanced")}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsEntryModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={!isBalanced || submittingEntry}
                  className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-40"
                >
                  {submittingEntry ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Create New Account in COA */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">
                {t("accounting.add_account_title") || "إضافة حساب جديد في شجرة الحسابات"}
              </h3>
              <button
                onClick={() => setIsAccountModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.account_code")}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1101"
                    value={accountForm.account_code}
                    onChange={(e) => setAccountForm({ ...accountForm, account_code: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.account_type")}
                  </label>
                  <select
                    value={accountForm.account_type}
                    onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="asset">Asset (أصول)</option>
                    <option value="liability">Liability (خصوم)</option>
                    <option value="equity">Equity (صافي أصول)</option>
                    <option value="revenue">Revenue (إيرادات وتبرعات)</option>
                    <option value="expense">Expense (مصروفات)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("accounting.account_name")}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. مصرف الراجحي - الحساب العام"
                  value={accountForm.account_name}
                  onChange={(e) => setAccountForm({ ...accountForm, account_name: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.restriction")}
                  </label>
                  <select
                    value={accountForm.restriction_type}
                    onChange={(e) => setAccountForm({ ...accountForm, restriction_type: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="unrestricted">Unrestricted (غير مقيد)</option>
                    <option value="temporarily_restricted">Temporarily Restricted (مقيد مؤقتاً)</option>
                    <option value="permanently_restricted">Permanently Restricted (أوقاف مقيدة)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.level")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    required
                    value={accountForm.level}
                    onChange={(e) => setAccountForm({ ...accountForm, level: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  الحساب الرئيسي (اختياري)
                </label>
                <select
                  value={accountForm.parent_id || ""}
                  onChange={(e) =>
                    setAccountForm({
                      ...accountForm,
                      parent_id: e.target.value ? parseInt(e.target.value) : null,
                    })
                  }
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                >
                  <option value="">(بدون حساب رئيسي - مستوى أول)</option>
                  {flatAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.account_code} - {acc.account_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingAccount}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingAccount ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Account in COA */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("accounting.edit_account_title") || "تعديل بيانات الحساب"}
                </h3>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {editingAccount.account_code}
                </p>
              </div>
              <button
                onClick={() => setEditingAccount(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateAccount} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("accounting.account_name")}
                </label>
                <input
                  type="text"
                  required
                  value={editAccountForm.account_name}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, account_name: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.account_type")}
                  </label>
                  <select
                    value={editAccountForm.account_type}
                    onChange={(e) => setEditAccountForm({ ...editAccountForm, account_type: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="asset">Asset (أصول)</option>
                    <option value="liability">Liability (خصوم)</option>
                    <option value="equity">Equity (صافي أصول)</option>
                    <option value="revenue">Revenue (إيرادات وتبرعات)</option>
                    <option value="expense">Expense (مصروفات)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("accounting.restriction")}
                  </label>
                  <select
                    value={editAccountForm.restriction_type}
                    onChange={(e) => setEditAccountForm({ ...editAccountForm, restriction_type: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="unrestricted">Unrestricted (غير مقيد)</option>
                    <option value="temporarily_restricted">Temporarily Restricted (مقيد مؤقتاً)</option>
                    <option value="permanently_restricted">Permanently Restricted (أوقاف مقيدة)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditAccount}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingEditAccount ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Create New Cost Center */}
      {isCostCenterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">
                {t("accounting.add_cost_center_title") || "إضافة مركز تكلفة / مشروع جديد"}
              </h3>
              <button
                onClick={() => setIsCostCenterModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCostCenter} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    كود المركز
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CC-101"
                    value={costCenterForm.center_code}
                    onChange={(e) => setCostCenterForm({ ...costCenterForm, center_code: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    التصنيف
                  </label>
                  <select
                    value={costCenterForm.category}
                    onChange={(e) => setCostCenterForm({ ...costCenterForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="programs">برامج وأنشطة (Programs)</option>
                    <option value="admin">إداري وعمومي (Admin)</option>
                    <option value="fundraising">تنمية موارد مالية (Fundraising)</option>
                    <option value="awqaf">أوقاف واستثمار (Awqaf)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  اسم مركز التكلفة / المشروع
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. كفالة الأيتام والكسوة"
                  value={costCenterForm.center_name}
                  onChange={(e) => setCostCenterForm({ ...costCenterForm, center_name: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("accounting.project_budget")} ({t("common.sar")})
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={costCenterForm.allocated_budget}
                  onChange={(e) =>
                    setCostCenterForm({
                      ...costCenterForm,
                      allocated_budget: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsCostCenterModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingCostCenter}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingCostCenter ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Cost Center */}
      {editingCostCenter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("accounting.edit_cost_center_title") || "تعديل مركز التكلفة"}
                </h3>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {editingCostCenter.center_code}
                </p>
              </div>
              <button
                onClick={() => setEditingCostCenter(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateCostCenter} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  اسم مركز التكلفة
                </label>
                <input
                  type="text"
                  required
                  value={editCostCenterForm.center_name}
                  onChange={(e) => setEditCostCenterForm({ ...editCostCenterForm, center_name: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  التصنيف
                </label>
                <select
                  value={editCostCenterForm.category}
                  onChange={(e) => setEditCostCenterForm({ ...editCostCenterForm, category: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                >
                  <option value="programs">برامج وأنشطة (Programs)</option>
                  <option value="admin">إداري وعمومي (Admin)</option>
                  <option value="fundraising">تنمية موارد مالية (Fundraising)</option>
                  <option value="awqaf">أوقاف واستثمار (Awqaf)</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("accounting.project_budget")} ({t("common.sar")})
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editCostCenterForm.allocated_budget}
                  onChange={(e) =>
                    setEditCostCenterForm({
                      ...editCostCenterForm,
                      allocated_budget: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setEditingCostCenter(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditCostCenter}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingEditCostCenter ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
