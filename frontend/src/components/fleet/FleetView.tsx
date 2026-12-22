"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
import {
  Download,
  Car,
  Wrench,
  Navigation,
  Plus,
  Search,
  RefreshCw,
  X,
  AlertTriangle,
  CheckCircle,
  Clock,
  Calendar,
  FileText,
  Printer,
  QrCode,
  Building,
  Gauge,
  Pencil,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  SlidersHorizontal,
  Fuel,
  ExternalLink,
} from "lucide-react";

interface Vehicle {
  id: number;
  plate_number: string;
  vehicle_type: "sedan" | "van" | "bus" | "truck" | "suv";
  make_model: string;
  year: number | null;
  vin_number: string | null;
  driver_name: string | null;
  current_odometer: number;
  registration_expiry: string | null;
  insurance_expiry: string | null;
  inspection_expiry: string | null;
  status: "available" | "on_mission" | "maintenance" | "out_of_service";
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
  status: "in_progress" | "completed" | "cancelled";
  notes: string | null;
  created_at: string;
}

interface VehicleMaintenance {
  id: number;
  vehicle_id: number;
  vehicle?: Vehicle;
  maintenance_type: "periodic" | "emergency" | "inspection" | "tires_oil";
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
  metrics: FleetMetrics;
}

export function FleetView() {
  const { t, locale } = useLanguage();
  const isRtl = locale === "ar";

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

  const [activeTab, setActiveTab] = useState<"vehicles" | "trips" | "maintenance">("vehicles");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Modals state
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
    vehicle_type: "sedan" as "sedan" | "van" | "bus" | "truck" | "suv",
    make_model: "",
    year: new Date().getFullYear(),
    vin_number: "",
    driver_name: "",
    current_odometer: 0,
    registration_expiry: "",
    insurance_expiry: "",
    inspection_expiry: "",
    status: "available" as "available" | "on_mission" | "maintenance" | "out_of_service",
    notes: "",
  });

  const [tripForm, setTripForm] = useState({
    vehicle_id: 0,
    driver_name: "",
    purpose: "",
    destination: "",
    odometer_start: 0,
    start_time: new Date().toISOString().slice(0, 16),
    notes: "",
  });

  const [completeTripForm, setCompleteTripForm] = useState({
    odometer_end: 0,
    end_time: new Date().toISOString().slice(0, 16),
    notes: "",
  });

  const [maintenanceForm, setMaintenanceForm] = useState({
    vehicle_id: 0,
    maintenance_type: "periodic" as "periodic" | "emergency" | "inspection" | "tires_oil",
    description: "",
    workshop_name: "",
    invoice_number: "",
    cost: 0,
    odometer_at_maintenance: 0,
    maintenance_date: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const fetchFleetData = async () => {
    try {
      setLoading(true);
      const res = await apiRequest<any>("/tenant/fleet");
      const payload = res?.data ?? res ?? {};
      const m = payload.metrics || {};
      setData({
        vehicles: Array.isArray(payload.vehicles) ? payload.vehicles : [],
        trips: Array.isArray(payload.trips) ? payload.trips : [],
        maintenances: Array.isArray(payload.maintenances) ? payload.maintenances : [],
        metrics: {
          total_vehicles: m.total_vehicles ?? 0,
          available_vehicles: m.available_vehicles ?? m.available_count ?? 0,
          on_mission_vehicles: m.on_mission_vehicles ?? m.on_mission_count ?? 0,
          maintenance_vehicles: m.maintenance_vehicles ?? m.maintenance_count ?? 0,
          expiring_documents_count: m.expiring_documents_count ?? 0,
          total_maintenance_cost: m.total_maintenance_cost ?? 0,
        },
      });
    } catch (err) {
      console.error("Failed to fetch fleet data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFleetData();
  }, []);

  // Helper check for expiring documents within 30 days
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

  // Handlers for Vehicle Modal
  const openAddVehicleModal = () => {
    setEditingVehicle(null);
    setVehicleForm({
      plate_number: "",
      vehicle_type: "van",
      make_model: "",
      year: new Date().getFullYear(),
      vin_number: "",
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
    setVehicleForm({
      plate_number: veh.plate_number,
      vehicle_type: veh.vehicle_type,
      make_model: veh.make_model,
      year: veh.year || new Date().getFullYear(),
      vin_number: veh.vin_number || "",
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
      if (editingVehicle) {
        await apiRequest(`/tenant/fleet/vehicles/${editingVehicle.id}`, {
          method: "PUT",
          body: JSON.stringify(vehicleForm),
        });
      } else {
        await apiRequest("/tenant/fleet/vehicles", {
          method: "POST",
          body: JSON.stringify(vehicleForm),
        });
      }
      setIsVehicleModalOpen(false);
      await fetchFleetData();
    } catch (err) {
      console.error("Failed to save vehicle", err);
      alert(t("common.save_failed") || "حدث خطأ أثناء حفظ المركبة");
    } finally {
      setSubmitting(false);
    }
  };

  // Handlers for Trip Modal
  const openDispatchTripModal = (preselectedVehicleId?: number) => {
    const selectedVeh = data.vehicles.find((v) => v.id === preselectedVehicleId) || data.vehicles.find((v) => v.status === "available");
    setTripForm({
      vehicle_id: selectedVeh ? selectedVeh.id : (data.vehicles[0]?.id || 0),
      driver_name: selectedVeh?.driver_name || "",
      purpose: "",
      destination: "",
      odometer_start: selectedVeh ? selectedVeh.current_odometer : 0,
      start_time: new Date().toISOString().slice(0, 16),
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
      alert("الرجاء اختيار المركبة");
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
    } catch (err) {
      console.error("Failed to dispatch trip", err);
      alert("فشل إصدار أمر الحركة");
    } finally {
      setSubmitting(false);
    }
  };

  // Complete Trip Handlers
  const openCompleteTripModal = (trip: VehicleTrip) => {
    setSelectedTripForComplete(trip);
    setCompleteTripForm({
      odometer_end: trip.odometer_start + 15,
      end_time: new Date().toISOString().slice(0, 16),
      notes: "",
    });
  };

  const handleCompleteTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTripForComplete) return;
    if (completeTripForm.odometer_end < selectedTripForComplete.odometer_start) {
      alert("قراءة عداد العودة لا يمكن أن تكون أقل من قراءة الانطلاق");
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
    } catch (err) {
      console.error("Failed to complete trip", err);
      alert("حدث خطأ أثناء إنهاء المهمة");
    } finally {
      setSubmitting(false);
    }
  };

  // Maintenance Handlers
  const openMaintenanceModal = (preselectedVehicleId?: number) => {
    const selectedVeh = data.vehicles.find((v) => v.id === preselectedVehicleId) || data.vehicles[0];
    setMaintenanceForm({
      vehicle_id: selectedVeh ? selectedVeh.id : 0,
      maintenance_type: "periodic",
      description: "",
      workshop_name: "",
      invoice_number: "",
      cost: 0,
      odometer_at_maintenance: selectedVeh ? selectedVeh.current_odometer : 0,
      maintenance_date: new Date().toISOString().slice(0, 10),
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
      alert("الرجاء تحديد المركبة");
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
    } catch (err) {
      console.error("Failed to record maintenance", err);
      alert("حدث خطأ أثناء حفظ فاتورة الصيانة");
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered Lists
  const filteredVehicles = data.vehicles.filter((v) => {
    const matchSearch =
      v.plate_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.make_model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.driver_name && v.driver_name.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchStatus = statusFilter === "all" || v.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const filteredTrips = data.trips.filter((t) => {
    const matchSearch =
      t.driver_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.purpose.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.destination.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.vehicle && t.vehicle.plate_number.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchStatus = statusFilter === "all" || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const filteredMaintenances = data.maintenances.filter((m) => {
    const matchSearch =
      m.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.workshop_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.invoice_number && m.invoice_number.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (m.vehicle && m.vehicle.plate_number.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchStatus = statusFilter === "all" || m.maintenance_type === statusFilter;
    return matchSearch && matchStatus;
  });

  const getVehicleTypeLabel = (type: string) => {
    switch (type) {
      case "sedan":
        return t("fleet.type_sedan") || "سيارة صغيرة";
      case "van":
        return t("fleet.type_van") || "فان ميداني";
      case "bus":
        return t("fleet.type_bus") || "حافلة نقل";
      case "truck":
        return t("fleet.type_truck") || "شاحنة نقل سلال";
      case "suv":
        return t("fleet.type_suv") || "دفع رباعي";
      default:
        return type;
    }
  };

  const getMaintenanceTypeLabel = (type: string) => {
    switch (type) {
      case "periodic":
        return t("fleet.maint_periodic") || "صيانة دورية";
      case "emergency":
        return t("fleet.maint_emergency") || "إصلاح طارئ";
      case "inspection":
        return t("fleet.maint_inspection") || "فحص دوري";
      case "tires_oil":
        return t("fleet.maint_tires_oil") || "زيوت وإطارات";
      default:
        return type;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Car className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-zinc-900">{t("fleet.title") || "إدارة الحركة والصيانة والأسطول"}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                  {data.metrics.total_vehicles} مركبات
                </span>
              </div>
              <p className="text-sm text-zinc-500 mt-0.5">
                {t("fleet.subtitle") || "إدارة أسطول المركبات، أوامر الحركة والمهمات الميدانية، ومتابعة وثائق التأمين والصيانة الدورية"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => fetchFleetData()}
              className="p-2.5 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 transition-colors"
              title={t("common.refresh")}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-600" : ""}`} />
            </button>

            <button
              onClick={() => {
                if (activeTab === "vehicles") {
                  const headers = ["رقم اللوحة", "النوع", "الموديل", "سنة الصنع", "السائق", "العداد (كم)", "الاستمارة", "التأمين", "الحالة"];
                  const rows = filteredVehicles.map((v) => [v.plate_number, v.vehicle_type, v.make_model, v.year, v.driver_name, v.current_odometer, v.registration_expiry, v.insurance_expiry, v.status]);
                  exportToCsv("أسطول_مركبات_يمنان", headers, rows);
                } else if (activeTab === "trips") {
                  const headers = ["رقم الأمر", "المركبة", "السائق", "الغرض", "الوجهة", "عداد الانطلاق", "عداد العودة", "المسافة (كم)", "الحالة"];
                  const rows = filteredTrips.map((tr) => [`#TRIP-${tr.id}`, tr.vehicle?.plate_number, tr.driver_name, tr.purpose, tr.destination, tr.odometer_start, tr.odometer_end, tr.distance_km, tr.status]);
                  exportToCsv("أوامر_حركة_الأسطول_يمنان", headers, rows);
                } else {
                  const headers = ["المركبة", "نوع الصيانة", "البيان", "الورشة", "الفاتورة", "التكلفة (ر.س)", "التاريخ"];
                  const rows = filteredMaintenances.map((m) => [m.vehicle?.plate_number, m.maintenance_type, m.description, m.workshop_name, m.invoice_number, m.cost, m.maintenance_date]);
                  exportToCsv("فواتير_صيانة_الأسطول_يمنان", headers, rows);
                }
              }}
              className="px-3 py-2 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 transition-colors text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
              title="تصدير إلى Excel"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span className="hidden sm:inline">تصدير Excel</span>
            </button>

            <button
              onClick={() => openDispatchTripModal()}
              className="px-3.5 py-2 rounded-xl bg-amber-500 text-white font-medium hover:bg-amber-600 transition-colors text-sm flex items-center gap-1.5 shadow-sm shadow-amber-500/10"
            >
              <Navigation className="w-4 h-4" />
              <span>{t("fleet.dispatch_trip") || "أمر حركة / مهمة"}</span>
            </button>

            <button
              onClick={() => openMaintenanceModal()}
              className="px-3.5 py-2 rounded-xl bg-zinc-800 text-white font-medium hover:bg-zinc-900 transition-colors text-sm flex items-center gap-1.5 shadow-sm"
            >
              <Wrench className="w-4 h-4" />
              <span>{t("fleet.record_maintenance") || "فاتورة صيانة"}</span>
            </button>

            <button
              onClick={openAddVehicleModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition-colors text-sm flex items-center gap-1.5 shadow-sm shadow-emerald-600/10"
            >
              <Plus className="w-4 h-4" />
              <span>{t("fleet.add_vehicle") || "إضافة مركبة"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Card 1: Total Fleet */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">{t("fleet.metric_total_vehicles") || "إجمالي الأسطول"}</span>
            <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center">
              <Car className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900">{data.metrics.total_vehicles}</div>
          <p className="text-[11px] text-zinc-400 mt-1">مركبة مسجلة رسمياً</p>
        </div>

        {/* Card 2: Ready at HQ */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-600">{t("fleet.metric_available") || "جاهزة بالمقر"}</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{data.metrics.available_vehicles}</div>
          <p className="text-[11px] text-emerald-600/80 mt-1">متاحة للإسناد الفوري</p>
        </div>

        {/* Card 3: On Mission */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-amber-600">{t("fleet.metric_on_mission") || "في مهمة ميدانية"}</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Navigation className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{data.metrics.on_mission_vehicles}</div>
          <p className="text-[11px] text-amber-600/80 mt-1">بأوامر حركة جارية</p>
        </div>

        {/* Card 4: Under Maintenance */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-purple-600">{t("fleet.metric_maintenance") || "قيد الصيانة"}</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-700">{data.metrics.maintenance_vehicles}</div>
          <p className="text-[11px] text-purple-600/80 mt-1">بمراكز الصيانة والورش</p>
        </div>

        {/* Card 5: Expiring Docs Alert */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-rose-600">{t("fleet.metric_expiring_docs") || "وثائق قاربت الانتهاء"}</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">{data.metrics.expiring_documents_count}</div>
          <p className="text-[11px] text-rose-600/80 mt-1">خلال 30 يوماً القادمة</p>
        </div>

        {/* Card 6: Total Maintenance Cost */}
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-blue-600">{t("fleet.metric_maintenance_cost") || "تكاليف الصيانة"}</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold text-blue-700">
            {Number(data.metrics.total_maintenance_cost).toLocaleString()}
            <span className="text-xs font-normal text-zinc-500 mr-1"> ر.س</span>
          </div>
          <p className="text-[11px] text-blue-600/80 mt-1">إجمالي الفواتير المعتمدة</p>
        </div>
      </div>

      {/* Tabs & Filters Navigation */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-1.5 p-1 bg-zinc-100 rounded-xl">
            <button
              onClick={() => {
                setActiveTab("vehicles");
                setStatusFilter("all");
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
                activeTab === "vehicles" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Car className="w-4 h-4" />
              <span>{t("fleet.tab_vehicles") || "أسطول المركبات"}</span>
              <span className="px-1.5 py-0.5 text-xs rounded-md bg-zinc-200 text-zinc-700">{data.vehicles.length}</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("trips");
                setStatusFilter("all");
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
                activeTab === "trips" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Navigation className="w-4 h-4" />
              <span>{t("fleet.tab_trips") || "أوامر الحركة والمهمات"}</span>
              <span className="px-1.5 py-0.5 text-xs rounded-md bg-zinc-200 text-zinc-700">{data.trips.length}</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("maintenance");
                setStatusFilter("all");
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
                activeTab === "maintenance" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Wrench className="w-4 h-4" />
              <span>{t("fleet.tab_maintenance") || "سجلات وفواتير الصيانة"}</span>
              <span className="px-1.5 py-0.5 text-xs rounded-md bg-zinc-200 text-zinc-700">{data.maintenances.length}</span>
            </button>
          </div>

          {/* Search bar */}
          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("common.search") || "بحث سريع..."}
                className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-zinc-50/50"
              />
            </div>
          </div>
        </div>

        {/* Tab 1: Vehicles Directory Table */}
        {activeTab === "vehicles" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200/80 text-zinc-600 font-medium">
                  <th className="py-3 px-4">{t("fleet.plate_number") || "رقم اللوحة"}</th>
                  <th className="py-3 px-4">{t("fleet.make_model") || "المركبة والموديل"}</th>
                  <th className="py-3 px-4">{t("fleet.driver_name") || "السائق / العهدة"}</th>
                  <th className="py-3 px-4">{t("fleet.current_odometer") || "العداد الحالي"}</th>
                  <th className="py-3 px-4">صلاحية الوثائق</th>
                  <th className="py-3 px-4">{t("common.status") || "الحالة"}</th>
                  <th className="py-3 px-4 text-center">{t("common.actions") || "إجراءات"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredVehicles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-400">
                      {loading ? t("common.loading") : "لا توجد مركبات مسجلة مطابقة للبحث"}
                    </td>
                  </tr>
                ) : (
                  filteredVehicles.map((veh) => {
                    const regExpiring = isExpiringSoon(veh.registration_expiry);
                    const insExpiring = isExpiringSoon(veh.insurance_expiry);
                    const inspExpiring = isExpiringSoon(veh.inspection_expiry);

                    return (
                      <tr key={veh.id} className="hover:bg-zinc-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-zinc-900">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-1 rounded-md bg-zinc-100 border border-zinc-300 tracking-wider">
                              {veh.plate_number}
                            </span>
                            <span className="text-xs text-zinc-400 font-sans">{getVehicleTypeLabel(veh.vehicle_type)}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-zinc-900">{veh.make_model}</div>
                          <div className="text-xs text-zinc-400">سنة الصنع: {veh.year || "-"}</div>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-700">
                          {veh.driver_name ? (
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                              <span>{veh.driver_name}</span>
                            </div>
                          ) : (
                            <span className="text-zinc-400">غير مسند</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-zinc-900">
                          <span className="font-bold">{veh.current_odometer.toLocaleString()}</span>
                          <span className="text-xs text-zinc-500 mr-1">كم</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-1 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-zinc-500">استمارة:</span>
                              <span className={`font-mono ${regExpiring ? "text-rose-600 font-bold" : "text-zinc-700"}`}>
                                {veh.registration_expiry || "غير مسجل"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-zinc-500">تأمين:</span>
                              <span className={`font-mono ${insExpiring ? "text-amber-600 font-bold" : "text-zinc-700"}`}>
                                {veh.insurance_expiry || "غير مسجل"}
                              </span>
                            </div>
                            {(regExpiring || insExpiring || inspExpiring) && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded font-medium">
                                <AlertTriangle className="w-3 h-3" />
                                <span>تجديد قريب</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          {veh.status === "available" && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 inline-flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" />
                              <span>متاحة بالمقر</span>
                            </span>
                          )}
                          {veh.status === "on_mission" && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 inline-flex items-center gap-1">
                              <Navigation className="w-3 h-3" />
                              <span>في مهمة ميدانية</span>
                            </span>
                          )}
                          {veh.status === "maintenance" && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/60 inline-flex items-center gap-1">
                              <Wrench className="w-3 h-3" />
                              <span>قيد الصيانة</span>
                            </span>
                          )}
                          {veh.status === "out_of_service" && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-600 inline-flex items-center gap-1">
                              <span>خارج الخدمة</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {veh.status === "available" && (
                              <button
                                onClick={() => openDispatchTripModal(veh.id)}
                                className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                title="إصدار أمر حركة"
                              >
                                <Navigation className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => openMaintenanceModal(veh.id)}
                              className="p-1.5 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                              title="تسجيل صيانة"
                            >
                              <Wrench className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openEditVehicleModal(veh)}
                              className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors"
                              title="تعديل"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Trips & Missions Table */}
        {activeTab === "trips" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200/80 text-zinc-600 font-medium">
                  <th className="py-3 px-4">رقم الأمر</th>
                  <th className="py-3 px-4">المركبة والسائق</th>
                  <th className="py-3 px-4">الغرض والوجهة</th>
                  <th className="py-3 px-4">عداد البداية / النهاية</th>
                  <th className="py-3 px-4">المسافة (كم)</th>
                  <th className="py-3 px-4">التوقيت</th>
                  <th className="py-3 px-4">{t("common.status") || "الحالة"}</th>
                  <th className="py-3 px-4 text-center">{t("common.actions") || "إجراءات"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredTrips.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-zinc-400">
                      {loading ? t("common.loading") : "لا توجد أوامر حركة مطابقة للبحث"}
                    </td>
                  </tr>
                ) : (
                  filteredTrips.map((trip) => (
                    <tr key={trip.id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-zinc-700">
                        #TRIP-{String(trip.id).padStart(4, "0")}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-zinc-900">{trip.driver_name}</div>
                        <div className="text-xs text-zinc-500 font-mono">
                          {trip.vehicle?.make_model} ({trip.vehicle?.plate_number})
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-medium text-zinc-900">{trip.purpose}</div>
                        <div className="text-xs text-zinc-500 flex items-center gap-1">
                          <Navigation className="w-3 h-3 text-zinc-400" />
                          <span>{trip.destination}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-800">
                        <div>انطلاق: {trip.odometer_start.toLocaleString()} كم</div>
                        {trip.odometer_end ? (
                          <div className="text-emerald-700 font-semibold">عودة: {trip.odometer_end.toLocaleString()} كم</div>
                        ) : (
                          <div className="text-xs text-amber-600">في الميدان...</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-zinc-900">
                        {trip.distance_km ? `${trip.distance_km.toLocaleString()} كم` : "-"}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-600">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          <span>{trip.start_time.replace("T", " ")}</span>
                        </div>
                        {trip.end_time && <div className="text-zinc-400 mt-0.5">العودة: {trip.end_time.replace("T", " ")}</div>}
                      </td>
                      <td className="py-3.5 px-4">
                        {trip.status === "in_progress" && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
                            <Navigation className="w-3 h-3" />
                            <span>جارية في الميدان</span>
                          </span>
                        )}
                        {trip.status === "completed" && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" />
                            <span>مكتملة ومغلقة</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {trip.status === "in_progress" && (
                            <button
                              onClick={() => openCompleteTripModal(trip)}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors shadow-sm"
                            >
                              إنهاء وتسجيل العداد
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedRecordForPrint({ type: "trip", trip })}
                            className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors"
                            title="طباعة أمر الحركة"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: Maintenance & Repairs Table */}
        {activeTab === "maintenance" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200/80 text-zinc-600 font-medium">
                  <th className="py-3 px-4">المركبة</th>
                  <th className="py-3 px-4">نوع الصيانة وبيان الإصلاح</th>
                  <th className="py-3 px-4">الورشة / المركز</th>
                  <th className="py-3 px-4">رقم الفاتورة الضريبية</th>
                  <th className="py-3 px-4">العداد عند الصيانة</th>
                  <th className="py-3 px-4">التاريخ والتكلفة</th>
                  <th className="py-3 px-4 text-center">{t("common.actions") || "إجراءات"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredMaintenances.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-400">
                      {loading ? t("common.loading") : "لا توجد سجلات صيانة مسجلة"}
                    </td>
                  </tr>
                ) : (
                  filteredMaintenances.map((m) => (
                    <tr key={m.id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-zinc-900">{m.vehicle?.make_model}</div>
                        <div className="text-xs font-mono text-zinc-500">{m.vehicle?.plate_number}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            {getMaintenanceTypeLabel(m.maintenance_type)}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 mt-1">{m.description}</p>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-800 font-medium">{m.workshop_name}</td>
                      <td className="py-3.5 px-4 font-mono text-zinc-600">
                        {m.invoice_number ? (
                          <span className="px-2 py-0.5 bg-zinc-100 rounded text-xs border border-zinc-200">
                            {m.invoice_number}
                          </span>
                        ) : (
                          <span className="text-zinc-400 text-xs">غير محدد</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-700">
                        {m.odometer_at_maintenance ? `${m.odometer_at_maintenance.toLocaleString()} كم` : "-"}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-emerald-700 font-mono">
                          {Number(m.cost).toLocaleString()} ر.س
                        </div>
                        <div className="text-xs text-zinc-400">{m.maintenance_date}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => setSelectedRecordForPrint({ type: "maintenance", maintenance: m })}
                          className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors"
                          title="طباعة سند الصيانة"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal 1: Add / Edit Vehicle */}
      {isVehicleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-2xl border border-zinc-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Car className="w-4 h-4" />
                </div>
                <h3 className="text-lg font-bold text-zinc-900">
                  {editingVehicle ? "تعديل بيانات المركبة" : "إضافة مركبة جديدة للأسطول"}
                </h3>
              </div>
              <button
                onClick={() => setIsVehicleModalOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-600 rounded-lg hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    رقم اللوحة <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: أ ب ج 1234"
                    value={vehicleForm.plate_number}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, plate_number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">نوع المركبة</label>
                  <select
                    value={vehicleForm.vehicle_type}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        vehicle_type: e.target.value as "sedan" | "van" | "bus" | "truck" | "suv",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="van">فان ميداني / بحث اجتماعي</option>
                    <option value="truck">شاحنة توزيع سلال ومعونات</option>
                    <option value="bus">حافلة نقل أيتام وأنشطة</option>
                    <option value="sedan">سيارة سيدان إدارية</option>
                    <option value="suv">سيارة دفع رباعي (SUV)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    النوع والموديل <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: تويوتا هايس أو هيونداي ستاريا"
                    value={vehicleForm.make_model}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, make_model: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">سنة الصنع</label>
                  <input
                    type="number"
                    min="2000"
                    max="2030"
                    value={vehicleForm.year}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) || 2024 })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">السائق المسند / أمين العهدة</label>
                  <input
                    type="text"
                    placeholder="اسم السائق الرسمي أو الموظف"
                    value={vehicleForm.driver_name}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driver_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">قراءة العداد الحالية (كم)</label>
                  <input
                    type="number"
                    min="0"
                    value={vehicleForm.current_odometer}
                    onChange={(e) =>
                      setVehicleForm({ ...vehicleForm, current_odometer: parseInt(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">تاريخ انتهاء الاستمارة</label>
                  <input
                    type="date"
                    value={vehicleForm.registration_expiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, registration_expiry: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">تاريخ انتهاء التأمين</label>
                  <input
                    type="date"
                    value={vehicleForm.insurance_expiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, insurance_expiry: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">تاريخ الفحص الدوري</label>
                  <input
                    type="date"
                    value={vehicleForm.inspection_expiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, inspection_expiry: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">حالة المركبة التشغيلية</label>
                  <select
                    value={vehicleForm.status}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        status: e.target.value as "available" | "on_mission" | "maintenance" | "out_of_service",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="available">متاحة بالمقر (جاهزة)</option>
                    <option value="on_mission">في مهمة ميدانية</option>
                    <option value="maintenance">قيد الصيانة بالورشة</option>
                    <option value="out_of_service">خارج الخدمة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">رقم الهيكل (VIN) - اختياري</label>
                <input
                  type="text"
                  placeholder="رقم الهيكل المسجل في الاستمارة"
                  value={vehicleForm.vin_number}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, vin_number: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsVehicleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 text-sm font-medium"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition-colors text-sm shadow-sm flex items-center gap-1.5"
                >
                  {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>{editingVehicle ? "حفظ التعديلات" : "إضافة المركبة"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Dispatch Trip Order */}
      {isTripModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg border border-zinc-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Navigation className="w-4 h-4" />
                </div>
                <h3 className="text-lg font-bold text-zinc-900">إصدار أمر حركة / مهمة ميدانية</h3>
              </div>
              <button
                onClick={() => setIsTripModalOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-600 rounded-lg hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDispatchTrip} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  اختيار المركبة <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={tripForm.vehicle_id}
                  onChange={(e) => handleVehicleChangeInTrip(parseInt(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  {data.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.make_model} ({v.plate_number}) - عداد: {v.current_odometer.toLocaleString()} كم [
                      {v.status === "available" ? "جاهزة" : v.status}
                      ]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    اسم السائق المكلّف <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="اسم السائق أو الباحث"
                    value={tripForm.driver_name}
                    onChange={(e) => setTripForm({ ...tripForm, driver_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">عداد الانطلاق (كم)</label>
                  <input
                    type="number"
                    required
                    value={tripForm.odometer_start}
                    onChange={(e) => setTripForm({ ...tripForm, odometer_start: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  الغرض من المهمة <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: بحث ميداني للأسر المستفيدة، توزيع سلال غذائية، نقل أيتام"
                  value={tripForm.purpose}
                  onChange={(e) => setTripForm({ ...tripForm, purpose: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  الوجهة وخط السير <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحياء شرق الرياض، مقر الجمعية، مستودع الإسناد"
                  value={tripForm.destination}
                  onChange={(e) => setTripForm({ ...tripForm, destination: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">وقت وتاريخ الانطلاق</label>
                <input
                  type="datetime-local"
                  required
                  value={tripForm.start_time}
                  onChange={(e) => setTripForm({ ...tripForm, start_time: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsTripModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 text-sm font-medium"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-amber-500 text-white font-medium hover:bg-amber-600 transition-colors text-sm shadow-sm flex items-center gap-1.5"
                >
                  {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>إصدار أمر الحركة والانطلاق</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Complete Trip (Return & Odometer) */}
      {selectedTripForComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md border border-zinc-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle className="w-4 h-4" />
                </div>
                <h3 className="text-lg font-bold text-zinc-900">إنهاء المهمة الميدانية</h3>
              </div>
              <button
                onClick={() => setSelectedTripForComplete(null)}
                className="p-1.5 text-zinc-400 hover:text-zinc-600 rounded-lg hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCompleteTrip} className="p-6 space-y-4">
              <div className="bg-zinc-50 p-3.5 rounded-xl border border-zinc-200/80 space-y-1.5 text-xs text-zinc-600">
                <div className="flex justify-between">
                  <span>المركبة:</span>
                  <span className="font-semibold text-zinc-900">
                    {selectedTripForComplete.vehicle?.make_model} ({selectedTripForComplete.vehicle?.plate_number})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>السائق:</span>
                  <span className="font-semibold text-zinc-900">{selectedTripForComplete.driver_name}</span>
                </div>
                <div className="flex justify-between">
                  <span>عداد الانطلاق:</span>
                  <span className="font-mono font-bold text-zinc-900">
                    {selectedTripForComplete.odometer_start.toLocaleString()} كم
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  قراءة عداد العودة (كم) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={selectedTripForComplete.odometer_start}
                  value={completeTripForm.odometer_end}
                  onChange={(e) =>
                    setCompleteTripForm({ ...completeTripForm, odometer_end: parseInt(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono text-base font-bold"
                />
                <div className="text-xs text-emerald-700 mt-1 font-medium">
                  المسافة المقطوعة المقدرة:{" "}
                  {Math.max(0, completeTripForm.odometer_end - selectedTripForComplete.odometer_start).toLocaleString()} كم
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">وقت وتاريخ العودة</label>
                <input
                  type="datetime-local"
                  required
                  value={completeTripForm.end_time}
                  onChange={(e) => setCompleteTripForm({ ...completeTripForm, end_time: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">ملاحظات العودة وحالة المركبة</label>
                <input
                  type="text"
                  placeholder="أي ملاحظات حول سلامة المركبة أو الوقود"
                  value={completeTripForm.notes}
                  onChange={(e) => setCompleteTripForm({ ...completeTripForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setSelectedTripForComplete(null)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 text-sm font-medium"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition-colors text-sm shadow-sm flex items-center gap-1.5"
                >
                  {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>اعتماد العودة وتحديث العداد</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Record Maintenance */}
      {isMaintenanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg border border-zinc-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Wrench className="w-4 h-4" />
                </div>
                <h3 className="text-lg font-bold text-zinc-900">تسجيل فاتورة صيانة / إصلاح</h3>
              </div>
              <button
                onClick={() => setIsMaintenanceModalOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-600 rounded-lg hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMaintenance} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  المركبة <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={maintenanceForm.vehicle_id}
                  onChange={(e) => handleVehicleChangeInMaintenance(parseInt(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  {data.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.make_model} ({v.plate_number}) - عداد: {v.current_odometer.toLocaleString()} كم
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">نوع الصيانة</label>
                  <select
                    value={maintenanceForm.maintenance_type}
                    onChange={(e) =>
                      setMaintenanceForm({
                        ...maintenanceForm,
                        maintenance_type: e.target.value as "periodic" | "emergency" | "inspection" | "tires_oil",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="periodic">صيانة دورية مجدولة</option>
                    <option value="tires_oil">تغيير زيوت وفلاتر وإطارات</option>
                    <option value="emergency">إصلاح عطل طارئ</option>
                    <option value="inspection">فحص دوري وإصلاحات</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    قيمة الفاتورة (ر.س) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={maintenanceForm.cost}
                    onChange={(e) =>
                      setMaintenanceForm({ ...maintenanceForm, cost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  بيان الصيانة والإصلاحات <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: تبديل زيت المكينة والفلتر وفحمات الفرامل الأمامية"
                  value={maintenanceForm.description}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    اسم المركز / الورشة <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: مركز بترومين للصيانة السريعة"
                    value={maintenanceForm.workshop_name}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, workshop_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">رقم الفاتورة الضريبية</label>
                  <input
                    type="text"
                    placeholder="مثال: INV-987654"
                    value={maintenanceForm.invoice_number}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, invoice_number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">قراءة العداد عند الصيانة</label>
                  <input
                    type="number"
                    value={maintenanceForm.odometer_at_maintenance}
                    onChange={(e) =>
                      setMaintenanceForm({
                        ...maintenanceForm,
                        odometer_at_maintenance: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">تاريخ الصيانة</label>
                  <input
                    type="date"
                    required
                    value={maintenanceForm.maintenance_date}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, maintenance_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsMaintenanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 text-sm font-medium"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-purple-600 text-white font-medium hover:bg-purple-700 transition-colors text-sm shadow-sm flex items-center gap-1.5"
                >
                  {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>حفظ واعتماد الفاتورة</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 5: Printable Work Order / Official Dispatch & Maintenance Doc */}
      {selectedRecordForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-2xl border border-zinc-300 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between p-4 bg-zinc-100 border-b border-zinc-200 print:hidden">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-zinc-700" />
                <span className="font-bold text-zinc-800 text-sm">
                  {selectedRecordForPrint.type === "trip" ? "أمر حركة ومهمة ميدانية رسمي" : "سند صيانة وإصلاح رسمي"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة المستند</span>
                </button>
                <button
                  onClick={() => setSelectedRecordForPrint(null)}
                  className="p-1.5 text-zinc-500 hover:text-zinc-800 rounded-lg hover:bg-zinc-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Print Body */}
            <div className="p-8 space-y-6 overflow-y-auto font-sans text-right" dir="rtl">
              {/* Official Header */}
              <div className="flex items-center justify-between border-b-2 border-zinc-800 pb-4">
                <div>
                  <h2 className="text-xl font-black text-zinc-900">منصة يُمْنان - نظام إدارة الجمعيات الأهلية</h2>
                  <p className="text-xs text-zinc-600 mt-1">إدارة الخدمات المساندة | وحدة الحركة والصيانة والأسطول</p>
                </div>
                <div className="w-16 h-16 rounded-xl border border-zinc-300 p-1 flex items-center justify-center bg-zinc-50">
                  <QrCode className="w-12 h-12 text-zinc-800" />
                </div>
              </div>

              {/* Title & Document Info */}
              <div className="text-center py-2 bg-zinc-50 rounded-lg border border-zinc-200">
                <h3 className="text-base font-bold text-zinc-900">
                  {selectedRecordForPrint.type === "trip"
                    ? `أمر حركة ومهمة رسمية رقم: #TRIP-${String(selectedRecordForPrint.trip?.id).padStart(4, "0")}`
                    : `سند صيانة وفحص فني رقم: #MAINT-${String(selectedRecordForPrint.maintenance?.id).padStart(4, "0")}`}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  تاريخ الإصدار: {new Date().toLocaleDateString("ar-SA")}
                </p>
              </div>

              {/* Record Details */}
              {selectedRecordForPrint.type === "trip" && selectedRecordForPrint.trip && (
                <div className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 gap-4 bg-zinc-50/80 p-4 rounded-xl border border-zinc-200">
                    <div>
                      <span className="text-xs text-zinc-500 block">المركبة المصرح لها:</span>
                      <span className="font-bold text-zinc-900">
                        {selectedRecordForPrint.trip.vehicle?.make_model}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-zinc-500 block">رقم اللوحة:</span>
                      <span className="font-mono font-bold text-zinc-900">
                        {selectedRecordForPrint.trip.vehicle?.plate_number}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-zinc-500 block">السائق / الموظف المكلف:</span>
                      <span className="font-bold text-zinc-900">{selectedRecordForPrint.trip.driver_name}</span>
                    </div>
                    <div>
                      <span className="text-xs text-zinc-500 block">عداد الانطلاق:</span>
                      <span className="font-mono font-bold text-zinc-900">
                        {selectedRecordForPrint.trip.odometer_start.toLocaleString()} كم
                      </span>
                    </div>
                  </div>

                  <div className="border border-zinc-200 p-4 rounded-xl space-y-2">
                    <div>
                      <span className="text-xs text-zinc-500 block">الغرض من المهمة:</span>
                      <span className="font-semibold text-zinc-900">{selectedRecordForPrint.trip.purpose}</span>
                    </div>
                    <div>
                      <span className="text-xs text-zinc-500 block">الوجهة ومسار الحركة:</span>
                      <span className="text-zinc-800">{selectedRecordForPrint.trip.destination}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-zinc-100">
                      <div>
                        <span className="text-xs text-zinc-500 block">وقت الانطلاق:</span>
                        <span className="text-zinc-800 font-mono">
                          {selectedRecordForPrint.trip.start_time.replace("T", " ")}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 block">وقت العودة / العداد النهائي:</span>
                        <span className="text-zinc-800 font-mono">
                          {selectedRecordForPrint.trip.odometer_end
                            ? `${selectedRecordForPrint.trip.odometer_end.toLocaleString()} كم (${selectedRecordForPrint.trip.distance_km} كم مسافة)`
                            : "قيد الميدان"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {selectedRecordForPrint.type === "maintenance" && selectedRecordForPrint.maintenance && (
                <div className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 gap-4 bg-zinc-50/80 p-4 rounded-xl border border-zinc-200">
                    <div>
                      <span className="text-xs text-zinc-500 block">المركبة المعنية:</span>
                      <span className="font-bold text-zinc-900">
                        {selectedRecordForPrint.maintenance.vehicle?.make_model}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-zinc-500 block">رقم اللوحة:</span>
                      <span className="font-mono font-bold text-zinc-900">
                        {selectedRecordForPrint.maintenance.vehicle?.plate_number}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-zinc-500 block">الورشة / المركز المنفذ:</span>
                      <span className="font-bold text-zinc-900">
                        {selectedRecordForPrint.maintenance.workshop_name}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-zinc-500 block">رقم الفاتورة الضريبية:</span>
                      <span className="font-mono font-bold text-zinc-900">
                        {selectedRecordForPrint.maintenance.invoice_number || "غير مدون"}
                      </span>
                    </div>
                  </div>

                  <div className="border border-zinc-200 p-4 rounded-xl space-y-2">
                    <div>
                      <span className="text-xs text-zinc-500 block">بيان الإصلاحات والصيانة:</span>
                      <span className="font-semibold text-zinc-900">
                        {selectedRecordForPrint.maintenance.description}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-zinc-100">
                      <div>
                        <span className="text-xs text-zinc-500 block">قراءة العداد أثناء الصيانة:</span>
                        <span className="text-zinc-800 font-mono">
                          {selectedRecordForPrint.maintenance.odometer_at_maintenance?.toLocaleString() || "-"} كم
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 block">التكلفة الإجمالية المعتمدة:</span>
                        <span className="text-emerald-700 font-mono font-bold text-base">
                          {Number(selectedRecordForPrint.maintenance.cost).toLocaleString()} ر.س
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Signatures & Accreditation Footer */}
              <div className="pt-8 grid grid-cols-3 gap-4 text-center text-xs text-zinc-700 border-t border-zinc-200">
                <div>
                  <div className="font-bold mb-8">المستلم / السائق</div>
                  <div className="border-b border-dashed border-zinc-400 w-32 mx-auto"></div>
                  <div className="text-[10px] text-zinc-400 mt-1">التوقيع والتاريخ</div>
                </div>
                <div>
                  <div className="font-bold mb-8">مشرف الحركة والأسطول</div>
                  <div className="border-b border-dashed border-zinc-400 w-32 mx-auto"></div>
                  <div className="text-[10px] text-zinc-400 mt-1">التوقيع والاعتماد</div>
                </div>
                <div>
                  <div className="font-bold mb-8">الختم الرسمي للمنظمة</div>
                  <div className="w-20 h-20 rounded-full border-2 border-dashed border-zinc-300 mx-auto flex items-center justify-center text-[10px] text-zinc-400">
                    ختم الاعتماد
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
