<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Vehicle;
use App\Models\VehicleTrip;
use App\Models\VehicleMaintenance;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Carbon\Carbon;

class FleetController extends Controller
{
    /**
     * Get fleet inventory, trips, maintenance logs and KPIs.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $vehicles = Vehicle::where('tenant_id', $tenantId)
            ->withCount(['trips', 'maintenances'])
            ->orderBy('id', 'desc')
            ->get();

        $trips = VehicleTrip::where('tenant_id', $tenantId)
            ->with('vehicle:id,plate_number,make_model,vehicle_type')
            ->orderBy('id', 'desc')
            ->take(50)
            ->get();

        $maintenances = VehicleMaintenance::where('tenant_id', $tenantId)
            ->with('vehicle:id,plate_number,make_model,vehicle_type')
            ->orderBy('maintenance_date', 'desc')
            ->take(50)
            ->get();

        // Calculate KPIs
        $now = Carbon::now();
        $thirtyDaysAhead = Carbon::now()->addDays(30)->toDateString();

        $expiringCount = Vehicle::where('tenant_id', $tenantId)
            ->where(function ($q) use ($thirtyDaysAhead) {
                $q->where('insurance_expiry', '<=', $thirtyDaysAhead)
                  ->orWhere('registration_expiry', '<=', $thirtyDaysAhead);
            })
            ->count();

        $totalMaintenanceCost = VehicleMaintenance::where('tenant_id', $tenantId)
            ->sum('cost');

        $fuelLogs = \Illuminate\Support\Facades\Schema::hasTable('vehicle_fuel_logs')
            ? \Illuminate\Support\Facades\DB::table('vehicle_fuel_logs')
                ->leftJoin('vehicles', 'vehicles.id', '=', 'vehicle_fuel_logs.vehicle_id')
                ->where('vehicle_fuel_logs.tenant_id', $tenantId)
                ->select('vehicle_fuel_logs.*', 'vehicles.plate_number', 'vehicles.make_model')
                ->orderByDesc('vehicle_fuel_logs.fill_date')
                ->orderByDesc('vehicle_fuel_logs.id')
                ->limit(100)
                ->get()
            : collect();

        $totalFuelCost = round((float) $fuelLogs->sum('cost'), 2);
        $totalFuelLiters = round((float) $fuelLogs->sum('liters'), 2);

        $metrics = [
            'total_vehicles' => $vehicles->count(),
            'available_count' => $vehicles->where('status', 'available')->count(),
            'on_mission_count' => $vehicles->where('status', 'on_mission')->count(),
            'maintenance_count' => $vehicles->where('status', 'maintenance')->count(),
            'expiring_documents_count' => $expiringCount,
            'total_maintenance_cost' => (float) $totalMaintenanceCost,
            'total_fuel_cost' => $totalFuelCost,
            'total_fuel_liters' => $totalFuelLiters,
            'total_trips_count' => VehicleTrip::where('tenant_id', $tenantId)->count(),
        ];

        return response()->json([
            'success' => true,
            'data' => [
                'vehicles' => $vehicles,
                'trips' => $trips,
                'maintenances' => $maintenances,
                'fuel_logs' => $fuelLogs,
                'metrics' => $metrics,
            ],
        ]);
    }

    /**
     * Register a new vehicle in the fleet.
     */
    public function storeVehicle(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'plate_number' => 'required|string|max:30',
            'vehicle_type' => 'required|string|max:50',
            'make_model' => 'required|string|max:100',
            'year' => 'required|integer|min:1990|max:2035',
            'vin_number' => 'nullable|string|max:50',
            'driver_name' => 'nullable|string|max:100',
            'current_odometer' => 'nullable|integer|min:0',
            'registration_expiry' => 'nullable|date',
            'insurance_expiry' => 'nullable|date',
            'inspection_expiry' => 'nullable|date',
            'status' => 'nullable|in:available,on_mission,maintenance,out_of_service',
            'notes' => 'nullable|string|max:500',
        ], [
            'plate_number.required' => 'رقم اللوحة مطلوب.',
            'make_model.required' => 'نوع وموديل المركبة مطلوب.',
            'year.required' => 'سنة الصنع مطلوبة.',
        ]);

        $vehicle = Vehicle::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'current_odometer' => $validated['current_odometer'] ?? 0,
            'registration_expiry' => !empty($validated['registration_expiry']) ? $validated['registration_expiry'] : now()->addYear()->toDateString(),
            'insurance_expiry' => !empty($validated['insurance_expiry']) ? $validated['insurance_expiry'] : now()->addYear()->toDateString(),
            'status' => $validated['status'] ?? 'available',
        ]));

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'fleet',
                'create',
                "تسجيل مركبة جديدة بالأسطول: {$vehicle->make_model} (لوحة: {$vehicle->plate_number})",
                ['vehicle_id' => $vehicle->id, 'plate_number' => $vehicle->plate_number]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل المركبة بنجاح.',
            'data' => $vehicle,
        ], 201);
    }

    /**
     * Update an existing vehicle.
     */
    public function updateVehicle(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $vehicle = Vehicle::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'plate_number' => 'required|string|max:20',
            'vehicle_type' => 'required|string|max:50',
            'make_model' => 'required|string|max:100',
            'year' => 'required|integer|min:2000|max:2030',
            'vin_number' => 'nullable|string|max:50',
            'driver_name' => 'nullable|string|max:100',
            'current_odometer' => 'nullable|integer|min:0',
            'registration_expiry' => 'required|date',
            'insurance_expiry' => 'required|date',
            'inspection_expiry' => 'nullable|date',
            'status' => 'nullable|in:available,on_mission,maintenance,out_of_service',
            'notes' => 'nullable|string|max:500',
        ]);

        $vehicle->update($validated);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'fleet',
                'update',
                "تحديث بيانات المركبة: {$vehicle->make_model} (لوحة: {$vehicle->plate_number})",
                ['vehicle_id' => $vehicle->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'Vehicle updated successfully',
            'data' => $vehicle,
        ]);
    }

    /**
     * Dispatch / Record a vehicle mission / trip.
     */
    public function storeTrip(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'vehicle_id' => 'required|exists:vehicles,id',
            'driver_name' => 'required|string|max:100',
            'purpose' => 'required|string|max:255',
            'destination' => 'required|string|max:255',
            'odometer_start' => 'required|integer|min:0',
            'start_time' => 'nullable|date',
            'notes' => 'nullable|string|max:500',
        ]);

        $vehicle = Vehicle::where('tenant_id', $tenantId)->findOrFail($validated['vehicle_id']);

        $trip = VehicleTrip::create([
            'tenant_id' => $tenantId,
            'vehicle_id' => $vehicle->id,
            'driver_name' => $validated['driver_name'],
            'purpose' => $validated['purpose'],
            'destination' => $validated['destination'],
            'odometer_start' => $validated['odometer_start'],
            'start_time' => $validated['start_time'] ?? now(),
            'status' => 'in_progress',
            'notes' => $validated['notes'] ?? null,
        ]);

        // Update vehicle status to on_mission
        $vehicle->update([
            'status' => 'on_mission',
            'driver_name' => $validated['driver_name'],
            'current_odometer' => max($vehicle->current_odometer, $validated['odometer_start']),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'fleet',
                'create',
                "تكليف مهمة حركة للمركبة ({$vehicle->plate_number}) إلى {$validated['destination']} بقيادة {$validated['driver_name']}",
                ['trip_id' => $trip->id, 'vehicle_id' => $vehicle->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'Trip dispatched successfully',
            'data' => $trip,
        ], 201);
    }

    /**
     * Complete a trip, log closing odometer and return vehicle to available.
     */
    public function completeTrip(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $trip = VehicleTrip::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'odometer_end' => 'required|integer|gte:' . $trip->odometer_start,
            'end_time' => 'nullable|date',
            'notes' => 'nullable|string|max:500',
        ]);

        $distance = $validated['odometer_end'] - $trip->odometer_start;

        $trip->update([
            'odometer_end' => $validated['odometer_end'],
            'distance_km' => $distance,
            'end_time' => $validated['end_time'] ?? now(),
            'status' => 'completed',
            'notes' => $validated['notes'] ? ($trip->notes . "\n" . $validated['notes']) : $trip->notes,
        ]);

        // Return vehicle to available and update odometer
        $vehicle = Vehicle::where('tenant_id', $tenantId)->find($trip->vehicle_id);
        if ($vehicle) {
            $vehicle->update([
                'status' => 'available',
                'current_odometer' => $validated['odometer_end'],
            ]);
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'fleet',
                'update',
                "إغلاق مهمة حركة للمركبة (" . ($vehicle?->plate_number ?? $trip->vehicle_id) . ") بمسافة {$distance} كم",
                ['trip_id' => $trip->id, 'distance_km' => $distance]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'Trip completed successfully',
            'data' => $trip,
        ]);
    }

    /**
     * Record maintenance invoice & work order.
     */
    public function storeMaintenance(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'vehicle_id' => 'required|exists:vehicles,id',
            'maintenance_type' => 'required|in:periodic,emergency,inspection,tires_oil',
            'description' => 'required|string|max:500',
            'workshop_name' => 'required|string|max:150',
            'invoice_number' => 'nullable|string|max:100',
            'cost' => 'required|numeric|min:0',
            'odometer_at_maintenance' => 'nullable|integer|min:0',
            'maintenance_date' => 'required|date',
            'status' => 'nullable|in:scheduled,in_progress,completed',
            'notes' => 'nullable|string|max:500',
        ]);

        $vehicle = Vehicle::where('tenant_id', $tenantId)->findOrFail($validated['vehicle_id']);

        $maintenance = VehicleMaintenance::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'status' => $validated['status'] ?? 'completed',
        ]));

        if (!empty($validated['odometer_at_maintenance'])) {
            $vehicle->update([
                'current_odometer' => max($vehicle->current_odometer, $validated['odometer_at_maintenance']),
            ]);
        }

        // Auto-post balanced accounting entry for fleet maintenance expense (Dr 5202 / Cr 1102)
        $journalEntry = null;
        $cost = round((float) ($validated['cost'] ?? 0), 2);
        if ($cost > 0) {
            $maintExp = \App\Services\AccountingPostingService::ensureAccount($tenantId, '5202', 'مصاريف تشغيل وصيانة أسطول الحركة', 'expense', 'unrestricted', 2);
            $bank = \App\Services\AccountingPostingService::ensureAccount($tenantId, '1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset');
            $desc = "صيانة مركبة ({$vehicle->plate_number}) — {$validated['workshop_name']}";
            $journalEntry = \App\Services\AccountingPostingService::postBalancedEntry(
                $tenantId,
                $validated['maintenance_date'],
                'aid_payout',
                $maintenance->id,
                $desc,
                [
                    ['account_id' => $maintExp->id, 'debit' => $cost, 'credit' => 0, 'memo' => $desc],
                    ['account_id' => $bank->id, 'debit' => 0, 'credit' => $cost, 'memo' => $desc],
                ],
                $request->user()->id
            );
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'fleet',
                'create',
                "تسجيل صيانة للمركبة ({$vehicle->plate_number}) في {$validated['workshop_name']} بتكلفة {$cost} ر.س",
                ['maintenance_id' => $maintenance->id, 'cost' => $cost, 'journal_entry_number' => $journalEntry?->entry_number]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $journalEntry
                ? "تم تسجيل سجل الصيانة وترحيل القيد المحاسبي ({$journalEntry->entry_number}) بنجاح."
                : 'تم تسجيل سجل الصيانة بنجاح.',
            'data' => $maintenance,
            'journal_entry_number' => $journalEntry?->entry_number,
        ], 201);
    }

    /**
     * Record a vehicle fuel fill-up and compute consumption metrics.
     */
    public function storeFuelLog(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'vehicle_id' => 'required|exists:vehicles,id',
            'fill_date' => 'required|date',
            'liters' => 'required|numeric|min:0.1',
            'cost' => 'required|numeric|min:0',
            'odometer_km' => 'required|integer|min:0',
            'station_name' => 'nullable|string|max:120',
            'notes' => 'nullable|string|max:500',
        ]);

        $vehicle = Vehicle::where('tenant_id', $tenantId)->findOrFail($validated['vehicle_id']);

        $id = \Illuminate\Support\Facades\DB::table('vehicle_fuel_logs')->insertGetId([
            'tenant_id' => $tenantId,
            'vehicle_id' => $vehicle->id,
            'fill_date' => $validated['fill_date'],
            'liters' => (float) $validated['liters'],
            'cost' => (float) $validated['cost'],
            'odometer_km' => (int) $validated['odometer_km'],
            'station_name' => $validated['station_name'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        if ((int) $validated['odometer_km'] > (int) $vehicle->current_odometer) {
            $vehicle->update(['current_odometer' => (int) $validated['odometer_km']]);
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'fleet',
                'create',
                "تسجيل تعبئة وقود للمركبة ({$vehicle->plate_number}): {$validated['liters']} لتر بتكلفة {$validated['cost']} ر.س",
                ['fuel_log_id' => $id, 'vehicle_id' => $vehicle->id, 'liters' => (float) $validated['liters'], 'cost' => (float) $validated['cost']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل تعبئة الوقود وتحديث عداد المركبة بنجاح.',
            'data' => \Illuminate\Support\Facades\DB::table('vehicle_fuel_logs')->find($id),
        ], 201);
    }
}
