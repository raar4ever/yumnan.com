"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { 
  Settings as SettingsIcon, 
  Building2, 
  ShieldCheck, 
  Users, 
  RefreshCw, 
  Plus, 
  FileText, 
  Globe, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Save, 
  X,
  Mail,
  Phone,
  UserCheck
} from "lucide-react";

interface TenantData {
  id: number;
  ngo_name: string;
  license_number: string;
  domain_subdomain: string | null;
  national_address: string | null;
  tax_number: string | null;
  subscription_status: string;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  is_activated: boolean;
  notes: string | null;
}

interface UserItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  user_type: string;
  is_active: boolean;
  created_at: string;
}

interface DisclosureItem {
  id: number;
  title: string;
  document_type: string;
  year: number | null;
  file_url: string | null;
  published_date: string;
  is_public: boolean;
  description: string | null;
}

interface SettingsResponse {
  tenant: TenantData;
  users: UserItem[];
  disclosures: DisclosureItem[];
  subscription_summary: {
    status: string;
    is_activated: boolean;
    start_date: string | null;
    end_date: string | null;
    days_remaining: number;
  };
}

export function SettingsView() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"profile" | "transparency" | "users">("profile");
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile Form
  const [profileForm, setProfileForm] = useState({
    ngo_name: "",
    national_address: "",
    tax_number: "",
    domain_subdomain: "",
    notes: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedSuccess, setProfileSavedSuccess] = useState(false);

  // New Document Modal
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [submittingDoc, setSubmittingDoc] = useState(false);
  const [docForm, setDocForm] = useState({
    title: "",
    document_type: "annual_report",
    year: new Date().getFullYear(),
    file_url: "/reports/document.pdf",
    published_date: new Date().toISOString().split("T")[0],
    is_public: true,
    description: "",
  });

  // New User Modal
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [submittingUser, setSubmittingUser] = useState(false);
  const [userForm, setUserForm] = useState({
    name: "",
    email: "",
    phone: "+9665",
    national_id: "",
    user_type: "employee",
    password: "Password123!",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/settings");
      if (res && res.data) {
        setData(res.data);
        setProfileForm({
          ngo_name: res.data.tenant.ngo_name || "",
          national_address: res.data.tenant.national_address || "",
          tax_number: res.data.tenant.tax_number || "",
          domain_subdomain: res.data.tenant.domain_subdomain || "",
          notes: res.data.tenant.notes || "",
        });
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      await apiRequest("/tenant/settings/profile", {
        method: "POST",
        body: JSON.stringify(profileForm),
      });
      setProfileSavedSuccess(true);
      setTimeout(() => setProfileSavedSuccess(false), 3000);
      await fetchData();
    } catch (err) {
      console.error("Failed to update profile:", err);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingDoc(true);
      await apiRequest("/tenant/settings/disclosures", {
        method: "POST",
        body: JSON.stringify(docForm),
      });
      setIsDocModalOpen(false);
      setDocForm({
        title: "",
        document_type: "annual_report",
        year: new Date().getFullYear(),
        file_url: "/reports/document.pdf",
        published_date: new Date().toISOString().split("T")[0],
        is_public: true,
        description: "",
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to publish document:", err);
    } finally {
      setSubmittingDoc(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingUser(true);
      await apiRequest("/tenant/settings/users", {
        method: "POST",
        body: JSON.stringify(userForm),
      });
      setIsUserModalOpen(false);
      setUserForm({
        name: "",
        email: "",
        phone: "+9665",
        national_id: "",
        user_type: "employee",
        password: "Password123!",
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to create user:", err);
    } finally {
      setSubmittingUser(false);
    }
  };

  const getDocTypeBadge = (type: string) => {
    switch (type) {
      case "annual_report":
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{t("settings.type_annual_report")}</span>;
      case "financial_audit":
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">{t("settings.type_financial_audit")}</span>;
      case "bylaws":
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">{t("settings.type_bylaws")}</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-500/10 text-slate-400 border border-slate-500/20">{type}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800 backdrop-blur-xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <SettingsIcon className="w-7 h-7 text-emerald-400" />
            {t("settings.title")}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t("settings.subtitle")}</p>
        </div>

        <button
          onClick={fetchData}
          className="p-2 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-xl border border-slate-700 transition self-end md:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab("profile")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition ${
            activeTab === "profile"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <Building2 className="w-4 h-4" />
          {t("settings.tab_profile")}
        </button>

        <button
          onClick={() => setActiveTab("transparency")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition ${
            activeTab === "transparency"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          {t("settings.tab_transparency")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.disclosures.length ?? 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("users")}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition ${
            activeTab === "users"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <Users className="w-4 h-4" />
          {t("settings.tab_users")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.users.length ?? 0}
          </span>
        </button>
      </div>

      {/* Tab 1: Profile */}
      {activeTab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-slate-900/40 p-6 rounded-2xl border border-slate-800 shadow-xl space-y-5">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-emerald-400" />
              {t("settings.tab_profile")}
            </h2>

            {profileSavedSuccess && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                {t("common.success")}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.ngo_name")}</label>
                  <input
                    type="text"
                    required
                    value={profileForm.ngo_name}
                    onChange={(e) => setProfileForm({ ...profileForm, ngo_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.license_number")}</label>
                  <input
                    type="text"
                    disabled
                    value={data?.tenant.license_number || ""}
                    className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-400 font-mono cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.tax_number")}</label>
                  <input
                    type="text"
                    value={profileForm.tax_number}
                    onChange={(e) => setProfileForm({ ...profileForm, tax_number: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.subdomain")}</label>
                  <input
                    type="text"
                    value={profileForm.domain_subdomain}
                    onChange={(e) => setProfileForm({ ...profileForm, domain_subdomain: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                    placeholder="example.yumnan.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.national_address")}</label>
                <textarea
                  rows={2}
                  value={profileForm.national_address}
                  onChange={(e) => setProfileForm({ ...profileForm, national_address: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {savingProfile ? t("common.loading") : t("settings.save_profile")}
                </button>
              </div>
            </form>
          </div>

          {/* Subscription Validity Box */}
          <div className="bg-slate-900/40 p-6 rounded-2xl border border-slate-800 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              {t("settings.subscription_title")}
            </h3>

            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
              <div className="text-xs text-emerald-300 font-medium">{t("settings.activated_period")}</div>
              <div className="text-lg font-bold text-white font-mono">
                {data?.subscription_summary.end_date || "—"}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold pt-1">
                <Clock className="w-4 h-4" />
                {data?.subscription_summary.days_remaining} {t("common.days")}
              </div>
            </div>

            <div className="text-xs text-slate-400 leading-relaxed border-t border-slate-800/80 pt-4">
              {data?.tenant.notes || "الترخيص معتمد سارياً تحت إشراف المركز الوطني لتنمية القطاع غير الربحي."}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Transparency & Disclosures */}
      {activeTab === "transparency" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-slate-900/40 p-4 rounded-2xl border border-slate-800">
            <div>
              <h2 className="text-base font-bold text-white">{t("settings.tab_transparency")}</h2>
              <p className="text-xs text-slate-400 mt-0.5">الوثائق والتقارير المنشورة للعامة للامتثال لمعايير الإفصاح والشفافية</p>
            </div>
            <button
              onClick={() => setIsDocModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition"
            >
              <Plus className="w-4 h-4" />
              {t("settings.add_document")}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(data?.disclosures || []).map((doc) => (
              <div key={doc.id} className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition space-y-3">
                <div className="flex items-center justify-between">
                  {getDocTypeBadge(doc.document_type)}
                  <span className="text-xs font-mono text-slate-400">{doc.year || "—"}</span>
                </div>

                <h3 className="font-bold text-white text-sm line-clamp-1">{doc.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{doc.description || "وثيقة معتمدة ومفصح عنها وفق متطلبات المركز الوطني."}</p>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
                  <span className="text-slate-500 font-mono">{doc.published_date}</span>
                  <span className="text-emerald-400 font-medium flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" />
                    {t("settings.is_public")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Users */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-slate-900/40 p-4 rounded-2xl border border-slate-800">
            <div>
              <h2 className="text-base font-bold text-white">{t("settings.tab_users")}</h2>
              <p className="text-xs text-slate-400 mt-0.5">الحسابات المصرح لها بالدخول وفق مصفوفة الأدوار والصلاحيات</p>
            </div>
            <button
              onClick={() => setIsUserModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition"
            >
              <Plus className="w-4 h-4" />
              {t("settings.add_user")}
            </button>
          </div>

          <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium">
                    <th className="py-3.5 px-4 text-start">{t("settings.user_name")}</th>
                    <th className="py-3.5 px-4 text-start">{t("settings.user_email")}</th>
                    <th className="py-3.5 px-4 text-start">{t("settings.user_phone")}</th>
                    <th className="py-3.5 px-4 text-start">{t("settings.user_role")}</th>
                    <th className="py-3.5 px-4 text-start">{t("common.status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(data?.users || []).map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3.5 px-4 font-semibold text-white flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-emerald-400" />
                        {u.name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 font-mono text-xs">{u.email}</td>
                      <td className="py-3.5 px-4 text-slate-300 font-mono text-xs">{u.phone}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700">
                          {t(`settings.role_${u.user_type}`) || u.user_type}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {t("hr.status_active")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Add Document */}
      {isDocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400" />
                {t("settings.add_document")}
              </h3>
              <button
                onClick={() => setIsDocModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDocument} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.doc_title")}</label>
                <input
                  type="text"
                  required
                  value={docForm.title}
                  onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.doc_type")}</label>
                  <select
                    value={docForm.document_type}
                    onChange={(e) => setDocForm({ ...docForm, document_type: e.target.value as any })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="annual_report">{t("settings.type_annual_report")}</option>
                    <option value="financial_audit">{t("settings.type_financial_audit")}</option>
                    <option value="bylaws">{t("settings.type_bylaws")}</option>
                    <option value="board_formation">{t("settings.type_board_formation")}</option>
                    <option value="ncnp_license">{t("settings.type_ncnp_license")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.doc_year")}</label>
                  <input
                    type="number"
                    value={docForm.year}
                    onChange={(e) => setDocForm({ ...docForm, year: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.doc_url")}</label>
                <input
                  type="text"
                  value={docForm.file_url}
                  onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsDocModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingDoc}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition disabled:opacity-50"
                >
                  {submittingDoc ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Add User */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                {t("settings.add_user")}
              </h3>
              <button
                onClick={() => setIsUserModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.user_name")}</label>
                <input
                  type="text"
                  required
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.user_email")}</label>
                <input
                  type="email"
                  required
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.user_phone")}</label>
                  <input
                    type="text"
                    required
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.user_role")}</label>
                  <select
                    value={userForm.user_type}
                    onChange={(e) => setUserForm({ ...userForm, user_type: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="admin">{t("settings.role_admin")}</option>
                    <option value="employee">{t("settings.role_employee")}</option>
                    <option value="researcher">{t("settings.role_researcher")}</option>
                    <option value="board_member">{t("settings.role_board_member")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("settings.password")}</label>
                <input
                  type="password"
                  required
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingUser}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition disabled:opacity-50"
                >
                  {submittingUser ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
