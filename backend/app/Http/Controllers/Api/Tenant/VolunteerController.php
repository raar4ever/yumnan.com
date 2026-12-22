<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\VolunteerOpportunity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VolunteerController extends Controller
{
    /**
     * Get volunteer opportunities and economic impact metrics.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $opportunities = VolunteerOpportunity::where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        $totalVolunteers = (int) $opportunities->sum('target_volunteers');
        $totalHours = (int) $opportunities->sum('allocated_hours');
        
        $totalEconomicImpact = (float) $opportunities->sum(function ($opp) {
            return $opp->target_volunteers * $opp->allocated_hours * $opp->economic_value_per_hour;
        });

        return response()->json([
            'success' => true,
            'data' => [
                'opportunities' => $opportunities,
                'metrics' => [
                    'total_opportunities' => $opportunities->count(),
                    'total_volunteers' => $totalVolunteers,
                    'total_hours' => $totalHours,
                    'total_economic_impact' => $totalEconomicImpact,
                ],
            ],
        ]);
    }

    /**
     * Create a new volunteer opportunity.
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'target_volunteers' => 'required|integer|min:1',
            'allocated_hours' => 'required|integer|min:1',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'economic_value_per_hour' => 'nullable|numeric|min:0',
        ]);

        $opportunity = VolunteerOpportunity::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'economic_value_per_hour' => $validated['economic_value_per_hour'] ?? 35.00,
            'status' => 'open',
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Volunteer opportunity registered successfully.',
            'data' => $opportunity,
        ], 201);
    }

    /**
     * Update an existing volunteer opportunity.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $opportunity = VolunteerOpportunity::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'target_volunteers' => 'required|integer|min:1',
            'allocated_hours' => 'required|integer|min:1',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'economic_value_per_hour' => 'nullable|numeric|min:0',
            'status' => 'nullable|in:open,in_progress,completed,cancelled',
        ]);

        $opportunity->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Volunteer opportunity updated successfully.',
            'data' => $opportunity,
        ]);
    }
}

