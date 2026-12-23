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
  PanelLeft,
  Search,
  Bell,
  ChevronRight,
  ChevronDown,
  Car,
  Users,
  Calendar,
  Package,
  CheckCircle,
  Shield,
  Briefcase,
  Wallet,
} from "lucide-react";

interface HeaderProps {
  currentTab?: string;
  onToggleSidebar?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebarCollapse?: () => void;
  onSelectTab?: (tab: string) => void;
  onOpenCommandPalette?: () => void;
  activeRole?: string;
  onSelectRole?: (role: string) => void;
}

interface NotificationItem {
  id: string;
  category: "fleet" | "beneficiaries" | "hr" | "governance" | "inventory" | "correspondence" | "volunteers";
  severity: "warning" | "info" | "success" | "danger";
  title: string;
  message: string;
  target_tab: string;
  time_ago: string;
  is_read?: boolean;
}

const TAB_LABEL_MAP: Record<string, string> = {
  dashboard: "nav.dashboard",
  accounting: "nav.accounting",
  beneficiaries: "nav.beneficiaries",
  governance: "nav.governance",
  donors: "nav.donors",
  volunteers: "nav.volunteers",
  hr: "nav.hr",
  inventory: "nav.inventory",
  correspondence: "nav.correspondence",
  fleet: "nav.fleet",
  "audit-trail": "nav.audit_trail",
  settings: "nav.settings",
  "public-portal": "public_portal.nav_portal",
  "admin-overview": "nav.admin_overview",
  "admin-analytics": "nav.platform_analytics",
  "admin-leads": "nav.admin_leads",
  "admin-organizations": "nav.organizations",
  "admin-billing": "nav.admin_billing",
  "admin-broadcasts": "nav.admin_broadcasts",
  "admin-support": "nav.admin_support",
  "admin-platform-settings": "nav.platform_settings",
};

export function Header({
  currentTab = "dashboard",
  onToggleSidebar,
  isSidebarCollapsed = false,
  onToggleSidebarCollapse,
  onSelectTab,
  onOpenCommandPalette,
  activeRole = "admin",
  onSelectRole,
}: HeaderProps) {
  const { t, locale, toggleLocale } = useLanguage();
  const { user, tenant, logout } = useAuth();
  const isSuperAdmin = user?.user_type === "super_admin";
  const isTenantContext = !isSuperAdmin || Boolean(tenant) || !currentTab.startsWith("admin-");

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);

  const notificationsRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isTenantContext) return;
    const fetchNotifications = async () => {
      try {
        const res = await apiRequest<{ unread_count: number; notifications: NotificationItem[] }>("/tenant/notifications");
        setNotifications(res.notifications || []);
        setUnreadCount(res.unread_count || 0);
      } catch {
        // Silently ignore background polling errors
      }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    window.addEventListener("yumnan:notifications-updated", fetchNotifications);
    return () => {
      clearInterval(interval);
      window.removeEventListener("yumnan:notifications-updated", fetchNotifications);
    };
  }, [isTenantContext, currentTab]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const roles = [
    { id: "admin", labelAr: "المدير التنفيذي", labelEn: "Executive Director", icon: ShieldCheck },
    { id: "distributor", labelAr: "مسؤول التوزيع والتسليمات", labelEn: "Distribution Officer", icon: Package },
    { id: "accountant", labelAr: "المحاسب المالي", labelEn: "Accountant", icon: Wallet },
    { id: "auditor", labelAr: "المدقق الداخلي / المالي", labelEn: "Internal / Financial Auditor", icon: Shield },
    { id: "researcher", labelAr: "الباحث الاجتماعي", labelEn: "Social Researcher", icon: Users },
    { id: "hr_manager", labelAr: "مدير الموارد البشرية", labelEn: "HR Manager", icon: Briefcase },
    { id: "fleet_officer", labelAr: "مسؤول الحركة والأسطول", labelEn: "Fleet Officer", icon: Car },
    { id: "board_member", labelAr: "عضو مجلس الإدارة", labelEn: "Board Member", icon: Shield },
  ];

  const handleRoleSwitch = (roleId: string) => {
    if (typeof window !== "undefined") {
      if (roleId === "admin") {
        localStorage.removeItem("yumnan_preview_role");
      } else {
        localStorage.setItem("yumnan_preview_role", roleId);
      }
      window.dispatchEvent(new Event("yumnan:role-changed"));
    }
    onSelectRole?.(roleId);
    setIsAccountMenuOpen(false);
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    setIsNotificationsOpen(false);
    if (!item.is_read) {
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      apiRequest("/tenant/notifications/mark-read", {
        method: "POST",
        body: JSON.stringify({ notification_key: item.id }),
      }).catch(() => {});
    }
    onSelectTab?.(item.target_tab);
  };

  const handleMarkAllRead = async () => {
    const keys = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (keys.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await apiRequest("/tenant/notifications/mark-read", {
      method: "POST",
      body: JSON.stringify({ notification_keys: keys }),
    }).catch(() => {});
  };

  const getCategoryIcon = (category: NotificationItem["category"]) => {
    switch (category) {
      case "fleet":
        return <Car className="w-3.5 h-3.5 text-amber-600" />;
      case "beneficiaries":
        return <Users className="w-3.5 h-3.5 text-sky-600" />;
      case "hr":
        return <Calendar className="w-3.5 h-3.5 text-indigo-600" />;
      case "inventory":
        return <Package className="w-3.5 h-3.5 text-rose-600" />;
      default:
        return <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />;
    }
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 h-14 px-4 md:px-6 bg-surface border-b border-line">
      {/* Start: Sidebar Toggles & Dynamic Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 transition-colors cursor-pointer"
          aria-label="Toggle menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {onToggleSidebarCollapse && (
          <button
            type="button"
            onClick={onToggleSidebarCollapse}
            className="hidden lg:flex items-center justify-center p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
            title={isSidebarCollapsed ? t("common.expand_sidebar") : t("common.collapse_sidebar")}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="hidden lg:inline font-medium text-ink-muted truncate max-w-xs">
            {isSuperAdmin ? t("brand.saas_portal") : (tenant?.ngo_name || t("brand.name"))}
          </span>
          <ChevronRight className={`hidden lg:inline w-3.5 h-3.5 text-line-strong shrink-0 ${locale === "ar" ? "rotate-180" : ""}`} />
          <span className="text-zinc-600 font-semibold truncate max-w-[150px] sm:max-w-[220px]">
            {t(TAB_LABEL_MAP[currentTab] || (isSuperAdmin ? "nav.admin_overview" : "nav.dashboard"))}
          </span>
        </div>
      </div>

      {/* End: Minimal World-Class Action Bar (Role Preview, ⌘K Search, Notifications, Account Menu) */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Direct 1-click Role Preview Switcher (Spatie RBAC Server-Enforced) */}
        {(user?.user_type === "admin" || (isSuperAdmin && isTenantContext)) && onSelectRole && (
          <div className="hidden md:flex items-center gap-1.5">
            <select
              aria-label={locale === "ar" ? "معاينة دور" : "Preview role"}
              value={activeRole}
              onChange={(e) => handleRoleSwitch(e.target.value)}
              className={`h-8 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer focus:outline-none ${
                activeRole !== "admin"
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-white border-zinc-200/80 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {locale === "ar" ? `دور: ${r.labelAr}` : `Role: ${r.labelEn}`}
                </option>
              ))}
            </select>
          </div>
        )}
        {/* ⌘K Command Palette Trigger */}
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50/80 hover:bg-zinc-100 text-zinc-500 text-xs transition-colors cursor-pointer"
            title={locale === "ar" ? "بحث سريع (⌘K)" : "Quick search (⌘K)"}
          >
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden md:inline text-zinc-500">
              {locale === "ar" ? "انتقال سريع..." : "Quick jump..."}
            </span>
            <kbd dir="ltr" className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-2xs font-mono font-semibold text-zinc-400 bg-white border border-zinc-200 rounded-md">
              ⌘K
            </kbd>
          </button>
        )}

        {/* Notifications Bell (Tenant Context including Operational Preview) */}
        {isTenantContext && (
          <div className="relative" ref={notificationsRef}>
            <button
              type="button"
              onClick={() => setIsNotificationsOpen((prev) => !prev)}
              className="relative p-2 rounded-xl border border-zinc-200/80 bg-white hover:bg-zinc-50 text-zinc-600 transition-colors cursor-pointer"
              aria-label={locale === "ar" ? "مركز الإشعارات" : "Notifications"}
              title={locale === "ar" ? "مركز الإشعارات" : "Notifications"}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-2xs font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {isNotificationsOpen && (
              <div className="absolute end-0 mt-2 w-[calc(100vw-2rem)] sm:w-88 bg-surface rounded-card border border-line shadow-[var(--shadow-pop)] overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-900">
                      {locale === "ar" ? "مركز الإشعارات والتنبيهات" : "Notification Center"}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-zinc-100 text-2xs font-bold text-zinc-600 font-mono">
                      {unreadCount}
                    </span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-2xs font-bold text-brand hover:underline cursor-pointer"
                    >
                      {locale === "ar" ? "تحديد الكل كمقروء" : "Mark all read"}
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-zinc-400">
                      {locale === "ar" ? "لا توجد تنبيهات حالية" : "All caught up"}
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleNotificationClick(n)}
                        className={`w-full p-3.5 text-start hover:bg-zinc-50 transition-colors flex items-start gap-2.5 cursor-pointer ${
                          n.is_read ? "opacity-65" : "bg-brand/[0.03]"
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">{getCategoryIcon(n.category)}</div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-zinc-900 truncate">{n.title}</p>
                            {!n.is_read && <span className="w-2 h-2 rounded-full bg-brand shrink-0" />}
                          </div>
                          <p className="text-2xs text-zinc-500 mt-0.5 line-clamp-2">{n.message}</p>
                          <span className="text-[10px] text-zinc-400 mt-1 block">{n.time_ago}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Unified Account Avatar Menu (Profile + Subscription + Language + Role + Logout) */}
        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setIsAccountMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 ps-1.5 pe-2.5 py-1 rounded-xl border border-zinc-200/80 bg-white hover:bg-zinc-50 transition-colors cursor-pointer"
            aria-label="Account menu"
          >
            <div className="w-7 h-7 rounded-lg bg-brand text-white flex items-center justify-center text-xs font-bold shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || "Y"}
            </div>
            <div className="hidden md:flex flex-col text-start min-w-0">
              <span dir="auto" className="text-xs font-semibold text-ink truncate max-w-40 leading-tight text-start">
                {user?.name}
              </span>
              <span dir="ltr" className="text-2xs text-ink-muted truncate max-w-40 leading-tight text-start">
                {user?.email}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 hidden sm:block" />
          </button>

          {isAccountMenuOpen && (
            <div className="absolute end-0 mt-2 w-64 bg-surface rounded-card border border-line shadow-[var(--shadow-pop)] py-2 z-50">
              {/* User Info */}
              <div className="px-3.5 py-2 border-b border-zinc-100">
                <p className="text-xs font-bold text-zinc-900 truncate">{user?.name}</p>
                <p className="text-2xs text-zinc-500 truncate">{user?.email}</p>
                {tenant && !isSuperAdmin && (
                  <div className="mt-2 flex items-center gap-1.5 text-2xs font-medium">
                    {tenant.subscription_status === "active" && tenant.is_activated ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {t("subscription.active")} ({tenant.days_remaining} {t("common.days")})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3 h-3" />
                        {t("subscription.pending")}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Language Switcher */}
              <div className="px-2 py-1.5 border-b border-zinc-100">
                <button
                  type="button"
                  onClick={() => {
                    toggleLocale();
                    setIsAccountMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 hover:bg-zinc-50 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{locale === "ar" ? "اللغة" : "Language"}</span>
                  </span>
                  <span className="text-2xs font-semibold text-brand">
                    {locale === "ar" ? "English" : "العربية"}
                  </span>
                </button>
              </div>

              {/* Super Admin Operational Role Preview Switcher (hidden from charity admins) */}
              {isSuperAdmin && isTenantContext && onSelectRole && (
                <div className="px-2 py-1.5 border-b border-zinc-100">
                  <p className="px-2.5 py-1 text-2xs font-semibold text-zinc-400">
                    {locale === "ar" ? "معاينة دور (مفروضة على الخادم)" : "Preview Role (Server-Enforced)"}
                  </p>
                  <div className="space-y-0.5">
                    {roles.map((r) => {
                      const Icon = r.icon;
                      const selected = activeRole === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => handleRoleSwitch(r.id)}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 cursor-pointer ${
                            selected
                              ? "bg-brand/10 text-brand font-semibold"
                              : "text-zinc-600 hover:bg-zinc-50"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{locale === "ar" ? r.labelAr : r.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Logout */}
              <div className="px-2 pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    logout();
                  }}
                  className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{locale === "ar" ? "تسجيل الخروج" : "Sign Out"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
