"use client";

import React, { useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Lock, Plus, Save } from "lucide-react";

export interface RolePermissionModule {
  label: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_approve: boolean;
}

export interface RolePermissionEntry {
  role: string;
  label: string;
  locked: boolean;
  modules: Record<string, RolePermissionModule>;
}

const ACTION_KEYS: Array<{ key: keyof Omit<RolePermissionModule, "label">; ar: string; en: string }> = [
  { key: "can_view", ar: "عرض", en: "View" },
  { key: "can_create", ar: "إنشاء", en: "Create" },
  { key: "can_edit", ar: "تعديل", en: "Edit" },
  { key: "can_delete", ar: "حذف", en: "Delete" },
  { key: "can_approve", ar: "اعتماد", en: "Approve" },
];

export function EditablePermissionMatrix({
  initialMatrix,
  isAr,
  onSaved,
}: {
  initialMatrix: RolePermissionEntry[];
  isAr: boolean;
  onSaved?: () => void;
}) {
  const [matrix, setMatrix] = useState<RolePermissionEntry[]>(initialMatrix);
  const [selectedRole, setSelectedRole] = useState<string>(
    initialMatrix.find((r) => !r.locked)?.role || initialMatrix[0]?.role || "accountant"
  );
  const [saving, setSaving] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [creatingRole, setCreatingRole] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setMatrix(initialMatrix);
  }, [initialMatrix]);

  const currentRole = matrix.find((r) => r.role === selectedRole) || matrix[0];

  const togglePerm = (moduleKey: string, actionKey: keyof Omit<RolePermissionModule, "label">) => {
    if (!currentRole || currentRole.locked) return;
    setMatrix((prev) =>
      prev.map((r) => {
        if (r.role !== currentRole.role) return r;
        const mod = r.modules[moduleKey];
        if (!mod) return r;
        return {
          ...r,
          modules: {
            ...r.modules,
            [moduleKey]: {
              ...mod,
              [actionKey]: !mod[actionKey],
            },
          },
        };
      })
    );
  };

  const handleSave = async () => {
    if (!currentRole || currentRole.locked) return;
    setSaving(true);
    setFeedback(null);
    try {
      const payload = Object.entries(currentRole.modules).map(([modKey, perms]) => ({
        role: currentRole.role,
        module: modKey,
        can_view: Boolean(perms.can_view),
        can_create: Boolean(perms.can_create),
        can_edit: Boolean(perms.can_edit),
        can_delete: Boolean(perms.can_delete),
        can_approve: Boolean(perms.can_approve),
      }));

      const res = await apiRequest<{ message?: string; data?: RolePermissionEntry[] }>(
        "/tenant/settings/permissions",
        {
          method: "PUT",
          body: JSON.stringify({ permissions: payload }),
        }
      );
      if (Array.isArray(res?.data)) {
        setMatrix(res.data);
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("yumnan:permissions-updated"));
      }
      setFeedback({
        ok: true,
        text: res?.message || (isAr ? "تم حفظ مصفوفة الصلاحيات وتفعيلها على الخادم." : "Permissions saved and enforced on server."),
      });
      onSaved?.();
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : isAr ? "تعذّر حفظ الصلاحيات." : "Failed to save permissions.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    setCreatingRole(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string; data?: RolePermissionEntry[] }>(
        "/tenant/settings/roles",
        {
          method: "POST",
          body: JSON.stringify({ role_name: newRoleName.trim() }),
        }
      );
      if (Array.isArray(res?.data)) {
        setMatrix(res.data);
        const created = res.data[res.data.length - 1];
        if (created) setSelectedRole(created.role);
      }
      setNewRoleName("");
      setFeedback({
        ok: true,
        text: res?.message || (isAr ? "تم إنشاء الدور المخصص بنجاح." : "Custom role created."),
      });
      onSaved?.();
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : isAr ? "تعذّر إنشاء الدور." : "Failed to create role.",
      });
    } finally {
      setCreatingRole(false);
    }
  };

  if (!currentRole) return null;

  return (
    <SurfaceCard className="p-0 overflow-hidden">
      <div className="px-4 py-3.5 border-b border-line bg-surface-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-ink">
            {isAr ? "مصفوفة الصلاحيات والأدوار القابلة للتعديل (مفروضة على الخادم)" : "Editable Role-Based Permission Matrix (Server-Enforced)"}
          </h3>
          <p className="text-2xs text-ink-muted mt-0.5">
            {isAr
              ? "اختر الدور وعدّل صلاحيات العرض والإنشاء والتعديل والحذف والاعتماد لكل وحدة؛ تُطبّق فوراً على واجهة الـ API."
              : "Select a role and customize view/create/edit/delete/approve rights per module."}
          </p>
        </div>
        {!currentRole.locked && (
          <Button size="sm" onClick={handleSave} disabled={saving}>
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? (isAr ? "جاري الحفظ..." : "Saving...") : isAr ? "حفظ صلاحيات الدور" : "Save Role Permissions"}</span>
          </Button>
        )}
      </div>

      {/* Role Selector Pills + Add Custom Spatie Role */}
      <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-surface">
        <div className="flex flex-wrap items-center gap-2">
          {matrix.map((r) => (
            <button
              key={r.role}
              type="button"
              onClick={() => {
                setSelectedRole(r.role);
                setFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-control text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                selectedRole === r.role
                  ? "bg-brand text-white border-brand"
                  : "bg-surface-muted text-ink-soft border-line hover:border-brand/40"
              }`}
            >
              {r.locked && <Lock className="w-3 h-3" />}
              <span>{r.label}</span>
            </button>
          ))}
        </div>
        <form onSubmit={handleCreateCustomRole} className="flex items-center gap-1.5">
          <input
            type="text"
            dir="ltr"
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            placeholder={isAr ? "دور مخصص (مثال: zakat_officer)" : "Custom role (e.g. zakat_officer)"}
            className="h-8 px-2.5 rounded-control border border-line bg-surface-muted text-xs font-mono text-ink focus:outline-none focus:border-brand w-48"
          />
          <Button type="submit" size="sm" variant="secondary" disabled={creatingRole || !newRoleName.trim()}>
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? "إضافة دور" : "Add Role"}</span>
          </Button>
        </form>
      </div>

      {feedback && (
        <div
          className={`mx-4 mt-3 p-3 rounded-control border text-xs font-semibold ${
            feedback.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {currentRole.locked && (
        <div className="mx-4 mt-3 p-2.5 rounded-control bg-amber-50 border border-amber-200 text-2xs font-semibold text-amber-900">
          {isAr
            ? "دور مدير الجمعية يملك كافة الصلاحيات بشكل دائم ولا يمكن تقييده."
            : "Organization Admin always retains full permissions."}
        </div>
      )}

      <div className="overflow-x-auto mt-2">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="border-b border-line bg-surface-muted/60 text-ink-muted font-semibold">
              <th className="py-2.5 px-4 text-start">{isAr ? "الوحدة / القسم" : "Module"}</th>
              {ACTION_KEYS.map((a) => (
                <th key={a.key} className="py-2.5 px-3 text-center">
                  {isAr ? a.ar : a.en}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {Object.entries(currentRole.modules).map(([modKey, perms]) => (
              <tr key={modKey} className="hover:bg-surface-muted/30">
                <td className="py-2.5 px-4 font-semibold text-ink">
                  {perms.label}
                  {currentRole.role === "auditor" && perms.can_view && !perms.can_create && (
                    <Badge tone="neutral" className="ms-2 text-[10px]">
                      {isAr ? "قراءة فقط" : "Read-only"}
                    </Badge>
                  )}
                </td>
                {ACTION_KEYS.map((a) => (
                  <td key={a.key} className="py-2.5 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(perms[a.key])}
                      disabled={currentRole.locked}
                      onChange={() => togglePerm(modKey, a.key)}
                      aria-label={`${currentRole.label} - ${perms.label} - ${a.ar}`}
                      className="w-4 h-4 accent-brand cursor-pointer disabled:opacity-50"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SurfaceCard>
  );
}
