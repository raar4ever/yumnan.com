"use client";

import React, { useMemo, useState } from "react";
import { apiRequest } from "../../lib/api";
import { useMasterData } from "../../hooks/useMasterData";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { CitySelect } from "../ui/CitySelect";
import { HelpTip } from "../ui/HelpTip";
import { Plus, Trash2, BookOpen, RefreshCw, Search } from "lucide-react";

interface ListDef {
  type: string;
  label: string;
  domain: string;
  hasParentCity?: boolean;
  hasParentBrand?: boolean;
}

const LIST_DEFINITIONS: ListDef[] = [
  // المستودعات والتوزيع
  { type: "item_category", label: "تصنيفات الأصناف", domain: "المستودعات والتوزيع" },
  { type: "item_unit", label: "وحدات القياس", domain: "المستودعات والتوزيع" },
  { type: "pickup_slot", label: "فترات الاستلام", domain: "المستودعات والتوزيع" },
  { type: "basket_template", label: "قوالب السلال والإعانات", domain: "المستودعات والتوزيع" },
  // المستفيدون والأسر
  { type: "district", label: "الأحياء (تابعة للمدينة)", domain: "المستفيدون والأسر", hasParentCity: true },
  { type: "health_status", label: "الحالة الصحية للأسرة", domain: "المستفيدون والأسر" },
  // المالية والحوكمة
  { type: "saudi_bank", label: "البنوك السعودية", domain: "المالية والحوكمة" },
  { type: "cost_center_type", label: "أنواع مراكز التكلفة", domain: "المالية والحوكمة" },
  { type: "regulatory_body", label: "الجهات الرقابية", domain: "المالية والحوكمة" },
  { type: "external_entity", label: "الجهات الخارجية (المراسلات)", domain: "المالية والحوكمة" },
  // الموارد البشرية والأسطول
  { type: "job_title", label: "المسميات الوظيفية", domain: "الموارد البشرية والأسطول" },
  { type: "department", label: "الأقسام الإدارية", domain: "الموارد البشرية والأسطول" },
  { type: "fixed_asset", label: "الأصول الثابتة (العهد)", domain: "الموارد البشرية والأسطول" },
  { type: "custody_status", label: "حالات العهدة", domain: "الموارد البشرية والأسطول" },
  { type: "vehicle_brand", label: "ماركات المركبات", domain: "الموارد البشرية والأسطول" },
  { type: "vehicle_model", label: "موديلات المركبات", domain: "الموارد البشرية والأسطول", hasParentBrand: true },
  { type: "trip_purpose", label: "أغراض مهام الأسطول", domain: "الموارد البشرية والأسطول" },
  // التبرعات والتطوع
  { type: "donor_tag", label: "وسوم المتبرعين", domain: "التبرعات والتطوع" },
  { type: "volunteer_location", label: "مواقع التطوع", domain: "التبرعات والتطوع" },
  { type: "volunteer_partner", label: "شركاء التطوع", domain: "التبرعات والتطوع" },
];

export function ReferenceListsPanel({ isAr: _isAr = true }: { isAr?: boolean } = {}) {
  const { data, loading, reload } = useMasterData();
  const [activeType, setActiveType] = useState("item_category");
  const [listSearch, setListSearch] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [parentValue, setParentValue] = useState("");
  const [saving, setSaving] = useState(false);

  const currentDef = LIST_DEFINITIONS.find((d) => d.type === activeType) || LIST_DEFINITIONS[0];
  const items = data.references[activeType] || [];
  const brands = data.references["vehicle_brand"] || [];

  const groupedLists = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    const filtered = q
      ? LIST_DEFINITIONS.filter((d) => d.label.toLowerCase().includes(q) || d.domain.toLowerCase().includes(q))
      : LIST_DEFINITIONS;
    const map = new Map<string, ListDef[]>();
    for (const def of filtered) {
      const arr = map.get(def.domain) || [];
      arr.push(def);
      map.set(def.domain, arr);
    }
    return Array.from(map.entries());
  }, [listSearch]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) return;
    setSaving(true);
    try {
      await apiRequest("/tenant/master-data/references", {
        method: "POST",
        body: JSON.stringify({
          list_type: activeType,
          name_ar: nameAr.trim(),
          parent_value: parentValue.trim() || null,
        }),
      });
      setNameAr("");
      setParentValue("");
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/tenant/master-data/references/${id}`, { method: "DELETE" });
    await reload();
  };

  return (
    <SurfaceCard className="space-y-5">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-line">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-soft text-brand flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-bold text-ink">القوائم المرجعية</h3>
            <HelpTip text="تُعرّف القيم مرة واحدة هنا وتُختار في جميع شاشات المنصة دون كتابة حرة." />
          </div>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void reload()}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Grouped & Searchable Category Selector (Phase 4) */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="ابحث في القوائم المرجعية..."
              aria-label="بحث في القوائم المرجعية"
              className="w-full h-10 ps-9 pe-3 rounded-control border border-line bg-surface-muted text-xs text-ink focus:outline-none focus:border-brand"
            />
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pe-1">
            {groupedLists.map(([domain, defs]) => (
              <div key={domain} className="space-y-1">
                <p className="px-2 text-[11px] font-bold text-ink-muted">{domain}</p>
                {defs.map((def) => {
                  const count = (data.references[def.type] || []).length;
                  const active = activeType === def.type;
                  return (
                    <button
                      key={def.type}
                      type="button"
                      onClick={() => {
                        setActiveType(def.type);
                        setParentValue("");
                      }}
                      className={`w-full px-3 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                        active
                          ? "bg-brand text-white"
                          : "bg-surface-muted/60 text-ink hover:bg-surface-muted"
                      }`}
                    >
                      <span className="truncate">{def.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-surface text-ink-muted"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Active List Editor */}
        <div className="lg:col-span-8 space-y-4">
          <form onSubmit={handleAdd} className="p-4 rounded-xl bg-surface-muted border border-line space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">إضافة قيمة جديدة إلى «{currentDef.label}»</span>
              <span className="text-[11px] text-ink-muted">الحقول الموسومة بـ * إلزامية</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              {currentDef.hasParentCity && (
                <div>
                  <label className="block text-xs font-semibold text-ink-soft mb-1">المدينة *</label>
                  <CitySelect
                    value={parentValue}
                    onChange={setParentValue}
                    className="w-full h-10 px-3 rounded-control border border-line bg-surface text-xs"
                  />
                </div>
              )}
              {currentDef.hasParentBrand && (
                <div>
                  <label className="block text-xs font-semibold text-ink-soft mb-1">الماركة *</label>
                  <select
                    value={parentValue}
                    onChange={(e) => setParentValue(e.target.value)}
                    className="w-full h-10 px-3 rounded-control border border-line bg-surface text-xs text-ink"
                  >
                    <option value="">اختر الماركة...</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.name_ar}>{b.name_ar}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className={currentDef.hasParentCity || currentDef.hasParentBrand ? "sm:col-span-1" : "sm:col-span-2"}>
                <label className="block text-xs font-semibold text-ink-soft mb-1">
                  اسم القيمة <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="w-full h-10 px-3 rounded-control border border-line bg-surface text-xs text-ink focus:outline-none focus:border-brand"
                />
              </div>
              <Button type="submit" variant="primary" size="sm" className="h-10" disabled={saving || !nameAr.trim()}>
                <Plus className="w-3.5 h-3.5" />
                <span>{saving ? "جارٍ الحفظ..." : "إضافة"}</span>
              </Button>
            </div>
          </form>

          <div className="border border-line rounded-xl divide-y divide-line max-h-[340px] overflow-y-auto">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-muted">لا توجد قيم مضافة في هذه القائمة بعد.</div>
            ) : (
              items.map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-ink truncate">{item.name_ar}</span>
                    {item.parent_value && <Badge tone="info">{item.parent_value}</Badge>}
                    {item.tenant_id === null && <Badge tone="neutral">افتراضي</Badge>}
                  </div>
                  {item.tenant_id !== null && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label={`حذف ${item.name_ar}`}
                      title="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}
