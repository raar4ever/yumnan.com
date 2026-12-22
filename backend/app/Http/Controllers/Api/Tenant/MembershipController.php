<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\GeneralAssemblyMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MembershipController extends Controller
{
    /**
     * Get General Assembly members, fee collection stats, and voting eligibility.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $members = GeneralAssemblyMember::where('tenant_id', $tenantId)
            ->orderBy('membership_type', 'asc')
            ->orderBy('full_name', 'asc')
            ->get();

        $totalMembers = $members->count();
        $eligibleVoters = $members->where('voting_eligible', true)->count();
        $feesPaidCount = $members->where('fee_status', 'paid')->count();
        $totalFeesCollected = $members->where('fee_status', 'paid')->sum('annual_fee');

        return response()->json([
            'success' => true,
            'data' => [
                'members' => $members,
                'metrics' => [
                    'total_members' => $totalMembers,
                    'eligible_voters' => $eligibleVoters,
                    'fees_paid_count' => $feesPaidCount,
                    'total_fees_collected' => (float) $totalFeesCollected,
                ],
            ],
        ]);
    }

    /**
     * Store new general assembly member.
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'member_code' => 'required|string|max:50',
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'membership_type' => 'required|in:founding,active,associate,honorary',
            'annual_fee' => 'required|numeric|min:0',
            'fee_status' => 'required|in:paid,due,exempt',
            'join_date' => 'required|date',
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
        ]);

        $votingEligible = ($validated['fee_status'] === 'paid' && in_array($validated['membership_type'], ['founding', 'active']));

        $member = GeneralAssemblyMember::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'voting_eligible' => $votingEligible,
            'fee_paid_date' => $validated['fee_status'] === 'paid' ? now()->toDateString() : null,
            'status' => 'active',
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Member added successfully',
            'data' => $member,
        ], 201);
    }

    /**
     * Record fee payment or update voting eligibility.
     */
    public function updateFeeStatus(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'fee_status' => 'required|in:paid,due,exempt',
        ]);

        $member = GeneralAssemblyMember::where('tenant_id', $tenantId)->findOrFail($id);
        
        $isPaid = $validated['fee_status'] === 'paid';
        $votingEligible = ($isPaid && in_array($member->membership_type, ['founding', 'active']));

        $member->update([
            'fee_status' => $validated['fee_status'],
            'voting_eligible' => $votingEligible,
            'fee_paid_date' => $isPaid ? now()->toDateString() : null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Membership status updated successfully',
            'data' => $member,
        ]);
    }

    /**
     * Update General Assembly member details.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $member = GeneralAssemblyMember::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'membership_type' => 'required|in:founding,active,associate,honorary',
            'annual_fee' => 'required|numeric|min:0',
            'fee_status' => 'required|in:paid,due,exempt',
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
            'status' => 'nullable|in:active,suspended,resigned',
        ]);

        $isPaid = $validated['fee_status'] === 'paid';
        $votingEligible = ($isPaid && in_array($validated['membership_type'], ['founding', 'active']));

        $member->update(array_merge($validated, [
            'voting_eligible' => $votingEligible,
            'fee_paid_date' => $isPaid ? ($member->fee_paid_date ?: now()->toDateString()) : null,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Member details updated successfully',
            'data' => $member,
        ]);
    }
}

