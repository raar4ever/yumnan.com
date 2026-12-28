"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useToast } from "../ui/ToastProvider";
import { apiRequest } from "../../lib/api";
import { formatArabicDateTime, formatRiyadhGregorian, nowRiyadhDateTimeLocal, todayRiyadhIso } from "../../lib/formatDate";
import { DataTable, type DataTableColumn } from "../ui/DataTable";
import { exportToCsv } from "../../lib/exportCsv";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { FleetFuelPanel, type FuelLogItem } from "./FleetFuelPanel";
import { Field, Input, Select } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import {
  Download,
  Car,
  Wrench,
  Navigation,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Clock,
  FileText,
  Printer,
  QrCode,
  Pencil,
} from "lucide-react";

type VehicleType = "sedan" | "van" | "bus" | "truck" | "suv";
type VehicleStatus = "available" | "on_mission" | "maintenance" | "out_of_service";
type TripStatus = "in_progress" | "completed" | "cancelled";
type MaintenanceType = "periodic" | "emergency" | "inspection" | "tires_oil";
type FleetTab = "vehicles" | "trips" | "maintenance";
type BadgeTone = NonNullable<BadgeProps["tone"]>;

interface Vehicle {
  id: number;
  plate_number: string;
  vehicle_type: VehicleType;
  make_model: string;
  year: number | null;
  vin_number: string | null;
  driver_name: string | null;
  current_odometer: number;
  registration_expiry: string | null;
  insurance_expiry: string | null;
  inspection_expiry: string | null;
  status: VehicleStatus;
  notes: string | null;
  created_at: string;
}

interface VehicleTrip {
  id: number;
  vehicle_id: number;
  vehicle?: Vehicle;
  driver_name: string;
  purpose: string;
  destination: string;
  odometer_start: number;
  odometer_end: number | null;
  distance_km: number | null;
  start_time: string;
  end_time: string | null;
  status: TripStatus;
  notes: string | null;
  created_at: string;
}

interface VehicleMaintenance {
  id: number;
  vehicle_id: number;
  vehicle?: Vehicle;
  maintenance_type: MaintenanceType;
  description: string;
  workshop_name: string;
  invoice_number: string | null;
  cost: number;
  odometer_at_maintenance: number | null;
  maintenance_date: string;
  status: "completed" | "pending" | "cancelled";
  notes: string | null;
  created_at: string;
}

interface FleetMetrics {
  total_vehicles: number;
  available_vehicles: number;
  on_mission_vehicles: number;
  maintenance_vehicles: number;
  expiring_documents_count: number;
  total_maintenance_cost: number;
}

interface FleetApiResponse {
  vehicles: Vehicle[];
  trips: VehicleTrip[];
  maintenances: VehicleMaintenance[];
  fuel_logs?: FuelLogItem[];
  metrics: FleetMetrics;
}

interface FleetMetricsRaw {
  total_vehicles?: number;
  available_vehicles?: number;
  available_count?: number;
  on_mission_vehicles?: number;
  on_mission_count?: number;
  maintenance_vehicles?: number;
  maintenance_count?: number;
  expiring_documents_count?: number;
  total_maintenance_cost?: number;
}

interface FleetPayload {
  vehicles?: Vehicle[];
  trips?: VehicleTrip[];
  maintenances?: VehicleMaintenance[];
  metrics?: FleetMetricsRaw;
}

interface FleetEnvelope extends FleetPayload {
  data?: FleetPayload;
}

const VEHICLE_FORM_ID = "fleet-vehicle-form";
const TRIP_FORM_ID = "fleet-trip-form";
const COMPLETE_TRIP_FORM_ID = "fleet-complete-trip-form";
const MAINTENANCE_FORM_ID = "fleet-maintenance-form";

function normalizeFleetResponse(res: FleetEnvelope | null | undefined): FleetApiResponse {
  const payload: FleetPayload = res?.data ?? res ?? {};
  const m = payload.metrics ?? {};
  return {
    vehicles: Array.isArray(payload.vehicles) ? payload.vehicles : [],
    trips: Array.isArray(payload.trips) ? payload.trips : [],
    maintenances: Array.isArray(payload.maintenances) ? payload.maintenances : [],
    fuel_logs: Array.isArray((payload as any).fuel_logs) ? (payload as any).fuel_logs : [],
    metrics: {
      total_vehicles: m.total_vehicles ?? 0,
      available_vehicles: m.available_vehicles ?? m.available_count ?? 0,
      on_mission_vehicles: m.on_mission_vehicles ?? m.on_mission_count ?? 0,
      maintenance_vehicles: m.maintenance_vehicles ?? m.maintenance_count ?? 0,
      expiring_documents_count: m.expiring_documents_count ?? 0,
      total_maintenance_cost: m.total_maintenance_cost ?? 0,
    },
  };
}

export function FleetView() {
  const { t, locale } = useLanguage();
  const { showToast } = useToast();
  const { data: master, reload: reloadMaster, getReferenceOptions, quickCreateReference } = useMasterData();
  const isAr = locale === "ar";

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<FleetApiResponse>({
    vehicles: [],
    trips: [],
    maintenances: [],
    metrics: {
      total_vehicles: 0,
      available_vehicles: 0,
      on_mission_vehicles: 0,
      maintenance_vehicles: 0,
      expiring_documents_count: 0,
      total_maintenance_cost: 0,
    },
  });

  const [activeTab, setActiveTab] = useState<FleetTab>("vehicles");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Drawer states
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);

  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  const [selectedTripForComplete, setSelectedTripForComplete] = useState<VehicleTrip | null>(null);

  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);
  const [selectedRecordForPrint, setSelectedRecordForPrint] = useState<{
    type: "trip" | "maintenance";
    trip?: VehicleTrip;
    maintenance?: VehicleMaintenance;
  } | null>(null);

  // Form states
  const [submitting, setSubmitting] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({
    plate_number: "",
    vehicle_type: "sedan" as VehicleType,
    brand: "",
    vehicle_model: "",
    make_model: "",
    year: new Date().getFullYear(),
    vin_number: "",
    driver_employee_id: "",
    driver_name: "",
    current_odometer: 0,
    registration_expiry: "",
    insurance_expiry: "",
    inspection_expiry: "",
    status: "available" as VehicleStatus,
    notes: "",
  });

  const [tripForm, setTripForm] = useState({
    vehicle_id: 0,
    driver_employee_id: "",
    driver_name: "",
    purpose_id: "",
    purpose: "",
    destination: "",
    odometer_start: 0,
    start_time: nowRiyadhDateTimeLocal(),
    notes: "",
  });

  const [completeTripForm, setCompleteTripForm] = useState({
    odometer_end: 0,
    end_time: nowRiyadhDateTimeLocal(),
    notes: "",
  });

  const [maintenanceForm, setMaintenanceForm] = useState({
    vehicle_id: 0,
    maintenance_type: "periodic" as MaintenanceType,
    description: "",
    supplier_id: "",
    workshop_name: "",
    invoice_number: "",
    cost: 0,
    odometer_at_maintenance: 0,
    maintenance_date: todayRiyadhIso(),
    notes: "",
  });

  const fetchFleetData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest<FleetEnvelope>("/tenant/fleet");
      setData(normalizeFleetResponse(res));
    } catch (err: unknown) {
      console.error("Failed to fetch fleet data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await apiRequest<FleetEnvelope>("/tenant/fleet");
        if (!active) return;
        setData(normalizeFleetResponse(res));
      } catch (err: unknown) {
        console.error("Failed to fetch fleet data", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  // Expiry helpers
  const isExpiringSoon = (dateStr: string | null) => {
    if (!dateStr) return false;
    const target = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  };

  const isExpired = (dateStr: string | null) => {
    if (!dateStr) return false;
    const target = new Date(dateStr);
    const now = new Date();
    return target.getTime() < now.getTime();
  };

  // Arabic enum mappers
  const getVehicleTypeLabel = (type: string): string => {
    switch (type) {
      case "sedan":
        return t("fleet.type_sedan") || "سيدان";
      case "van":
        return t("fleet.type_van") || "فان ميداني";
      case "bus":
        return t("fleet.type_bus") || "حافلة نقل";
      case "truck":
        return t("fleet.type_truck") || "شاحنة نقل";
      case "suv":
        return t("fleet.type_suv") || "دفع رباعي";
      default:
        return "مركبة";
    }
  };

  const getVehicleStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    switch (status) {
      case "available":
        return { label: "متاحة", tone: "success" };
      case "on_mission":
        return { label: "في مهمة", tone: "warning" };
      case "maintenance":
        return { label: "قيد الصيانة", tone: "info" };
      case "out_of_service":
        return { label: "خارج الخدمة", tone: "neutral" };
      default:
        return { label: "غير محدد", tone: "neutral" };
    }
  };

  const getTripStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    switch (status) {
      case "in_progress":
        return { label: "جارية", tone: "warning" };
      case "completed":
        return { label: "مكتملة", tone: "success" };
      case "cancelled":
        return { label: "ملغاة", tone: "danger" };
      default:
        return { label: "غير محدد", tone: "neutral" };
    }
  };

  const getMaintenanceTypeMeta = (type: string): { label: string; tone: BadgeTone } => {
    switch (type) {
      case "periodic":
        return { label: t("fleet.maint_periodic") || "صيانة دورية", tone: "info" };
      case "emergency":
        return { label: t("fleet.maint_emergency") || "إصلاح طارئ", tone: "danger" };
      case "inspection":
        return { label: t("fleet.maint_inspection") || "فحص دوري", tone: "warning" };
      case "tires_oil":
        return { label: t("fleet.maint_tires_oil") || "زيوت وإطارات", tone: "brand" };
      default:
        return { label: "صيانة", tone: "neutral" };
    }
  };

  // Handlers for Vehicle Drawer
  const openAddVehicleModal = () => {
    setEditingVehicle(null);
    setVehicleForm({
      plate_number: "",
      vehicle_type: "van",
      brand: "",
      vehicle_model: "",
      make_model: "",
      year: new Date().getFullYear(),
      vin_number: "",
      driver_employee_id: "",
      driver_name: "",
      current_odometer: 0,
      registration_expiry: "",
      insurance_expiry: "",
      inspection_expiry: "",
      status: "available",
      notes: "",
    });
    setIsVehicleModalOpen(true);
  };

  const openEditVehicleModal = (veh: Vehicle) => {
    setEditingVehicle(veh);
    const anyV = veh as any;
    setVehicleForm({
      plate_number: veh.plate_number,
      vehicle_type: veh.vehicle_type,
      brand: anyV.brand || "",
      vehicle_model: anyV.vehicle_model || "",
      make_model: veh.make_model,
      year: veh.year || new Date().getFullYear(),
      vin_number: veh.vin_number || "",
      driver_employee_id: anyV.driver_employee_id ? String(anyV.driver_employee_id) : "",
      driver_name: veh.driver_name || "",
      current_odometer: veh.current_odometer,
      registration_expiry: veh.registration_expiry || "",
      insurance_expiry: veh.insurance_expiry || "",
      inspection_expiry: veh.inspection_expiry || "",
      status: veh.status,
      notes: veh.notes || "",
    });
    setIsVehicleModalOpen(true);
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const composedMakeModel = [vehicleForm.brand, vehicleForm.vehicle_model].filter(Boolean).join(" ") || vehicleForm.make_model;
      const payload = {
        ...vehicleForm,
        make_model: composedMakeModel,
        driver_employee_id: vehicleForm.driver_employee_id ? Number(vehicleForm.driver_employee_id) : null,
      };
      if (editingVehicle) {
        await apiRequest(`/tenant/fleet/vehicles/${editingVehicle.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/tenant/fleet/vehicles", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setIsVehicleModalOpen(false);
      showToast(t("common.saved_successfully") || "تم حفظ المركبة بنجاح", "success");
      await fetchFleetData();
    } catch (err: unknown) {
      console.error("Failed to save vehicle", err);
      const msg = err instanceof Error && err.message ? err.message : (t("common.save_failed") || "تعذّر حفظ المركبة");
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Handlers for Trip Drawer
  const openDispatchTripModal = (preselectedVehicleId?: number) => {
    const selectedVeh =
      data.vehicles.find((v) => v.id === preselectedVehicleId) ||
      data.vehicles.find((v) => v.status === "available");
    setTripForm({
      vehicle_id: selectedVeh ? selectedVeh.id : data.vehicles[0]?.id || 0,
      driver_employee_id: (selectedVeh as any)?.driver_employee_id ? String((selectedVeh as any).driver_employee_id) : "",
      driver_name: selectedVeh?.driver_name || "",
      purpose_id: "",
      purpose: "",
      destination: "",
      odometer_start: selectedVeh ? selectedVeh.current_odometer : 0,
      start_time: nowRiyadhDateTimeLocal(),
      notes: "",
    });
    setIsTripModalOpen(true);
  };

  const handleVehicleChangeInTrip = (vehicleId: number) => {
    const veh = data.vehicles.find((v) => v.id === vehicleId);
    setTripForm((prev) => ({
      ...prev,
      vehicle_id: vehicleId,
      driver_name: veh?.driver_name || prev.driver_name,
      odometer_start: veh ? veh.current_odometer : prev.odometer_start,
    }));
  };

  const handleDispatchTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripForm.vehicle_id) {
      showToast("يرجى اختيار المركبة", "error");
      return;
    }
    try {
      setSubmitting(true);
      await apiRequest("/tenant/fleet/trips", {
        method: "POST",
        body: JSON.stringify(tripForm),
      });
      setIsTripModalOpen(false);
      await fetchFleetData();
    } catch (err: unknown) {
      console.error("Failed to dispatch trip", err);
      showToast("فشل إصدار أمر الحركة", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Complete Trip Handlers
  const openCompleteTripModal = (trip: VehicleTrip) => {
    setSelectedTripForComplete(trip);
    setCompleteTripForm({
      odometer_end: trip.odometer_start + 15,
      end_time: nowRiyadhDateTimeLocal(),
      notes: "",
    });
  };

  const handleCompleteTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTripForComplete) return;
    if (completeTripForm.odometer_end < selectedTripForComplete.odometer_start) {
      showToast("قراءة العودة أقل من قراءة الانطلاق", "error");
      return;
    }
    try {
      setSubmitting(true);
      await apiRequest(`/tenant/fleet/trips/${selectedTripForComplete.id}/complete`, {
        method: "POST",
        body: JSON.stringify(completeTripForm),
      });
      setSelectedTripForComplete(null);
      await fetchFleetData();
    } catch (err: unknown) {
      console.error("Failed to complete trip", err);
      showToast("تعذّر إنهاء المهمة", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Maintenance Handlers
  const openMaintenanceModal = (preselectedVehicleId?: number) => {
    const selectedVeh =
      data.vehicles.find((v) => v.id === preselectedVehicleId) || data.vehicles[0];
    setMaintenanceForm({
      vehicle_id: selectedVeh ? selectedVeh.id : 0,
      maintenance_type: "periodic",
      description: "",
      supplier_id: "",
      workshop_name: "",
      invoice_number: "",
      cost: 0,
      odometer_at_maintenance: selectedVeh ? selectedVeh.current_odometer : 0,
      maintenance_date: todayRiyadhIso(),
      notes: "",
    });
    setIsMaintenanceModalOpen(true);
  };

  const handleVehicleChangeInMaintenance = (vehicleId: number) => {
    const veh = data.vehicles.find((v) => v.id === vehicleId);
    setMaintenanceForm((prev) => ({
      ...prev,
      vehicle_id: vehicleId,
      odometer_at_maintenance: veh ? veh.current_odometer : prev.odometer_at_maintenance,
    }));
  };

  const handleSaveMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintenanceForm.vehicle_id) {
      showToast("يرجى تحديد المركبة", "error");
      return;
    }
    try {
      setSubmitting(true);
      await apiRequest("/tenant/fleet/maintenances", {
        method: "POST",
        body: JSON.stringify(maintenanceForm),
      });
      setIsMaintenanceModalOpen(false);
      await fetchFleetData();
    } catch (err: unknown) {
      console.error("Failed to record maintenance", err);
      showToast("تعذّر حفظ فاتورة الصيانة", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered Lists
  const query = searchQuery.trim().toLowerCase();

  const filteredVehicles = data.vehicles.filter((v) => {
    const matchSearch =
      !query ||
      v.plate_number.toLowerCase().includes(query) ||
      v.make_model.toLowerCase().includes(query) ||
      (v.driver_name && v.driver_name.toLowerCase().includes(query));
    const matchStatus = statusFilter === "all" || v.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const filteredTrips = data.trips.filter((tr) => {
    const matchSearch =
      !query ||
      tr.driver_name.toLowerCase().includes(query) ||
      tr.purpose.toLowerCase().includes(query) ||
      tr.destination.toLowerCase().includes(query) ||
      (tr.vehicle && tr.vehicle.plate_number.toLowerCase().includes(query));
    const matchStatus = statusFilter === "all" || tr.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const filteredMaintenances = data.maintenances.filter((m) => {
    const matchSearch =
      !query ||
      m.description.toLowerCase().includes(query) ||
      m.workshop_name.toLowerCase().includes(query) ||
      (m.invoice_number && m.invoice_number.toLowerCase().includes(query)) ||
      (m.vehicle && m.vehicle.plate_number.toLowerCase().includes(query));
    const matchStatus = statusFilter === "all" || m.maintenance_type === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleExportCsv = () => {
    if (activeTab === "vehicles") {
      const headers = [
        "رقم اللوحة",
        "النوع",
        "الموديل",
        "سنة الصنع",
        "السائق",
        "العداد (كم)",
        "الاستمارة",
        "التأمين",
        "الحالة",
      ];
      const rows = filteredVehicles.map((v) => [
        v.plate_number,
        getVehicleTypeLabel(v.vehicle_type),
        v.make_model,
        v.year,
        v.driver_name,
        v.current_odometer,
        v.registration_expiry,
        v.insurance_expiry,
        getVehicleStatusMeta(v.status).label,
      ]);
      exportToCsv("أسطول_مركبات_يمنان", headers, rows);
    } else if (activeTab === "trips") {
      const headers = [
        "رقم الأمر",
        "المركبة",
        "السائق",
        "الغرض",
        "الوجهة",
        "عداد الانطلاق",
        "عداد العودة",
        "المسافة (كم)",
        "الحالة",
      ];
      const rows = filteredTrips.map((tr) => [
        `#TRIP-${tr.id}`,
        tr.vehicle?.plate_number,
        tr.driver_name,
        tr.purpose,
        tr.destination,
        tr.odometer_start,
        tr.odometer_end,
        tr.distance_km,
        getTripStatusMeta(tr.status).label,
      ]);
      exportToCsv("أوامر_حركة_الأسطول_يمنان", headers, rows);
    } else {
      const headers = [
        "المركبة",
        "نوع الصيانة",
        "البيان",
        "الورشة",
        "الفاتورة",
        "التكلفة (ر.س)",
        "التاريخ",
      ];
      const rows = filteredMaintenances.map((m) => [
        m.vehicle?.plate_number,
        getMaintenanceTypeMeta(m.maintenance_type).label,
        m.description,
        m.workshop_name,
        m.invoice_number,
        m.cost,
        m.maintenance_date,
      ]);
      exportToCsv("فواتير_صيانة_الأسطول_يمنان", headers, rows);
    }
  };

  const handleTabChange = (tab: FleetTab) => {
    setActiveTab(tab);
    setStatusFilter("all");
  };

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title={t("fleet.title") || "الحركة والأسطول"}
        subtitle={t("fleet.subtitle") || "المركبات، أوامر الحركة، الوثائق، والصيانة"}
        icon={<Car className="w-5 h-5" />}
        actions={
          <>
            <Button onClick={openAddVehicleModal}>
              <Plus className="w-4 h-4" />
              <span>{t("fleet.add_vehicle") || "إضافة مركبة"}</span>
            </Button>
            <Button variant="accent" onClick={() => openDispatchTripModal()}>
              <Navigation className="w-4 h-4" />
              <span>{t("fleet.dispatch_trip") || "أمر حركة"}</span>
            </Button>
            <Button variant="secondary" onClick={() => openMaintenanceModal()}>
              <Wrench className="w-4 h-4" />
              <span>{t("fleet.record_maintenance") || "فاتورة صيانة"}</span>
            </Button>
            <Button variant="secondary" onClick={handleExportCsv} title="تصدير Excel">
              <Download className="w-4 h-4 text-brand" />
              <span className="hidden sm:inline">تصدير Excel</span>
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => void fetchFleetData()}
              disabled={loading}
              aria-label={t("common.refresh") || "تحديث"}
              title={t("common.refresh") || "تحديث"}
              className="h-10 w-10"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard
          label={t("fleet.metric_total_vehicles") || "إجمالي الأسطول"}
          value={data.metrics.total_vehicles}
          subtext="مركبة مسجلة"
          icon={<Car className="w-4 h-4" />}
          tone="zinc"
        />
        <KpiCard
          label={t("fleet.metric_available") || "جاهزة بالمقر"}
          value={data.metrics.available_vehicles}
          subtext="متاحة للإسناد"
          icon={<CheckCircle className="w-4 h-4" />}
          tone="emerald"
        />
        <KpiCard
          label={t("fleet.metric_on_mission") || "في مهمة"}
          value={data.metrics.on_mission_vehicles}
          subtext="حركة جارية"
          icon={<Navigation className="w-4 h-4" />}
          tone="amber"
        />
        <KpiCard
          label={t("fleet.metric_maintenance") || "قيد الصيانة"}
          value={data.metrics.maintenance_vehicles}
          subtext="في الورش"
          icon={<Wrench className="w-4 h-4" />}
          tone="navy"
        />
        <KpiCard
          label={t("fleet.metric_expiring_docs") || "وثائق قريبة الانتهاء"}
          value={data.metrics.expiring_documents_count}
          subtext="خلال 30 يوماً"
          icon={<AlertTriangle className="w-4 h-4" />}
          tone="rose"
        />
        <KpiCard
          label={t("fleet.metric_maintenance_cost") || "تكاليف الصيانة"}
          value={Number(data.metrics.total_maintenance_cost).toLocaleString()}
          unit="ر.س"
          subtext="فواتير معتمدة"
          icon={<FileText className="w-4 h-4" />}
          tone="sky"
        />
      </div>

      {/* Tabs */}
      <Tabs<FleetTab>
        value={activeTab}
        onChange={handleTabChange}
        items={[
          {
            id: "vehicles",
            label: t("fleet.tab_vehicles") || "المركبات",
            icon: Car,
            count: data.vehicles.length,
          },
          {
            id: "trips",
            label: t("fleet.tab_trips") || "أوامر الحركة",
            icon: Navigation,
            count: data.trips.length,
          },
          {
            id: "maintenance",
            label: t("fleet.tab_maintenance") || "الصيانة",
            icon: Wrench,
            count: data.maintenances.length,
          },
        ]}
      />

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 w-full sm:w-auto">
          <Field label={t("common.search") || "بحث"} className="w-full sm:w-72">
            <div className="relative">
              <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-ink-muted pointer-events-none" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ps-9"
              />
            </div>
          </Field>

          <Field
            label={activeTab === "maintenance" ? "نوع الصيانة" : t("common.status") || "الحالة"}
            className="w-full sm:w-48"
          >
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">الكل</option>
              {activeTab === "vehicles" && (
                <>
                  <option value="available">متاحة</option>
                  <option value="on_mission">في مهمة</option>
                  <option value="maintenance">قيد الصيانة</option>
                  <option value="out_of_service">خارج الخدمة</option>
                </>
              )}
              {activeTab === "trips" && (
                <>
                  <option value="in_progress">جارية</option>
                  <option value="completed">مكتملة</option>
                  <option value="cancelled">ملغاة</option>
                </>
              )}
              {activeTab === "maintenance" && (
                <>
                  <option value="periodic">صيانة دورية</option>
                  <option value="tires_oil">زيوت وإطارات</option>
                  <option value="emergency">إصلاح طارئ</option>
                  <option value="inspection">فحص دوري</option>
                </>
              )}
            </Select>
          </Field>
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <SurfaceCard className="py-14 text-center">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
          <p className="text-xs text-ink-muted font-medium">{t("common.loading") || "جاري التحميل..."}</p>
        </SurfaceCard>
      ) : (
        <>
          {/* Tab 1: Vehicles */}
          {activeTab === "vehicles" &&
            (filteredVehicles.length === 0 ? (
              <EmptyState
                icon={Car}
                title={data.vehicles.length === 0 ? "لا توجد مركبات مسجلة" : "لا توجد نتائج مطابقة"}
                description={
                  data.vehicles.length === 0
                    ? "أضف أول مركبة لبدء إدارة الأسطول."
                    : "عدّل عبارة البحث أو التصفية."
                }
                action={
                  data.vehicles.length === 0 ? (
                    <Button onClick={openAddVehicleModal}>
                      <Plus className="w-4 h-4" />
                      <span>{t("fleet.add_vehicle") || "إضافة مركبة"}</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={resetFilters}>
                      عرض الكل
                    </Button>
                  )
                }
              />
            ) : (
              <DataTable<Vehicle>
                data={filteredVehicles}
                loading={loading}
                getRowId={(veh) => veh.id}
                isAr
                searchable
                searchPlaceholder="بحث برقم اللوحة أو المركبة أو السائق..."
                searchFilter={(veh, q) =>
                  veh.plate_number.toLowerCase().includes(q) ||
                  veh.make_model.toLowerCase().includes(q) ||
                  (veh.driver_name || "").toLowerCase().includes(q)
                }
                defaultSort={{ key: "plate_number", dir: "asc" }}
                pageSize={15}
                columns={
                  [
                    {
                      key: "plate_number",
                      header: t("fleet.plate_number") || "رقم اللوحة",
                      sticky: "start",
                      nowrap: true,
                      sortable: true,
                      sortValue: (v) => v.plate_number,
                      mobileRole: "subtitle",
                      render: (v) => (
                        <span className="px-2 py-0.5 rounded-control bg-surface-muted border border-line font-mono font-semibold text-ink">
                          {v.plate_number}
                        </span>
                      ),
                    },
                    {
                      key: "make_model",
                      header: t("fleet.make_model") || "المركبة",
                      sortable: true,
                      sortValue: (v) => v.make_model,
                      mobileRole: "title",
                      render: (v) => (
                        <span className="font-semibold text-ink block truncate max-w-[180px]" title={v.make_model}>
                          {v.make_model} {v.year ? `(${v.year})` : ""}
                        </span>
                      ),
                    },
                    {
                      key: "driver_name",
                      header: t("fleet.driver_name") || "السائق",
                      sortable: true,
                      sortValue: (v) => v.driver_name || "",
                      mobileRole: "field",
                      render: (v) => (
                        <span className="text-ink-soft block truncate max-w-[140px]" title={v.driver_name || ""}>
                          {v.driver_name || "غير مسند"}
                        </span>
                      ),
                    },
                    {
                      key: "current_odometer",
                      header: t("fleet.current_odometer") || "العداد",
                      align: "end",
                      nowrap: true,
                      sortable: true,
                      sortValue: (v) => v.current_odometer,
                      mobileRole: "field",
                      render: (v) => (
                        <span className="font-mono font-semibold text-ink">
                          <bdi dir="ltr">{v.current_odometer.toLocaleString("en-US")}</bdi> كم
                        </span>
                      ),
                    },
                    {
                      key: "docs",
                      header: "الوثائق",
                      align: "center",
                      nowrap: true,
                      mobileRole: "field",
                      render: (v) => {
                        const anyExpired =
                          isExpired(v.registration_expiry) ||
                          isExpired(v.insurance_expiry) ||
                          isExpired(v.inspection_expiry);
                        const anyExpiring =
                          isExpiringSoon(v.registration_expiry) ||
                          isExpiringSoon(v.insurance_expiry) ||
                          isExpiringSoon(v.inspection_expiry);
                        return anyExpired ? (
                          <Badge tone="danger">منتهية</Badge>
                        ) : anyExpiring ? (
                          <Badge tone="warning">تجديد قريب</Badge>
                        ) : (
                          <Badge tone="success">سارية</Badge>
                        );
                      },
                    },
                    {
                      key: "status",
                      header: t("common.status") || "الحالة",
                      align: "center",
                      nowrap: true,
                      sortable: true,
                      sortValue: (v) => v.status,
                      mobileRole: "badge",
                      render: (v) => {
                        const statusMeta = getVehicleStatusMeta(v.status);
                        return <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>;
                      },
                    },
                  ] as DataTableColumn<Vehicle>[]
                }
                renderRowActions={(veh) => ({
                  primary:
                    veh.status === "available"
                      ? {
                          id: "dispatch",
                          label: "أمر حركة",
                          icon: <Navigation className="w-3.5 h-3.5" />,
                          tone: "brand",
                          onClick: () => openDispatchTripModal(veh.id),
                        }
                      : {
                          id: "edit",
                          label: t("common.edit") || "تعديل",
                          icon: <Pencil className="w-3.5 h-3.5" />,
                          onClick: () => openEditVehicleModal(veh),
                        },
                  secondary: [
                    {
                      id: "maintenance",
                      label: "تسجيل صيانة",
                      icon: <Wrench className="w-3.5 h-3.5 text-brand" />,
                      onClick: () => openMaintenanceModal(veh.id),
                    },
                    ...(veh.status === "available"
                      ? [
                          {
                            id: "edit",
                            label: t("common.edit") || "تعديل",
                            icon: <Pencil className="w-3.5 h-3.5" />,
                            onClick: () => openEditVehicleModal(veh),
                          },
                        ]
                      : []),
                  ],
                })}
              />
            ))}

          {/* Tab 2: Trips */}
          {activeTab === "trips" &&
            (filteredTrips.length === 0 ? (
              <EmptyState
                icon={Navigation}
                title={data.trips.length === 0 ? "لا توجد أوامر حركة" : "لا توجد نتائج مطابقة"}
                description={
                  data.trips.length === 0
                    ? "أصدر أول أمر حركة لمتابعة المهمات الميدانية."
                    : "عدّل عبارة البحث أو التصفية."
                }
                action={
                  data.trips.length === 0 ? (
                    <Button onClick={() => openDispatchTripModal()}>
                      <Navigation className="w-4 h-4" />
                      <span>{t("fleet.dispatch_trip") || "أمر حركة"}</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={resetFilters}>
                      عرض الكل
                    </Button>
                  )
                }
              />
            ) : (
              <SurfaceCard className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-start border-collapse">
                    <thead>
                      <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                        <th className="py-3 px-4 text-start">رقم الأمر</th>
                        <th className="py-3 px-4 text-start">المركبة والسائق</th>
                        <th className="py-3 px-4 text-start">الغرض والوجهة</th>
                        <th className="py-3 px-4 text-start">العداد</th>
                        <th className="py-3 px-4 text-start">المسافة</th>
                        <th className="py-3 px-4 text-start">التوقيت</th>
                        <th className="py-3 px-4 text-start">{t("common.status") || "الحالة"}</th>
                        <th className="py-3 px-4 text-center">{t("common.actions") || "إجراءات"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredTrips.map((trip) => {
                        const tripStatus = getTripStatusMeta(trip.status);
                        return (
                          <tr key={trip.id} className="hover:bg-surface-muted/60 transition-colors">
                            <td className="py-3.5 px-4 font-mono font-bold text-ink-soft tabular-nums">
                              #TRIP-{String(trip.id).padStart(4, "0")}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-ink">{trip.driver_name}</div>
                              <div className="text-xs text-ink-muted font-mono">
                                {trip.vehicle?.make_model} ({trip.vehicle?.plate_number})
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs">
                              <div className="font-medium text-ink">{trip.purpose}</div>
                              <div className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                                <Navigation className="w-3 h-3 shrink-0" />
                                <span>{trip.destination}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-ink tabular-nums text-xs">
                              <div>انطلاق: {trip.odometer_start.toLocaleString()} كم</div>
                              {trip.odometer_end ? (
                                <div className="text-success font-semibold">
                                  عودة: {trip.odometer_end.toLocaleString()} كم
                                </div>
                              ) : (
                                <div className="text-warning">في الميدان</div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-mono font-bold text-ink tabular-nums">
                              {trip.distance_km ? `${trip.distance_km.toLocaleString()} كم` : "-"}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-ink-soft tabular-nums">
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-ink-muted shrink-0" />
                                <span>{formatArabicDateTime(trip.start_time)}</span>
                              </div>
                              {trip.end_time && (
                                <div className="text-ink-muted mt-0.5">
                                  العودة: {formatArabicDateTime(trip.end_time)}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <Badge tone={tripStatus.tone}>
                                {trip.status === "in_progress" && <Navigation className="w-3 h-3" />}
                                {trip.status === "completed" && <CheckCircle className="w-3 h-3" />}
                                <span>{tripStatus.label}</span>
                              </Badge>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {trip.status === "in_progress" && (
                                  <Button
                                    size="sm"
                                    onClick={() => openCompleteTripModal(trip)}
                                  >
                                    إنهاء المهمة
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setSelectedRecordForPrint({ type: "trip", trip })}
                                  aria-label="طباعة أمر الحركة"
                                  title="طباعة أمر الحركة"
                                >
                                  <Printer className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </SurfaceCard>
            ))}

          {/* Tab 3: Maintenance */}
          {activeTab === "maintenance" &&
            (filteredMaintenances.length === 0 ? (
              <EmptyState
                icon={Wrench}
                title={
                  data.maintenances.length === 0 ? "لا توجد سجلات صيانة" : "لا توجد نتائج مطابقة"
                }
                description={
                  data.maintenances.length === 0
                    ? "سجّل أول فاتورة صيانة لمتابعة تكاليف الأسطول."
                    : "عدّل عبارة البحث أو التصفية."
                }
                action={
                  data.maintenances.length === 0 ? (
                    <Button onClick={() => openMaintenanceModal()}>
                      <Wrench className="w-4 h-4" />
                      <span>{t("fleet.record_maintenance") || "فاتورة صيانة"}</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={resetFilters}>
                      عرض الكل
                    </Button>
                  )
                }
              />
            ) : (
              <SurfaceCard className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-start border-collapse">
                    <thead>
                      <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                        <th className="py-3 px-4 text-start">المركبة</th>
                        <th className="py-3 px-4 text-start">النوع والبيان</th>
                        <th className="py-3 px-4 text-start">الورشة</th>
                        <th className="py-3 px-4 text-start">رقم الفاتورة</th>
                        <th className="py-3 px-4 text-start">العداد</th>
                        <th className="py-3 px-4 text-start">التاريخ والتكلفة</th>
                        <th className="py-3 px-4 text-center">{t("common.actions") || "إجراءات"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredMaintenances.map((m) => {
                        const typeMeta = getMaintenanceTypeMeta(m.maintenance_type);
                        return (
                          <tr key={m.id} className="hover:bg-surface-muted/60 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-ink">{m.vehicle?.make_model}</div>
                              <div className="text-xs font-mono text-ink-muted">
                                {m.vehicle?.plate_number}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
                              <p className="text-xs text-ink-soft mt-1">{m.description}</p>
                            </td>
                            <td className="py-3.5 px-4 text-ink font-medium">{m.workshop_name}</td>
                            <td className="py-3.5 px-4 font-mono text-ink-soft">
                              {m.invoice_number ? (
                                <span className="px-2 py-0.5 bg-surface-muted rounded-control text-xs border border-line">
                                  {m.invoice_number}
                                </span>
                              ) : (
                                <span className="text-ink-muted text-xs">غير محدد</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-ink-soft tabular-nums">
                              {m.odometer_at_maintenance
                                ? `${m.odometer_at_maintenance.toLocaleString()} كم`
                                : "-"}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-success font-mono tabular-nums">
                                {Number(m.cost).toLocaleString()} ر.س
                              </div>
                              <div className="text-xs text-ink-muted tabular-nums">
                                {m.maintenance_date}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  setSelectedRecordForPrint({ type: "maintenance", maintenance: m })
                                }
                                aria-label="طباعة سند الصيانة"
                                title="طباعة سند الصيانة"
                              >
                                <Printer className="w-4 h-4" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </SurfaceCard>
            ))}

          <FleetFuelPanel
            isAr={locale === "ar"}
            currency={t("common.sar") || "ر.س"}
            vehicles={data.vehicles}
            fuelLogs={data.fuel_logs ?? []}
            onChanged={() => void fetchFleetData()}
          />
        </>
      )}

      {/* Drawer 1: Add / Edit Vehicle */}
      <Drawer
        open={isVehicleModalOpen}
        onClose={() => setIsVehicleModalOpen(false)}
        title={editingVehicle ? "تعديل بيانات المركبة" : "إضافة مركبة"}
        className="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsVehicleModalOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" form={VEHICLE_FORM_ID} disabled={submitting}>
              {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>{editingVehicle ? "حفظ التعديلات" : "إضافة المركبة"}</span>
            </Button>
          </div>
        }
      >
        <form id={VEHICLE_FORM_ID} onSubmit={handleSaveVehicle} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="رقم اللوحة" required>
              <Input
                type="text"
                required
                value={vehicleForm.plate_number}
                onChange={(e) => setVehicleForm({ ...vehicleForm, plate_number: e.target.value })}
              />
            </Field>

            <Field label="نوع المركبة">
              <Select
                value={vehicleForm.vehicle_type}
                onChange={(e) =>
                  setVehicleForm({
                    ...vehicleForm,
                    vehicle_type: e.target.value as VehicleType,
                  })
                }
              >
                <option value="van">فان ميداني</option>
                <option value="truck">شاحنة نقل</option>
                <option value="bus">حافلة نقل</option>
                <option value="sedan">سيدان</option>
                <option value="suv">دفع رباعي</option>
              </Select>
            </Field>

            <Field label="ماركة المركبة" required>
              <SearchableSelect
                options={getReferenceOptions("vehicle_brand", undefined, "name_ar")}
                value={vehicleForm.brand}
                onChange={(val) =>
                  setVehicleForm({
                    ...vehicleForm,
                    brand: val,
                    vehicle_model: "",
                    make_model: val,
                  })
                }
                placeholder="اختر الماركة..."
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("vehicle_brand", name, undefined, "name_ar")}
              />
            </Field>

            <Field label="موديل المركبة" required>
              <SearchableSelect
                options={getReferenceOptions("vehicle_model", vehicleForm.brand || undefined, "name_ar")}
                value={vehicleForm.vehicle_model}
                onChange={(val) =>
                  setVehicleForm({
                    ...vehicleForm,
                    vehicle_model: val,
                    make_model: [vehicleForm.brand, val].filter(Boolean).join(" "),
                  })
                }
                placeholder="اختر الموديل..."
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("vehicle_model", name, vehicleForm.brand || undefined, "name_ar")}
              />
            </Field>

            <Field label="سنة الصنع">
              <Input
                type="number"
                min={2000}
                max={2030}
                value={vehicleForm.year}
                onChange={(e) =>
                  setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value, 10) || 2024 })
                }
              />
            </Field>

            <Field label="السائق المسند (من الموظفين)">
              <SearchableSelect
                options={master.employees.map((emp) => ({
                  value: String(emp.id),
                  label: emp.full_name,
                  sublabel: emp.job_title,
                }))}
                value={vehicleForm.driver_employee_id}
                onChange={(val, opt) =>
                  setVehicleForm({
                    ...vehicleForm,
                    driver_employee_id: val,
                    driver_name: opt?.label || "",
                  })
                }
                placeholder="اختر السائق..."
                isAr={isAr}
              />
            </Field>

            <Field label="قراءة العداد الحالية (كم)">
              <Input
                type="number"
                min={0}
                value={vehicleForm.current_odometer}
                onChange={(e) =>
                  setVehicleForm({
                    ...vehicleForm,
                    current_odometer: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="font-mono"
              />
            </Field>

            <Field label="انتهاء الاستمارة">
              <Input
                type="date"
                value={vehicleForm.registration_expiry}
                onChange={(e) =>
                  setVehicleForm({ ...vehicleForm, registration_expiry: e.target.value })
                }
              />
            </Field>

            <Field label="انتهاء التأمين">
              <Input
                type="date"
                value={vehicleForm.insurance_expiry}
                onChange={(e) =>
                  setVehicleForm({ ...vehicleForm, insurance_expiry: e.target.value })
                }
              />
            </Field>

            <Field label="الفحص الدوري">
              <Input
                type="date"
                value={vehicleForm.inspection_expiry}
                onChange={(e) =>
                  setVehicleForm({ ...vehicleForm, inspection_expiry: e.target.value })
                }
              />
            </Field>

            <Field label="الحالة التشغيلية">
              <Select
                value={vehicleForm.status}
                onChange={(e) =>
                  setVehicleForm({
                    ...vehicleForm,
                    status: e.target.value as VehicleStatus,
                  })
                }
              >
                <option value="available">متاحة</option>
                <option value="on_mission">في مهمة</option>
                <option value="maintenance">قيد الصيانة</option>
                <option value="out_of_service">خارج الخدمة</option>
              </Select>
            </Field>
          </div>

          <Field label="رقم الهيكل (VIN)" hint="اختياري">
            <Input
              type="text"
              value={vehicleForm.vin_number}
              onChange={(e) => setVehicleForm({ ...vehicleForm, vin_number: e.target.value })}
              className="font-mono"
            />
          </Field>
        </form>
      </Drawer>

      {/* Drawer 2: Dispatch Trip Order */}
      <Drawer
        open={isTripModalOpen}
        onClose={() => setIsTripModalOpen(false)}
        title="إصدار أمر حركة"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsTripModalOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" form={TRIP_FORM_ID} variant="accent" disabled={submitting}>
              {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>إصدار الأمر</span>
            </Button>
          </div>
        }
      >
        <form id={TRIP_FORM_ID} onSubmit={handleDispatchTrip} className="space-y-4">
          <Field label="المركبة" required>
            <Select
              required
              value={tripForm.vehicle_id}
              onChange={(e) => handleVehicleChangeInTrip(parseInt(e.target.value, 10))}
            >
              {data.vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.make_model} ({v.plate_number}) — {v.current_odometer.toLocaleString()} كم [
                  {getVehicleStatusMeta(v.status).label}]
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="السائق المكلّف (من الموظفين)" required>
              <SearchableSelect
                options={master.employees.map((emp) => ({
                  value: String(emp.id),
                  label: emp.full_name,
                  sublabel: emp.job_title,
                }))}
                value={tripForm.driver_employee_id}
                onChange={(val, opt) =>
                  setTripForm({
                    ...tripForm,
                    driver_employee_id: val,
                    driver_name: opt?.label || "",
                  })
                }
                placeholder="اختر السائق..."
                isAr={isAr}
                required
              />
            </Field>

            <Field label="عداد الانطلاق (كم)" required>
              <Input
                type="number"
                required
                value={tripForm.odometer_start}
                onChange={(e) =>
                  setTripForm({ ...tripForm, odometer_start: parseInt(e.target.value, 10) || 0 })
                }
                className="font-mono"
              />
            </Field>
          </div>

          <Field label="الغرض من المهمة" required>
            <SearchableSelect
              options={getReferenceOptions("trip_purpose", undefined, "id")}
              value={tripForm.purpose_id}
              onChange={(val, opt) =>
                setTripForm({ ...tripForm, purpose_id: val, purpose: opt?.label || "" })
              }
              placeholder="اختر غرض المهمة..."
              isAr={isAr}
              required
              onQuickCreate={(name) => quickCreateReference("trip_purpose", name, undefined, "id")}
            />
          </Field>

          <Field label="الوجهة" required>
            <Input
              type="text"
              required
              value={tripForm.destination}
              onChange={(e) => setTripForm({ ...tripForm, destination: e.target.value })}
            />
          </Field>

          <Field label="وقت الانطلاق" required>
            <Input
              type="datetime-local"
              required
              value={tripForm.start_time}
              onChange={(e) => setTripForm({ ...tripForm, start_time: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      {/* Drawer 3: Complete Trip */}
      <Drawer
        open={Boolean(selectedTripForComplete)}
        onClose={() => setSelectedTripForComplete(null)}
        title="إنهاء المهمة"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setSelectedTripForComplete(null)}>
              إلغاء
            </Button>
            <Button type="submit" form={COMPLETE_TRIP_FORM_ID} disabled={submitting}>
              {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>اعتماد العودة</span>
            </Button>
          </div>
        }
      >
        {selectedTripForComplete && (
          <form id={COMPLETE_TRIP_FORM_ID} onSubmit={handleCompleteTrip} className="space-y-4">
            <div className="bg-surface-muted p-3.5 rounded-card border border-line space-y-1.5 text-xs text-ink-soft">
              <div className="flex justify-between gap-2">
                <span>المركبة:</span>
                <span className="font-semibold text-ink">
                  {selectedTripForComplete.vehicle?.make_model} (
                  {selectedTripForComplete.vehicle?.plate_number})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>السائق:</span>
                <span className="font-semibold text-ink">{selectedTripForComplete.driver_name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>عداد الانطلاق:</span>
                <span className="font-mono font-bold text-ink tabular-nums">
                  {selectedTripForComplete.odometer_start.toLocaleString()} كم
                </span>
              </div>
            </div>

            <Field
              label="قراءة عداد العودة (كم)"
              required
              hint={`المسافة المقدرة: ${Math.max(
                0,
                completeTripForm.odometer_end - selectedTripForComplete.odometer_start
              ).toLocaleString()} كم`}
            >
              <Input
                type="number"
                required
                min={selectedTripForComplete.odometer_start}
                value={completeTripForm.odometer_end}
                onChange={(e) =>
                  setCompleteTripForm({
                    ...completeTripForm,
                    odometer_end: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="font-mono font-bold"
              />
            </Field>

            <Field label="وقت العودة" required>
              <Input
                type="datetime-local"
                required
                value={completeTripForm.end_time}
                onChange={(e) =>
                  setCompleteTripForm({ ...completeTripForm, end_time: e.target.value })
                }
              />
            </Field>

            <Field label="ملاحظات العودة">
              <Input
                type="text"
                value={completeTripForm.notes}
                onChange={(e) =>
                  setCompleteTripForm({ ...completeTripForm, notes: e.target.value })
                }
              />
            </Field>
          </form>
        )}
      </Drawer>

      {/* Drawer 4: Record Maintenance */}
      <Drawer
        open={isMaintenanceModalOpen}
        onClose={() => setIsMaintenanceModalOpen(false)}
        title="تسجيل فاتورة صيانة"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsMaintenanceModalOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" form={MAINTENANCE_FORM_ID} disabled={submitting}>
              {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>حفظ الفاتورة</span>
            </Button>
          </div>
        }
      >
        <form id={MAINTENANCE_FORM_ID} onSubmit={handleSaveMaintenance} className="space-y-4">
          <Field label="المركبة" required>
            <Select
              required
              value={maintenanceForm.vehicle_id}
              onChange={(e) => handleVehicleChangeInMaintenance(parseInt(e.target.value, 10))}
            >
              {data.vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.make_model} ({v.plate_number}) — {v.current_odometer.toLocaleString()} كم
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نوع الصيانة">
              <Select
                value={maintenanceForm.maintenance_type}
                onChange={(e) =>
                  setMaintenanceForm({
                    ...maintenanceForm,
                    maintenance_type: e.target.value as MaintenanceType,
                  })
                }
              >
                <option value="periodic">صيانة دورية</option>
                <option value="tires_oil">زيوت وإطارات</option>
                <option value="emergency">إصلاح طارئ</option>
                <option value="inspection">فحص دوري</option>
              </Select>
            </Field>

            <Field label="قيمة الفاتورة (ر.س)" required>
              <Input
                type="number"
                step="0.01"
                min={0}
                required
                value={maintenanceForm.cost}
                onChange={(e) =>
                  setMaintenanceForm({
                    ...maintenanceForm,
                    cost: parseFloat(e.target.value) || 0,
                  })
                }
                className="font-mono font-bold"
              />
            </Field>
          </div>

          <Field label="بيان الصيانة" required>
            <Input
              type="text"
              required
              value={maintenanceForm.description}
              onChange={(e) =>
                setMaintenanceForm({ ...maintenanceForm, description: e.target.value })
              }
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="الورشة / المركز" required>
              <SearchableSelect
                options={(master.suppliers.filter((s) => s.type === "workshop" || s.type === "both").length > 0
                  ? master.suppliers.filter((s) => s.type === "workshop" || s.type === "both")
                  : master.suppliers
                ).map((s) => ({
                  value: String(s.id),
                  label: s.name,
                  sublabel: s.city || undefined,
                }))}
                value={maintenanceForm.supplier_id}
                onChange={(val, opt) =>
                  setMaintenanceForm({
                    ...maintenanceForm,
                    supplier_id: val,
                    workshop_name: opt?.label || "",
                  })
                }
                placeholder="اختر الورشة أو أضف ورشة جديدة..."
                quickCreateLabel="مورد / ورشة جديدة"
                isAr={isAr}
                required
                onQuickCreate={async (name) => {
                  const res = await apiRequest<{ data?: { id: number; name: string } }>("/tenant/master-data/suppliers", {
                    method: "POST",
                    body: JSON.stringify({ name, type: "workshop" }),
                  });
                  if (res?.data) {
                    await reloadMaster();
                    return { value: String(res.data.id), label: res.data.name };
                  }
                  return null;
                }}
              />
            </Field>

            <Field label="رقم الفاتورة الضريبية">
              <Input
                type="text"
                value={maintenanceForm.invoice_number}
                onChange={(e) =>
                  setMaintenanceForm({ ...maintenanceForm, invoice_number: e.target.value })
                }
                className="font-mono"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="العداد عند الصيانة (كم)">
              <Input
                type="number"
                value={maintenanceForm.odometer_at_maintenance}
                onChange={(e) =>
                  setMaintenanceForm({
                    ...maintenanceForm,
                    odometer_at_maintenance: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="font-mono"
              />
            </Field>

            <Field label="تاريخ الصيانة" required>
              <Input
                type="date"
                required
                value={maintenanceForm.maintenance_date}
                onChange={(e) =>
                  setMaintenanceForm({ ...maintenanceForm, maintenance_date: e.target.value })
                }
              />
            </Field>
          </div>
        </form>
      </Drawer>

      {/* Drawer 5: Printable Work Order / Official Dispatch & Maintenance Doc */}
      <Drawer
        open={Boolean(selectedRecordForPrint)}
        onClose={() => setSelectedRecordForPrint(null)}
        title={
          selectedRecordForPrint?.type === "trip"
            ? "أمر حركة رسمي"
            : "سند صيانة رسمي"
        }
        className="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2 print:hidden">
            <Button variant="secondary" onClick={() => setSelectedRecordForPrint(null)}>
              إغلاق
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>طباعة المستند</span>
            </Button>
          </div>
        }
      >
        {selectedRecordForPrint && (
          <div className="space-y-6 text-start" dir="rtl">
            {/* Official Header */}
            <div className="flex items-center justify-between border-b-2 border-ink pb-4">
              <div>
                <h2 className="text-lg font-bold text-ink">منصة يُمنان</h2>
                <p className="text-xs text-ink-muted mt-1">
                  إدارة الخدمات المساندة — وحدة الحركة والأسطول
                </p>
              </div>
              <div className="w-16 h-16 rounded-card border border-line-strong p-1 flex items-center justify-center bg-surface-muted">
                <QrCode className="w-12 h-12 text-ink" />
              </div>
            </div>

            {/* Title & Document Info */}
            <div className="text-center py-2.5 bg-surface-muted rounded-card border border-line">
              <h3 className="text-sm font-bold text-ink">
                {selectedRecordForPrint.type === "trip"
                  ? `أمر حركة رسمي رقم: #TRIP-${String(selectedRecordForPrint.trip?.id).padStart(4, "0")}`
                  : `سند صيانة رسمي رقم: #MAINT-${String(selectedRecordForPrint.maintenance?.id).padStart(4, "0")}`}
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                تاريخ الإصدار: {formatRiyadhGregorian()}
              </p>
            </div>

            {/* Trip Details */}
            {selectedRecordForPrint.type === "trip" && selectedRecordForPrint.trip && (
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-4 bg-surface-muted/60 p-4 rounded-card border border-line">
                  <div>
                    <span className="text-xs text-ink-muted block">المركبة:</span>
                    <span className="font-bold text-ink">
                      {selectedRecordForPrint.trip.vehicle?.make_model}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-ink-muted block">رقم اللوحة:</span>
                    <span className="font-mono font-bold text-ink">
                      {selectedRecordForPrint.trip.vehicle?.plate_number}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-ink-muted block">السائق المكلّف:</span>
                    <span className="font-bold text-ink">
                      {selectedRecordForPrint.trip.driver_name}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-ink-muted block">عداد الانطلاق:</span>
                    <span className="font-mono font-bold text-ink tabular-nums">
                      {selectedRecordForPrint.trip.odometer_start.toLocaleString()} كم
                    </span>
                  </div>
                </div>

                <div className="border border-line p-4 rounded-card space-y-2.5">
                  <div>
                    <span className="text-xs text-ink-muted block">الغرض من المهمة:</span>
                    <span className="font-semibold text-ink">
                      {selectedRecordForPrint.trip.purpose}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-ink-muted block">الوجهة:</span>
                    <span className="text-ink-soft">{selectedRecordForPrint.trip.destination}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-2.5 border-t border-line">
                    <div>
                      <span className="text-xs text-ink-muted block">وقت الانطلاق:</span>
                      <span className="text-ink-soft font-mono tabular-nums">
                        {formatArabicDateTime(selectedRecordForPrint.trip.start_time)}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-ink-muted block">العداد النهائي:</span>
                      <span className="text-ink-soft font-mono tabular-nums">
                        {selectedRecordForPrint.trip.odometer_end
                          ? `${selectedRecordForPrint.trip.odometer_end.toLocaleString()} كم (${selectedRecordForPrint.trip.distance_km} كم)`
                          : "في الميدان"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Maintenance Details */}
            {selectedRecordForPrint.type === "maintenance" &&
              selectedRecordForPrint.maintenance && (
                <div className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 gap-4 bg-surface-muted/60 p-4 rounded-card border border-line">
                    <div>
                      <span className="text-xs text-ink-muted block">المركبة:</span>
                      <span className="font-bold text-ink">
                        {selectedRecordForPrint.maintenance.vehicle?.make_model}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-ink-muted block">رقم اللوحة:</span>
                      <span className="font-mono font-bold text-ink">
                        {selectedRecordForPrint.maintenance.vehicle?.plate_number}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-ink-muted block">الورشة / المركز:</span>
                      <span className="font-bold text-ink">
                        {selectedRecordForPrint.maintenance.workshop_name}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-ink-muted block">رقم الفاتورة الضريبية:</span>
                      <span className="font-mono font-bold text-ink">
                        {selectedRecordForPrint.maintenance.invoice_number || "غير مدون"}
                      </span>
                    </div>
                  </div>

                  <div className="border border-line p-4 rounded-card space-y-2.5">
                    <div>
                      <span className="text-xs text-ink-muted block">بيان الصيانة:</span>
                      <span className="font-semibold text-ink">
                        {selectedRecordForPrint.maintenance.description}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-2.5 border-t border-line">
                      <div>
                        <span className="text-xs text-ink-muted block">العداد عند الصيانة:</span>
                        <span className="text-ink-soft font-mono tabular-nums">
                          {selectedRecordForPrint.maintenance.odometer_at_maintenance?.toLocaleString() ||
                            "-"}{" "}
                          كم
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-ink-muted block">التكلفة المعتمدة:</span>
                        <span className="text-success font-mono font-bold text-base tabular-nums">
                          {Number(selectedRecordForPrint.maintenance.cost).toLocaleString()} ر.س
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            {/* Signatures Footer */}
            <div className="pt-8 grid grid-cols-3 gap-4 text-center text-xs text-ink-soft border-t border-line">
              <div>
                <div className="font-bold mb-8">السائق / المستلم</div>
                <div className="border-b border-dashed border-line-strong w-28 mx-auto" />
                <div className="text-2xs text-ink-muted mt-1">التوقيع والتاريخ</div>
              </div>
              <div>
                <div className="font-bold mb-8">مشرف الأسطول</div>
                <div className="border-b border-dashed border-line-strong w-28 mx-auto" />
                <div className="text-2xs text-ink-muted mt-1">التوقيع والاعتماد</div>
              </div>
              <div>
                <div className="font-bold mb-8">الختم الرسمي</div>
                <div className="w-20 h-20 rounded-full border-2 border-dashed border-line-strong mx-auto flex items-center justify-center text-2xs text-ink-muted">
                  ختم الاعتماد
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
