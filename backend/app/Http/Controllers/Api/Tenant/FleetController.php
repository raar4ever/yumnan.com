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

        $metrics = [
            'total_vehicles' => $vehicles->count(),
            'available_count' => $vehicles->where('status', 'available')->count(),
            'on_mission_count' => $vehicles->where('status', 'on_mission')->count(),
            'maintenance_count' => $vehicles->where('status', 'maintenance')->count(),
            'expiring_documents_count' => $expiringCount,
            'total_maintenance_cost' => (float) $totalMaintenanceCost,
            'total_trips_count' => VehicleTrip::where('tenant_id', $tenantId)->count(),
        ];

        return response()->json([
            'success' => true,
            'data' => [
                'vehicles' => $vehicles,
                'trips' => $trips,
                'maintenances' => $maintenances,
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

        return response()->json([
            'success' => true,
            'message' => $journalEntry
                ? "تم تسجيل سجل الصيانة وترحيل القيد المحاسبي ({$journalEntry->entry_number}) بنجاح."
                : 'تم تسجيل سجل الصيانة بنجاح.',
            'data' => $maintenance,
            'journal_entry_number' => $journalEntry?->entry_number,
        ], 201);
    }
}
