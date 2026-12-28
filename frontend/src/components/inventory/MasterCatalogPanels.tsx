"use client";

import React, { useMemo, useState } from "react";
import { apiRequest } from "../../lib/api";
import type { MasterDataBootstrap } from "../../hooks/useMasterData";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Drawer } from "../ui/Drawer";
import { Field, Input, Select } from "../ui/Field";
import { SearchableSelect, type SelectOption } from "../ui/SearchableSelect";
import { CitySelect } from "../ui/CitySelect";
import { sanitizeSaudiPhone } from "../ui/PhoneInput";
import { useToast } from "../ui/ToastProvider";
import { Building2, Package, Truck, Plus, Pencil, Trash2 } from "lucide-react";

interface Props {
  mode: "warehouses" | "products" | "suppliers";
  master: MasterDataBootstrap;
  getReferenceOptions: (listType: string, parentFilter?: string, valueBy?: "id" | "name_ar" | "code") => SelectOption[];
  quickCreateReference: (
    listType: string,
    nameAr: string,
    parentValue?: string,
    valueBy?: "id" | "name_ar" | "code"
  ) => Promise<SelectOption | null>;
  onReload: () => Promise<void>;
  isAr: boolean;
}

export function MasterCatalogPanels({
  mode,
  master,
  getReferenceOptions,
  quickCreateReference,
  onReload,
  isAr,
}: Props) {
  const { showToast } = useToast();
  const tr = (ar: string, en: string) => (isAr ? ar : en);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  // Warehouse form
  const [whForm, setWhForm] = useState({
    name: "",
    city: "",
    location: "",
    manager_employee_id: "",
    status: "active" as "active" | "inactive",
  });

  // Product form
  const [prodForm, setProdForm] = useState({
    name: "",
    code: "",
    barcode: "",
    category_id: "",
    default_unit_id: "",
    standard_value: "",
    track_expiry: false,
  });

  // Supplier / Workshop form
  const [supForm, setSupForm] = useState({
    name: "",
    type: "supplier" as "supplier" | "workshop" | "both",
    phone: "",
    email: "",
    city: "",
    tax_number: "",
    notes: "",
  });

  const employeeOptions = useMemo<SelectOption[]>(
    () =>
      master.employees.map((e) => ({
        value: String(e.id),
        label: e.full_name,
        sublabel: e.job_title || e.department,
      })),
    [master.employees]
  );

  const categoryOptions = useMemo(
    () => getReferenceOptions("item_category", undefined, "id"),
    [getReferenceOptions]
  );

  const unitOptions = useMemo(
    () => getReferenceOptions("item_unit", undefined, "id"),
    [getReferenceOptions]
  );

  const openCreate = () => {
    setEditId(null);
    setWhForm({ name: "", city: "", location: "", manager_employee_id: "", status: "active" });
    setProdForm({ name: "", code: "", barcode: "", category_id: "", default_unit_id: "", standard_value: "", track_expiry: false });
    setSupForm({ name: "", type: "supplier", phone: "", email: "", city: "", tax_number: "", notes: "" });
    setDrawerOpen(true);
  };

  const saveWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...whForm,
        manager_employee_id: whForm.manager_employee_id ? Number(whForm.manager_employee_id) : null,
      };
      if (editId) {
        await apiRequest(`/tenant/master-data/warehouses/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiRequest("/tenant/master-data/warehouses", { method: "POST", body: JSON.stringify(payload) });
      }
      setDrawerOpen(false);
      await onReload();
      showToast(tr("تم حفظ المستودع بنجاح", "Warehouse saved"), "success");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tr("تعذّر الحفظ", "Save failed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...prodForm,
        category_id: prodForm.category_id ? Number(prodForm.category_id) : null,
        default_unit_id: prodForm.default_unit_id ? Number(prodForm.default_unit_id) : null,
        standard_value: prodForm.standard_value ? Number(prodForm.standard_value) : 0,
      };
      if (editId) {
        await apiRequest(`/tenant/master-data/products/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await apiRequest("/tenant/master-data/products", { method: "POST", body: JSON.stringify(payload) });
      }
      setDrawerOpen(false);
      await onReload();
      showToast(tr("تم حفظ المنتج بنجاح", "Product saved"), "success");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tr("تعذّر الحفظ", "Save failed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const saveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editId) {
        await apiRequest(`/tenant/master-data/suppliers/${editId}`, { method: "PUT", body: JSON.stringify(supForm) });
      } else {
        await apiRequest("/tenant/master-data/suppliers", { method: "POST", body: JSON.stringify(supForm) });
      }
      setDrawerOpen(false);
      await onReload();
      showToast(tr("تم حفظ المورد بنجاح", "Supplier saved"), "success");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tr("تعذّر الحفظ", "Save failed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (endpoint: string, id: number) => {
    try {
      await apiRequest(`/tenant/master-data/${endpoint}/${id}`, { method: "DELETE" });
      await onReload();
      showToast(tr("تم الحذف بنجاح", "Deleted"), "success");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tr("تعذّر الحذف", "Delete failed"), "error");
    }
  };

  if (mode === "warehouses") {
    return (
      <div className="space-y-4">
        <SurfaceCard className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-brand" />
            <h2 className="text-sm font-bold text-ink">{tr("تعريف المستودعات", "Warehouses")}</h2>
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            <span>{tr("إضافة مستودع", "Add Warehouse")}</span>
          </Button>
        </SurfaceCard>

        <SurfaceCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs text-ink-muted font-semibold">
                  <th className="py-3 px-4 text-start">{tr("المستودع", "Warehouse")}</th>
                  <th className="py-3 px-4 text-start">{tr("المدينة / الموقع", "City / Location")}</th>
                  <th className="py-3 px-4 text-start">{tr("المسؤول", "Manager")}</th>
                  <th className="py-3 px-4 text-center">{tr("الحالة", "Status")}</th>
                  <th className="py-3 px-4 text-end">{tr("إجراء", "Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {master.warehouses.map((w) => (
                  <tr key={w.id} className="hover:bg-surface-muted/50">
                    <td className="py-3 px-4 font-semibold text-ink">
                      {w.name}
                      {w.code && <span className="block text-[11px] font-mono text-ink-muted">{w.code}</span>}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-soft">
                      {[w.city, w.location].filter(Boolean).join(" — ") || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-soft">{w.manager?.full_name || "—"}</td>
                    <td className="py-3 px-4 text-center">
                      <Badge tone={w.status === "active" ? "success" : "neutral"}>
                        {w.status === "active" ? tr("نشط", "Active") : tr("غير نشط", "Inactive")}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-end">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditId(w.id);
                            setWhForm({
                              name: w.name,
                              city: w.city || "",
                              location: w.location || "",
                              manager_employee_id: w.manager_employee_id ? String(w.manager_employee_id) : "",
                              status: w.status,
                            });
                            setDrawerOpen(true);
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleDelete("warehouses", w.id)}>
                          <Trash2 className="w-3.5 h-3.5 text-danger" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {master.warehouses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-ink-muted">
                      {tr("لا توجد مستودعات معرّفة بعد.", "No warehouses defined yet.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SurfaceCard>

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={editId ? tr("تعديل مستودع", "Edit Warehouse") : tr("إضافة مستودع", "Add Warehouse")}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>{tr("إلغاء", "Cancel")}</Button>
              <Button type="submit" form="wh-form" disabled={saving}>{saving ? tr("جاري الحفظ...", "Saving...") : tr("حفظ", "Save")}</Button>
            </div>
          }
        >
          <form id="wh-form" onSubmit={saveWarehouse} className="space-y-4">
            <Field label={tr("اسم المستودع", "Warehouse Name")} required>
              <Input required value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} />
            </Field>
            <Field label={tr("المدينة", "City")}>
              <CitySelect value={whForm.city} onChange={(v) => setWhForm({ ...whForm, city: v })} />
            </Field>
            <Field label={tr("العنوان / الموقع التفصيلي", "Location")}>
              <Input value={whForm.location} onChange={(e) => setWhForm({ ...whForm, location: e.target.value })} />
            </Field>
            <Field label={tr("مسؤول المستودع (من الموظفين)", "Warehouse Manager")}>
              <SearchableSelect
                options={employeeOptions}
                value={whForm.manager_employee_id}
                onChange={(v) => setWhForm({ ...whForm, manager_employee_id: v })}
                placeholder={tr("اختر المسؤول...", "Select manager...")}
                isAr={isAr}
              />
            </Field>
            <Field label={tr("الحالة", "Status")}>
              <Select value={whForm.status} onChange={(e) => setWhForm({ ...whForm, status: e.target.value as "active" | "inactive" })}>
                <option value="active">{tr("نشط", "Active")}</option>
                <option value="inactive">{tr("غير نشط", "Inactive")}</option>
              </Select>
            </Field>
          </form>
        </Drawer>
      </div>
    );
  }

  if (mode === "products") {
    return (
      <div className="space-y-4">
        <SurfaceCard className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-brand" />
            <h2 className="text-sm font-bold text-ink">{tr("تعريف المنتجات والأصناف", "Product Catalog")}</h2>
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            <span>{tr("إضافة منتج", "Add Product")}</span>
          </Button>
        </SurfaceCard>

        <SurfaceCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs text-ink-muted font-semibold">
                  <th className="py-3 px-4 text-start">{tr("المنتج", "Product")}</th>
                  <th className="py-3 px-4 text-start">{tr("الكود / الباركود", "Code / Barcode")}</th>
                  <th className="py-3 px-4 text-start">{tr("التصنيف", "Category")}</th>
                  <th className="py-3 px-4 text-start">{tr("الوحدة", "Unit")}</th>
                  <th className="py-3 px-4 text-end">{tr("القيمة المعيارية", "Std. Value")}</th>
                  <th className="py-3 px-4 text-center">{tr("الصلاحية", "Expiry")}</th>
                  <th className="py-3 px-4 text-end">{tr("إجراء", "Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {master.products.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-muted/50">
                    <td className="py-3 px-4 font-semibold text-ink">{p.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-ink-muted">
                      {p.code}
                      {p.barcode && <span className="block text-[10px]">{p.barcode}</span>}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-soft">{p.category?.name_ar || "—"}</td>
                    <td className="py-3 px-4 text-xs text-ink-soft">{p.default_unit?.name_ar || "—"}</td>
                    <td className="py-3 px-4 text-end font-mono text-xs font-semibold text-ink">
                      {Number(p.standard_value || 0).toLocaleString("en-US")} {tr("ر.س", "SAR")}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Badge tone={p.track_expiry ? "warning" : "neutral"}>
                        {p.track_expiry ? tr("تُتبع", "Tracked") : tr("لا", "No")}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-end">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditId(p.id);
                            setProdForm({
                              name: p.name,
                              code: p.code,
                              barcode: p.barcode || "",
                              category_id: p.category_id ? String(p.category_id) : "",
                              default_unit_id: p.default_unit_id ? String(p.default_unit_id) : "",
                              standard_value: String(p.standard_value ?? 0),
                              track_expiry: Boolean(p.track_expiry),
                            });
                            setDrawerOpen(true);
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleDelete("products", p.id)}>
                          <Trash2 className="w-3.5 h-3.5 text-danger" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {master.products.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-ink-muted">
                      {tr("لا توجد منتجات معرّفة بعد.", "No products defined yet.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SurfaceCard>

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={editId ? tr("تعديل منتج", "Edit Product") : tr("إضافة منتج", "Add Product")}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>{tr("إلغاء", "Cancel")}</Button>
              <Button type="submit" form="prod-form" disabled={saving}>{saving ? tr("جاري الحفظ...", "Saving...") : tr("حفظ", "Save")}</Button>
            </div>
          }
        >
          <form id="prod-form" onSubmit={saveProduct} className="space-y-4">
            <Field label={tr("اسم المنتج", "Product Name")} required>
              <Input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label={tr("الكود", "Code")}>
                <Input value={prodForm.code} onChange={(e) => setProdForm({ ...prodForm, code: e.target.value })} className="font-mono" />
              </Field>
              <Field label={tr("الباركود", "Barcode")}>
                <Input value={prodForm.barcode} onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })} className="font-mono" />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label={tr("التصنيف", "Category")}>
                <SearchableSelect
                  options={categoryOptions}
                  value={prodForm.category_id}
                  onChange={(v) => setProdForm({ ...prodForm, category_id: v })}
                  placeholder={tr("اختر التصنيف...", "Select category...")}
                  isAr={isAr}
                  onQuickCreate={(name) => quickCreateReference("item_category", name, undefined, "id")}
                />
              </Field>
              <Field label={tr("الوحدة الافتراضية", "Default Unit")}>
                <SearchableSelect
                  options={unitOptions}
                  value={prodForm.default_unit_id}
                  onChange={(v) => setProdForm({ ...prodForm, default_unit_id: v })}
                  placeholder={tr("اختر الوحدة...", "Select unit...")}
                  isAr={isAr}
                  onQuickCreate={(name) => quickCreateReference("item_unit", name, undefined, "id")}
                />
              </Field>
            </div>
            <Field label={tr("القيمة المعيارية (ر.س)", "Standard Value (SAR)")}>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={prodForm.standard_value}
                onChange={(e) => setProdForm({ ...prodForm, standard_value: e.target.value })}
                className="font-mono"
              />
            </Field>
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={prodForm.track_expiry}
                onChange={(e) => setProdForm({ ...prodForm, track_expiry: e.target.checked })}
                className="rounded border-line text-brand"
              />
              <span className="font-semibold text-ink">{tr("تتبع تاريخ الصلاحية", "Track expiry date")}</span>
            </label>
          </form>
        </Drawer>
      </div>
    );
  }

  // Suppliers & Workshops
  return (
    <div className="space-y-4">
      <SurfaceCard className="p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Truck className="w-5 h-5 text-brand" />
          <h2 className="text-sm font-bold text-ink">{tr("الموردون وورش الصيانة", "Suppliers & Workshops")}</h2>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="w-4 h-4" />
          <span>{tr("إضافة مورد / ورشة", "Add Supplier / Workshop")}</span>
        </Button>
      </SurfaceCard>

      <SurfaceCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs text-ink-muted font-semibold">
                <th className="py-3 px-4 text-start">{tr("الاسم", "Name")}</th>
                <th className="py-3 px-4 text-center">{tr("النوع", "Type")}</th>
                <th className="py-3 px-4 text-start">{tr("المدينة", "City")}</th>
                <th className="py-3 px-4 text-start">{tr("الجوال", "Phone")}</th>
                <th className="py-3 px-4 text-end">{tr("إجراء", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {master.suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-surface-muted/50">
                  <td className="py-3 px-4 font-semibold text-ink">{s.name}</td>
                  <td className="py-3 px-4 text-center">
                    <Badge tone={s.type === "workshop" ? "warning" : s.type === "both" ? "brand" : "info"}>
                      {s.type === "workshop"
                        ? tr("ورشة صيانة", "Workshop")
                        : s.type === "both"
                        ? tr("مورد وورشة", "Both")
                        : tr("مورد", "Supplier")}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-xs text-ink-soft">{s.city || "—"}</td>
                  <td className="py-3 px-4 font-mono text-xs text-ink-soft" dir="ltr">{s.phone || "—"}</td>
                  <td className="py-3 px-4 text-end">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditId(s.id);
                          setSupForm({
                            name: s.name,
                            type: s.type,
                            phone: s.phone || "",
                            email: s.email || "",
                            city: s.city || "",
                            tax_number: s.tax_number || "",
                            notes: s.notes || "",
                          });
                          setDrawerOpen(true);
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => handleDelete("suppliers", s.id)}>
                        <Trash2 className="w-3.5 h-3.5 text-danger" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {master.suppliers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-ink-muted">
                    {tr("لا يوجد موردون أو ورش معرّفة بعد.", "No suppliers or workshops defined yet.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editId ? tr("تعديل مورد / ورشة", "Edit Supplier") : tr("إضافة مورد / ورشة", "Add Supplier")}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>{tr("إلغاء", "Cancel")}</Button>
            <Button type="submit" form="sup-form" disabled={saving}>{saving ? tr("جاري الحفظ...", "Saving...") : tr("حفظ", "Save")}</Button>
          </div>
        }
      >
        <form id="sup-form" onSubmit={saveSupplier} className="space-y-4">
          <Field label={tr("الاسم", "Name")} required>
            <Input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr("التصنيف", "Type")} required>
              <Select value={supForm.type} onChange={(e) => setSupForm({ ...supForm, type: e.target.value as "supplier" | "workshop" | "both" })}>
                <option value="supplier">{tr("مورد مشتريات", "Supplier")}</option>
                <option value="workshop">{tr("ورشة صيانة", "Workshop")}</option>
                <option value="both">{tr("مورد وورشة", "Both")}</option>
              </Select>
            </Field>
            <Field label={tr("المدينة", "City")}>
              <CitySelect value={supForm.city} onChange={(v) => setSupForm({ ...supForm, city: v })} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr("الجوال", "Phone")}>
              <Input
                dir="ltr"
                maxLength={10}
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: sanitizeSaudiPhone(e.target.value) })}
                className="font-mono"
              />
            </Field>
            <Field label={tr("الرقم الضريبي", "Tax Number")}>
              <Input
                dir="ltr"
                value={supForm.tax_number}
                onChange={(e) => setSupForm({ ...supForm, tax_number: e.target.value })}
                className="font-mono"
              />
            </Field>
          </div>
          <Field label={tr("البريد الإلكتروني", "Email")}>
            <Input type="email" dir="ltr" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} className="font-mono" />
          </Field>
        </form>
      </Drawer>
    </div>
  );
}
