"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
import {
  ShieldAlert,
  Search,
  RefreshCw,
  Download,
  Filter,
  Clock,
  User,
  Globe,
  FileCheck2,
  Lock,
  ArrowRight,
  Eye,
  X,
} from "lucide-react";

interface ActivityLogItem {
  id: number;
  user_id: number | null;
  user_name: string;
  module: string;
  action: string;
  description: string;
  details: any;
  ip_address: string | null;
  created_at: string;
}

interface AuditResponse {
  logs: ActivityLogItem[];
  modules: { id: string; label: string }[];
}

export function AuditTrailView() {
  const { t, locale } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [modules, setModules] = useState<{ id: string; label: string }[]>([]);
  const [selectedModule, setSelectedModule] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [inspectingLog, setInspectingLog] = useState<ActivityLogItem | null>(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const url =
        selectedModule === "all"
          ? "/tenant/activity-logs"
          : `/tenant/activity-logs?module=${selectedModule}`;
      const res = await apiRequest<AuditResponse>(url);
      setLogs(res.logs || []);
      if (res.modules && res.modules.length > 0) {
        setModules(res.modules);
      }
    } catch (err) {
      console.error("Failed to fetch audit logs", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [selectedModule]);

  const filteredLogs = logs.filter((log) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      log.description.toLowerCase().includes(q) ||
      log.user_name.toLowerCase().includes(q) ||
      log.module.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q)
    );
  });

  const handleExport = () => {
    const headers = [
      "رقم السجل",
      "الوقت والتاريخ",
      "المستخدم المنفذ",
      "الإدارة / الوحدة",
      "نوع الإجراء",
      "بيان العملية",
      "عنوان IP",
    ];
    const rows = filteredLogs.map((l) => [
      l.id,
      l.created_at.replace("T", " ").slice(0, 19),
      l.user_name,
      getModuleLabel(l.module),
      getActionLabel(l.action),
      l.description,
      l.ip_address || "127.0.0.1",
    ]);
    exportToCsv("سجل_التدقيق_والرقابة_الداخلية_يمنان", headers, rows);
  };

  const getModuleLabel = (mod: string) => {
    switch (mod) {
      case "financial":
        return "الإدارة المالية";
      case "beneficiaries":
        return "المستفيدين والمساعدات";
      case "governance":
        return "الحوكمة والمجالس";
      case "fleet":
        return "الحركة والأسطول";
      case "hr":
        return "الموارد البشرية";
      case "inventory":
        return "المخازن والمستودعات";
      case "auth":
        return "الأمان والوصول";
      default:
        return mod;
    }
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case "approve":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            اعتماد
          </span>
        );
      case "create":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
            إنشاء
          </span>
        );
      case "update":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            تعديل
          </span>
        );
      case "delete":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            حذف
          </span>
        );
      case "export":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
            تصدير
          </span>
        );
      case "login":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-100 text-zinc-700 border border-zinc-200">
            دخول
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-100 text-zinc-600">
            {action}
          </span>
        );
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case "approve":
        return "اعتماد وموافقة";
      case "create":
        return "إنشاء وإصدار";
      case "update":
        return "تحديث وتعديل";
      case "delete":
        return "حذف";
      case "export":
        return "تصدير بيانات";
      case "login":
        return "تسجيل دخول";
      default:
        return action;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-zinc-900">سجل الرقابة والتدقيق الداخلي (Audit Trail)</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                  متوافق مع NCNP
                </span>
              </div>
              <p className="text-sm text-zinc-500 mt-0.5">
                تتبع رقمي مشفر وغير قابل للتعديل لكافة الإجراءات والاعتمادات المالية والإدارية وحركات المستفيدين
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => fetchLogs()}
              className="p-2.5 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 transition-colors"
              title="تحديث"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>

            <button
              onClick={handleExport}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-white font-medium hover:bg-[#1A365D] transition-colors text-sm flex items-center gap-1.5 shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>تصدير السجل إلى Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-3">
          {/* Module Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            <button
              onClick={() => setSelectedModule("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                selectedModule === "all"
                  ? "bg-[#1A365D] text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              كافة العمليات ({logs.length})
            </button>
            {modules.map((m) => {
              if (m.id === "all") return null;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedModule(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    selectedModule === m.id
                      ? "bg-[#1A365D] text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في السجل..."
              className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-zinc-50/50"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200/80 text-zinc-600 font-medium text-xs">
                <th className="py-3 px-4">رقم العملية</th>
                <th className="py-3 px-4">التوقيت والتاريخ</th>
                <th className="py-3 px-4">المستخدم والمنفّذ</th>
                <th className="py-3 px-4">الوحدة / الإدارة</th>
                <th className="py-3 px-4">نوع الإجراء</th>
                <th className="py-3 px-4">بيان العملية وتفاصيل الرقابة</th>
                <th className="py-3 px-4">عنوان IP</th>
                <th className="py-3 px-4 text-center">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-zinc-400">
                    {loading ? "جاري تحميل سجلات الرقابة..." : "لا توجد حركات مسجلة مطابقة للبحث"}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-zinc-500">
                      #{String(log.id).padStart(5, "0")}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-zinc-600">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        <span>{log.created_at.replace("T", " ").slice(0, 19)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-zinc-900 text-xs">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{log.user_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-700">
                      <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-medium">
                        {getModuleLabel(log.module)}
                      </span>
                    </td>
                    <td className="py-3 px-4">{getActionBadge(log.action)}</td>
                    <td className="py-3 px-4 text-zinc-800 text-xs font-medium max-w-md">
                      {log.description}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-zinc-500">
                      <div className="flex items-center gap-1">
                        <Globe className="w-3 h-3 text-zinc-400" />
                        <span>{log.ip_address || "127.0.0.1"}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {log.details ? (
                        <button
                          onClick={() => setInspectingLog(log)}
                          className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="عرض البيانات المصاحبة"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-zinc-300 text-xs">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Modal */}
      {inspectingLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg border border-zinc-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-zinc-900">
                  تفاصيل العملية الرقابية #{inspectingLog.id}
                </h3>
              </div>
              <button
                onClick={() => setInspectingLog(null)}
                className="p-1.5 text-zinc-400 hover:text-zinc-600 rounded-lg hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-zinc-50 p-4 rounded-xl border border-zinc-200 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-zinc-500">الوحدة:</span>
                  <span className="font-bold text-zinc-800">{getModuleLabel(inspectingLog.module)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">المنفذ:</span>
                  <span className="font-bold text-zinc-800">{inspectingLog.user_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">التوقيت:</span>
                  <span className="font-mono text-zinc-800">{inspectingLog.created_at}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">عنوان IP:</span>
                  <span className="font-mono text-zinc-800">{inspectingLog.ip_address}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  البيانات التقنية المصاحبة (Payload):
                </label>
                <pre className="bg-[#1A365D] text-emerald-400 p-4 rounded-xl text-xs font-mono overflow-x-auto max-h-48" dir="ltr">
                  {JSON.stringify(inspectingLog.details, null, 2)}
                </pre>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setInspectingLog(null)}
                  className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-xl text-xs font-semibold"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
