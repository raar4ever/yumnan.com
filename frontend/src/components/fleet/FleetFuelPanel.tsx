"use client";
import { todayRiyadhIso } from "../../lib/formatDate";

import React, { useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Field, Input, Select } from "../ui/Field";
import { Fuel, Plus } from "lucide-react";

export interface FuelLogItem {
  id: number;
  vehicle_id: number;
  plate_number?: string;
  make_model?: string;
  fill_date: string;
  liters: number;
  cost: number;
  odometer_km: number;
  station_name?: string | null;
  notes?: string | null;
}

export function FleetFuelPanel({
  isAr,
  currency,
  vehicles,
  fuelLogs,
  onChanged,
}: {
  isAr: boolean;
  currency: string;
  vehicles: Array<{ id: number; plate_number: string; make_model: string; current_odometer?: number }>;
  fuelLogs: FuelLogItem[];
  onChanged: () => void;
}) {
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const [form, setForm] = useState({
    vehicle_id: vehicles[0]?.id ? String(vehicles[0].id) : "",
    fill_date: todayRiyadhIso(),
    liters: "",
    cost: "",
    odometer_km: "",
    station_name: "",
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const totalLiters = fuelLogs.reduce((s, l) => s + Number(l.liters || 0), 0);
  const totalCost = fuelLogs.reduce((s, l) => s + Number(l.cost || 0), 0);
  const avgCostPerLiter = totalLiters > 0 ? totalCost / totalLiters : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.vehicle_id) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>("/tenant/fleet/fuel-logs", {
        method: "POST",
        body: JSON.stringify({
          vehicle_id: Number(form.vehicle_id),
          fill_date: form.fill_date,
          liters: Number(form.liters),
          cost: Number(form.cost),
          odometer_km: Number(form.odometer_km) || 0,
          station_name: form.station_name || null,
        }),
      });
      setForm({
        vehicle_id: form.vehicle_id,
        fill_date: todayRiyadhIso(),
        liters: "",
        cost: "",
        odometer_km: "",
        station_name: "",
      });
      setFeedback(res?.message || tr("تم تسجيل تعبئة الوقود بنجاح.", "Fuel fill-up logged."));
      onChanged();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : tr("تعذّر حفظ سجل الوقود.", "Failed to log fuel."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SurfaceCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
            <Fuel className="w-4 h-4 text-brand" />
            <span>{tr("سجل الوقود ومؤشرات الاستهلاك", "Fuel Log & Consumption Analytics")}</span>
          </h3>
          <p className="text-2xs text-ink-muted mt-0.5">
            {tr("متابعة تعبئات الوقود وقراءة العداد وتكلفة التشغيل لكل مركبة.", "Track fuel fill-ups, odometer readings, and fuel cost per vehicle.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <Badge tone="neutral">{tr("إجمالي اللترات", "Liters")}: {totalLiters.toFixed(1)}</Badge>
          <Badge tone="info">{tr("إجمالي التكلفة", "Cost")}: {totalCost.toFixed(2)} {currency}</Badge>
          <Badge tone="success">{tr("متوسط اللتر", "Avg/L")}: {avgCostPerLiter.toFixed(2)} {currency}</Badge>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-control bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 p-3 rounded-card bg-surface-muted/40 border border-line">
        <Field label={tr("المركبة", "Vehicle")} required>
          <Select required value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}>
            <option value="">{tr("اختر المركبة", "Select vehicle")}</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate_number} - {v.make_model}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={tr("التاريخ", "Date")} required>
          <Input type="date" required value={form.fill_date} onChange={(e) => setForm({ ...form, fill_date: e.target.value })} className="font-mono" />
        </Field>
        <Field label={tr("اللترات", "Liters")} required>
          <Input type="number" step="0.1" min="0.1" required value={form.liters} onChange={(e) => setForm({ ...form, liters: e.target.value })} className="font-mono" />
        </Field>
        <Field label={`${tr("التكلفة", "Cost")} (${currency})`} required>
          <Input type="number" step="0.01" min="0" required value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="font-mono" />
        </Field>
        <Field label={tr("قراءة العداد (كم)", "Odometer (km)")} required>
          <Input type="number" min="0" required value={form.odometer_km} onChange={(e) => setForm({ ...form, odometer_km: e.target.value })} className="font-mono" />
        </Field>
        <div className="flex items-end">
          <Button type="submit" size="sm" disabled={saving || !form.vehicle_id} className="w-full">
            <Plus className="w-3.5 h-3.5" />
            <span>{tr("تسجيل وقود", "Log Fuel")}</span>
          </Button>
        </div>
      </form>

      {fuelLogs.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center">
          {tr("لا توجد سجلات وقود مسجلة بعد.", "No fuel logs recorded yet.")}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-muted/60 text-ink-muted font-semibold">
                <th className="py-2 px-3 text-start">{tr("المركبة", "Vehicle")}</th>
                <th className="py-2 px-3 text-start">{tr("التاريخ", "Date")}</th>
                <th className="py-2 px-3 text-end">{tr("الكمية (لتر)", "Liters")}</th>
                <th className="py-2 px-3 text-end">{tr("التكلفة", "Cost")}</th>
                <th className="py-2 px-3 text-end">{tr("قراءة العداد", "Odometer")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {fuelLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 px-3 font-semibold text-ink">
                    {log.plate_number} — {log.make_model}
                  </td>
                  <td className="py-2 px-3 font-mono">{log.fill_date}</td>
                  <td className="py-2 px-3 text-end font-mono">{Number(log.liters).toFixed(1)}</td>
                  <td className="py-2 px-3 text-end font-mono font-bold text-brand">
                    {Number(log.cost).toFixed(2)} {currency}
                  </td>
                  <td className="py-2 px-3 text-end font-mono">{Number(log.odometer_km).toLocaleString()} كم</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SurfaceCard>
  );
}
