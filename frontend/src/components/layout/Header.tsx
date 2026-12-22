"use client";

import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import {
  Globe,
  LogOut,
  Menu,
  ShieldCheck,
  Clock,
  AlertTriangle,
  Building2,
  PanelLeft,
  Search,
  Bell,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Car,
  Users,
  Calendar,
  Package,
  CheckCircle,
  Shield,
  Briefcase,
  Wallet,
  X,
} from "lucide-react";

interface HeaderProps {
  onToggleSidebar?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebarCollapse?: () => void;
  onSelectTab?: (tab: string) => void;
  activeRole?: string;
  onSelectRole?: (role: string) => void;
}

interface NotificationItem {
  id: string;
  category: "fleet" | "beneficiaries" | "hr" | "governance" | "inventory";
  severity: "warning" | "info" | "success" | "danger";
  title: string;
  message: string;
  target_tab: string;
  time_ago: string;
}

export function Header({
  onToggleSidebar,
  isSidebarCollapsed = false,
  onToggleSidebarCollapse,
  onSelectTab,
  activeRole = "admin",
  onSelectRole,
}: HeaderProps) {
  const { t, locale, toggleLocale } = useLanguage();
  const { user, tenant, logout } = useAuth();
  const isRtl = locale === "ar";

  const isSuperAdmin = user?.user_type === "super_admin";

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);

  const notificationsRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isSuperAdmin) return;

    const fetchNotifications = async () => {
      try {
        const res = await apiRequest<{ unread_count: number; notifications: NotificationItem[] }>("/tenant/notifications");
        setNotifications(res.notifications || []);
        setUnreadCount(res.unread_count || 0);
      } catch (err) {
        // Silently handle if not ready
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000); // Poll every minute
    return () => clearInterval(interval);
  }, [isSuperAdmin]);

  // Click outside listener for dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setIsRoleDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const roles = [
    {
      id: "admin",
      labelAr: "المدير التنفيذي (صلاحيات شاملة)",
      labelEn: "Executive Director (Full Admin)",
      badge: "الكل",
      icon: ShieldCheck,
      color: "text-emerald-700 bg-emerald-50",
    },
    {
      id: "accountant",
      labelAr: "المحاسب المالي",
      labelEn: "Financial Accountant",
      badge: "المالية والمخازن",
      icon: Wallet,
      color: "text-blue-700 bg-blue-50",
    },
    {
      id: "social_worker",
      labelAr: "الباحث الاجتماعي (لجنة المساعدات)",
      labelEn: "Social Worker (Aid Board)",
      badge: "المستفيدين والمانحين",
      icon: Users,
      color: "text-purple-700 bg-purple-50",
    },
    {
      id: "fleet_officer",
      labelAr: "مشرف الحركة والأسطول والصيانة",
      labelEn: "Fleet & Maintenance Officer",
      badge: "الأسطول والمهمات",
      icon: Car,
      color: "text-amber-700 bg-amber-50",
    },
    {
      id: "hr_manager",
      labelAr: "مدير الموارد البشرية والرواتب",
      labelEn: "HR & Payroll Manager",
      badge: "الموظفين والتطوع",
      icon: Briefcase,
      color: "text-indigo-700 bg-indigo-50",
    },
    {
      id: "board_member",
      labelAr: "عضو مجلس الإدارة والجمعية",
      labelEn: "Board Member (Governance)",
      badge: "الحوكمة والرقابة",
      icon: Shield,
      color: "text-teal-700 bg-teal-50",
    },
  ];

  const currentRoleObj = roles.find((r) => r.id === activeRole) || roles[0];

  const handleNotificationClick = (targetTab: string) => {
    setIsNotificationsOpen(false);
    if (onSelectTab) {
      onSelectTab(targetTab);
    }
  };

  const getStatusBadge = () => {
    if (!tenant) return null;

    if (tenant.subscription_status === "active" && tenant.is_activated) {
      return (
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600"></span>
          </span>
          <span className="font-semibold">{t("subscription.active")}</span>
          <span className="text-[10px] text-emerald-600 font-mono">
            ({tenant.days_remaining} {t("common.days")})
          </span>
        </div>
      );
    }

    if (tenant.subscription_status === "pending" || !tenant.is_activated) {
      return (
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
          <Clock className="w-3 h-3 text-amber-600" />
          <span>{t("subscription.pending")}</span>
        </div>
      );
    }

    return (
      <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-50 text-rose-800 border border-rose-200">
        <AlertTriangle className="w-3 h-3 text-rose-600" />
        <span>{t("subscription.suspended")}</span>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-14 px-4 md:px-6 bg-white/90 backdrop-blur-md border-b border-zinc-200/80">
      {/* Left: Mobile Toggle, Desktop Collapse Toggle & Breadcrumbs */}
      <div className="flex items-center gap-2 md:gap-3">
        {/* Mobile menu toggle */}
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 transition-colors cursor-pointer"
          aria-label="Toggle menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Desktop Sidebar Collapse / Expand Toggle */}
        {onToggleSidebarCollapse && (
          <button
            onClick={onToggleSidebarCollapse}
            className="hidden lg:flex items-center justify-center p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
            title={isSidebarCollapsed ? t("common.expand_sidebar") : t("common.collapse_sidebar")}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-zinc-800 truncate max-w-[140px] sm:max-w-xs">
            {isSuperAdmin ? t("brand.saas_portal") : (tenant?.ngo_name || t("brand.name"))}
          </span>
          <ChevronRight className={`w-3.5 h-3.5 text-zinc-300 shrink-0 ${locale === "ar" ? "rotate-180" : ""}`} />
          <span className="text-zinc-500 font-medium truncate">
            {isSuperAdmin ? t("subscription.license_management") : t("nav.dashboard")}
          </span>
        </div>
      </div>

      {/* Right Actions: RBAC Simulator, Status, Notifications, Language, Profile */}
      <div className="flex items-center gap-2 md:gap-3">
        {/* Role Selector / RBAC Preview (strictly for organization admins) */}
        {user?.user_type === "admin" && onSelectRole && (
          <div className="relative" ref={roleRef}>
            <button
              onClick={() => setIsRoleDropdownOpen(!isRoleDropdownOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50/80 hover:bg-zinc-100 text-xs font-medium text-zinc-700 transition-colors"
              title="محاكي أدوار وصلاحيات الموظفين (RBAC)"
            >
              <currentRoleObj.icon className="w-3.5 h-3.5 text-zinc-600" />
              <span className="hidden md:inline text-[11px] font-bold text-zinc-800">
                {isRtl ? currentRoleObj.labelAr.split("(")[0] : currentRoleObj.labelEn.split("(")[0]}
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-200/80 text-zinc-700 font-medium">
                {currentRoleObj.badge}
              </span>
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>

            {isRoleDropdownOpen && (
              <div
                className={`absolute ${
                  isRtl ? "left-0" : "right-0"
                } mt-2 w-72 bg-white rounded-2xl border border-zinc-200 shadow-xl p-2 z-50 animate-fade-in`}
              >
                <div className="px-3 py-2 border-b border-zinc-100 text-xs font-bold text-zinc-800 flex items-center justify-between">
                  <span>محاكاة أدوار وصلاحيات النظام (RBAC)</span>
                  <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                    تغيير فوري
                  </span>
                </div>
                <div className="py-1 space-y-1">
                  {roles.map((r) => {
                    const isSelected = r.id === activeRole;
                    return (
                      <button
                        key={r.id}
                        onClick={() => {
                          onSelectRole(r.id);
                          setIsRoleDropdownOpen(false);
                        }}
                        className={`w-full text-right p-2 rounded-xl text-xs flex items-center justify-between transition-colors ${
                          isSelected ? "bg-zinc-100 font-bold text-zinc-900" : "hover:bg-zinc-50 text-zinc-600"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <r.icon className="w-4 h-4 text-zinc-500" />
                          <div>
                            <div className="font-semibold">{isRtl ? r.labelAr : r.labelEn}</div>
                            <div className="text-[10px] text-zinc-400 font-normal">النطاق: {r.badge}</div>
                          </div>
                        </div>
                        {isSelected && <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Subscription Status Pill */}
        {!isSuperAdmin && getStatusBadge()}

        {/* Global Notification Center */}
        {!isSuperAdmin && (
          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              className="relative p-2 rounded-lg text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
              title="مركز التنبيهات الموحد"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 end-1 px-1 min-w-[16px] h-4 text-[10px] font-bold rounded-full bg-rose-500 text-white flex items-center justify-center ring-2 ring-white animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>

            {isNotificationsOpen && (
              <div
                className={`absolute ${
                  isRtl ? "left-0" : "right-0"
                } mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-zinc-200 shadow-2xl p-0 z-50 overflow-hidden animate-fade-in`}
              >
                <div className="flex items-center justify-between p-3.5 bg-zinc-50 border-b border-zinc-100">
                  <div className="flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-zinc-700" />
                    <span className="font-bold text-xs text-zinc-900">مركز التنبيهات الذكي</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-100 text-rose-700 font-bold">
                      {unreadCount}
                    </span>
                  </div>
                  <button
                    onClick={() => setUnreadCount(0)}
                    className="text-[10px] text-zinc-500 hover:text-zinc-800 font-medium"
                  >
                    تحديد الكل كمقروء
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
                  {notifications.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-400">
                      <CheckCircle className="w-8 h-8 mx-auto text-emerald-500 mb-2 opacity-80" />
                      <div>لا توجد تنبيهات معلقة حالياً</div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">جميع عمليات الجمعية والوثائق منتظمة</p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => handleNotificationClick(n.target_tab)}
                        className="p-3.5 hover:bg-zinc-50 transition-colors cursor-pointer flex items-start gap-3 text-right"
                      >
                        <div className="mt-0.5 shrink-0">
                          {n.category === "fleet" && (
                            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                              <Car className="w-3.5 h-3.5" />
                            </div>
                          )}
                          {n.category === "beneficiaries" && (
                            <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                              <Users className="w-3.5 h-3.5" />
                            </div>
                          )}
                          {n.category === "hr" && (
                            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                              <Briefcase className="w-3.5 h-3.5" />
                            </div>
                          )}
                          {n.category === "governance" && (
                            <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                              <Calendar className="w-3.5 h-3.5" />
                            </div>
                          )}
                          {n.category === "inventory" && (
                            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                              <Package className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-zinc-900">{n.title}</span>
                            <span className="text-[10px] text-zinc-400 shrink-0">{n.time_ago}</span>
                          </div>
                          <p className="text-[11px] text-zinc-600 mt-0.5 leading-snug">{n.message}</p>
                          <span className="inline-block mt-1 text-[10px] font-semibold text-emerald-600 hover:underline">
                            عرض التفاصيل والمعالجة ←
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Language Switcher */}
        <button
          onClick={toggleLocale}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-colors shadow-2xs cursor-pointer"
          title="Switch Language / تغيير اللغة"
        >
          <Globe className="w-3.5 h-3.5 text-zinc-400" />
          <span className="text-[11px] font-semibold">{locale === "ar" ? "English" : "العربية"}</span>
        </button>

        {/* User Profile */}
        <div className="flex items-center gap-2 ps-2 border-s border-zinc-200">
          <div className="hidden sm:block text-end">
            <p className="text-xs font-semibold text-zinc-800 leading-tight">{user?.name || "Admin"}</p>
            <p className="text-[10px] text-zinc-400 font-mono leading-tight">{user?.email}</p>
          </div>

          <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center font-bold text-xs shadow-xs">
            {user?.name ? user.name.charAt(0) : "U"}
          </div>

          <button
            onClick={() => logout()}
            className="p-1 text-zinc-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
            title={t("nav.logout")}
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
