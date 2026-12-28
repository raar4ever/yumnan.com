"use client";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { useMasterData } from "../../hooks/useMasterData";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { CitySelect } from "../ui/CitySelect";
import { Plus, Trash2, BookOpen, RefreshCw } from "lucide-react";

const LIST_DEFINITIONS: Array<{
  type: string;
  label: string;
  hasParentCity?: boolean;
  hasParentBrand?: boolean;
}> = [
  { type: "item_category", label: "تصنيفات الأصناف" },
  { type: "item_unit", label: "وحدات القياس" },
  { type: "pickup_slot", label: "فترات الاستلام" },
  { type: "basket_template", label: "قوالب السلال والإعانات" },
  { type: "external_entity", label: "الجهات الخارجية (المراسلات)" },
  { type: "regulatory_body", label: "الجهات الرقابية (الحوكمة)" },
  { type: "job_title", label: "المسميات الوظيفية" },
  { type: "department", label: "الأقسام الإدارية" },
  { type: "fixed_asset", label: "الأصول الثابتة (العهد)" },
  { type: "custody_status", label: "حالات العهدة" },
  { type: "saudi_bank", label: "البنوك السعودية" },
  { type: "cost_center_type", label: "أنواع مراكز التكلفة" },
  { type: "district", label: "الأحياء (تابعة للمدينة)", hasParentCity: true },
  { type: "health_status", label: "الحالة الصحية للأسرة" },
  { type: "vehicle_brand", label: "ماركات المركبات" },
  { type: "vehicle_model", label: "موديلات المركبات", hasParentBrand: true },
  { type: "trip_purpose", label: "أغراض مهام الأسطول" },
  { type: "donor_tag", label: "وسوم المتبرعين" },
  { type: "volunteer_location", label: "مواقع التطوع" },
  { type: "volunteer_partner", label: "شركاء التطوع" },
];

export function ReferenceListsPanel({ isAr: _isAr = true }: { isAr?: boolean } = {}) {
  const { data, loading, reload } = useMasterData();
  const [activeType, setActiveType] = useState("item_category");
  const [nameAr, setNameAr] = useState("");
  const [parentValue, setParentValue] = useState("");
  const [saving, setSaving] = useState(false);

  const currentDef = LIST_DEFINITIONS.find((d) => d.type === activeType) || LIST_DEFINITIONS[0];
  const items = data.references[activeType] || [];
  const brands = data.references["vehicle_brand"] || [];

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
          <div>
            <h3 className="text-sm font-bold text-ink">القوائم المرجعية</h3>
            <p className="text-xs text-ink-muted">
              تُعرّف القيم مرة واحدة هنا وتُختار في جميع شاشات المنصة دون كتابة حرة
            </p>
          </div>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void reload()}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Selector */}
        <div className="lg:col-span-4 space-y-1 max-h-[460px] overflow-y-auto pe-1">
          {LIST_DEFINITIONS.map((def) => {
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
                className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  active
                    ? "bg-brand text-white"
                    : "bg-surface-muted/60 text-ink hover:bg-surface-muted"
                }`}
              >
                <span className="truncate">{def.label}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${active ? "bg-white/20 text-white" : "bg-surface text-ink-muted"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active List Editor */}
        <div className="lg:col-span-8 space-y-4">
          <form onSubmit={handleAdd} className="p-4 rounded-xl bg-surface-muted border border-line space-y-3">
            <div className="text-xs font-bold text-ink">إضافة قيمة جديدة إلى «{currentDef.label}»</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {currentDef.hasParentCity && (
                <CitySelect
                  value={parentValue}
                  onChange={setParentValue}
                  className="h-10 px-3 rounded-control border border-line bg-surface text-xs"
                />
              )}
              {currentDef.hasParentBrand && (
                <select
                  value={parentValue}
                  onChange={(e) => setParentValue(e.target.value)}
                  className="h-10 px-3 rounded-control border border-line bg-surface text-xs text-ink"
                >
                  <option value="">اختر الماركة...</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.name_ar}>{b.name_ar}</option>
                  ))}
                </select>
              )}
              <input
                type="text"
                required
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="الاسم بالعربية..."
                className={`${currentDef.hasParentCity || currentDef.hasParentBrand ? "sm:col-span-1" : "sm:col-span-2"} h-10 px-3 rounded-control border border-line bg-surface text-xs text-ink`}
              />
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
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
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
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
