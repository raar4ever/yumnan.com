"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import {
  Search,
  LayoutDashboard,
  Receipt,
  Users,
  ShieldCheck,
  Heart,
  HandHeart,
  UserCog,
  Boxes,
  Mail,
  Car,
  ShieldAlert,
  Settings2,
  Globe,
  Building2,
  LogOut,
  CornerDownLeft,
  X,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  keywords?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTab: (tab: string) => void;
  activeRole?: string;
}

const allowedTabsByRole: Record<string, string[]> = {
  admin: [
    "dashboard", "accounting", "beneficiaries", "governance", "donors",
    "volunteers", "hr", "inventory", "correspondence", "fleet", "audit-trail",
    "settings", "public-portal",
  ],
  employee: [
    "dashboard", "accounting", "donors", "volunteers", "hr",
    "inventory", "correspondence", "fleet", "audit-trail", "settings",
  ],
  accountant: ["dashboard", "accounting", "donors", "inventory", "audit-trail", "settings"],
  researcher: ["dashboard", "beneficiaries", "donors", "volunteers", "correspondence", "public-portal"],
  social_worker: ["dashboard", "beneficiaries", "donors", "public-portal"],
  fleet_officer: ["dashboard", "fleet", "inventory"],
  hr_manager: ["dashboard", "hr", "volunteers", "correspondence"],
  board_member: ["dashboard", "governance", "correspondence", "audit-trail"],
};

export function CommandPalette({
  isOpen,
  onClose,
  onSelectTab,
  activeRole = "admin",
}: CommandPaletteProps) {
  const { t, locale, toggleLocale } = useLanguage();
  const { user, tenant, logout } = useAuth();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const isSuperAdmin = user?.user_type === "super_admin";

  const commands = useMemo<CommandItem[]>(() => {
    const navCat = locale === "ar" ? "التنقل السريع" : "Navigation";
    const actionCat = locale === "ar" ? "إجراءات سريعة" : "Quick Actions";

    const allNav: Array<{ id: string; labelKey: string; icon: React.ComponentType<{ className?: string }>; kw: string }> = [
      { id: "dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard, kw: "dashboard home kpi لوحة المؤشرات الرئيسية" },
      { id: "accounting", labelKey: "nav.accounting", icon: Receipt, kw: "accounting finance vouchers journal محاسبة مالية قيود سندات" },
      { id: "beneficiaries", labelKey: "nav.beneficiaries", icon: Users, kw: "beneficiaries aid مستفيدين مساعدات اعانة" },
      { id: "governance", labelKey: "nav.governance", icon: ShieldCheck, kw: "governance ncnp board meetings حوكمة مجلس امتثال" },
      { id: "donors", labelKey: "nav.donors", icon: Heart, kw: "donors awqaf مانحين داعمين اوقاف تبرعات" },
      { id: "volunteers", labelKey: "nav.volunteers", icon: HandHeart, kw: "volunteers تطوع متطوعين" },
      { id: "hr", labelKey: "nav.hr", icon: UserCog, kw: "hr payroll employees leaves موارد بشرية رواتب موظفين اجازات" },
      { id: "inventory", labelKey: "nav.inventory", icon: Boxes, kw: "inventory warehouse stock مستودع مخزون عينية" },
      { id: "correspondence", labelKey: "nav.correspondence", icon: Mail, kw: "correspondence letters مراسلات اتصالات صادر وارد" },
      { id: "fleet", labelKey: "nav.fleet", icon: Car, kw: "fleet vehicles maintenance اسطول مركبات حركة صيانة" },
      { id: "audit-trail", labelKey: "nav.audit_trail", icon: ShieldAlert, kw: "audit logs security رقابة تدقيق سجل" },
      { id: "settings", labelKey: "nav.settings", icon: Settings2, kw: "settings users transparency اعدادات مستخدمين شفافية" },
      { id: "public-portal", labelKey: "public_portal.nav_portal", icon: Globe, kw: "public portal donate بوابة عامة تبرع" },
    ];

    const items: CommandItem[] = [];

    if (isSuperAdmin) {
      items.push({
        id: "admin-organizations",
        label: t("nav.organizations"),
        category: navCat,
        icon: Building2,
        keywords: "organizations tenants subscriptions جمعيات اشتراكات",
        action: () => {
          onSelectTab("admin-organizations");
          onClose();
        },
      });
    } else {
      const allowed = allowedTabsByRole[activeRole] || allowedTabsByRole.admin;
      for (const item of allNav) {
        if (!allowed.includes(item.id)) continue;
        items.push({
          id: item.id,
          label: t(item.labelKey),
          category: navCat,
          icon: item.icon,
          keywords: item.kw,
          action: () => {
            onSelectTab(item.id);
            onClose();
          },
        });
      }
    }

    items.push(
      {
        id: "action-lang",
        label: locale === "ar" ? "التبديل إلى اللغة الإنجليزية (English)" : "Switch to Arabic (العربية)",
        category: actionCat,
        icon: Globe,
        keywords: "language arabic english لغة عربي انجليزي",
        action: () => {
          toggleLocale();
          onClose();
        },
      },
      {
        id: "action-public",
        label: locale === "ar" ? "فتح رابط البوابة العامة في نافذة جديدة" : "Open Public NGO Portal URL",
        category: actionCat,
        icon: Globe,
        keywords: "portal public link بوابة رابط",
        action: () => {
          const slug = tenant?.domain_subdomain || "yumnan-demo";
          window.open(`/ngo/${slug}`, "_blank");
          onClose();
        },
      },
      {
        id: "action-logout",
        label: locale === "ar" ? "تسجيل الخروج" : "Sign Out",
        category: actionCat,
        icon: LogOut,
        keywords: "logout signout exit خروج",
        action: () => {
          onClose();
          logout();
        },
      }
    );

    return items;
  }, [isSuperAdmin, activeRole, locale, t, tenant, onSelectTab, onClose, toggleLocale, logout]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        (c.keywords && c.keywords.toLowerCase().includes(q))
    );
  }, [commands, query]);

  const handleClose = () => {
    setQuery("");
    setSelectedIndex(0);
    onClose();
  };

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const safeSelectedIndex = filtered.length ? Math.min(selectedIndex, filtered.length - 1) : 0;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setQuery("");
        setSelectedIndex(0);
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[safeSelectedIndex]) {
        e.preventDefault();
        setQuery("");
        setSelectedIndex(0);
        filtered[safeSelectedIndex].action();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, filtered, safeSelectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] bg-zinc-950/40 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-100">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={locale === "ar" ? "ابحث عن وحدة أو إجراء سريع..." : "Search modules or actions..."}
            className="flex-1 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              {locale === "ar" ? "لا توجد نتائج مطابقة" : "No matching commands"}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.action}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    isActive ? "bg-zinc-100 text-zinc-900" : "text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive ? "bg-brand text-white" : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate font-semibold">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-2xs text-zinc-400">{item.category}</span>
                    {isActive && <CornerDownLeft className="w-3 h-3 text-zinc-400" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between text-2xs text-zinc-400">
          <span>{locale === "ar" ? "استخدم الأسهم للتنقل وEnter للتنفيذ" : "Use arrows to navigate, Enter to select"}</span>
          <kbd className="px-1.5 py-0.5 rounded border border-zinc-200 bg-white font-mono text-zinc-500">ESC</kbd>
        </div>
      </div>
    </div>
  );
}
