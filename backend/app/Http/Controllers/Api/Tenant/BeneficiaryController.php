<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AidRequest;
use App\Models\Beneficiary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BeneficiaryController extends Controller
{
    /**
     * List all beneficiaries with their family metrics.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $beneficiaries = Beneficiary::with('dependents')
            ->where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $beneficiaries,
        ]);
    }

    /**
     * List all aid requests and approval workflows.
     */
    public function requests(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $requests = AidRequest::with(['beneficiary', 'researcher', 'decisions'])
            ->where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $requests,
        ]);
    }

    /**
     * Create a new beneficiary record.
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'phone' => 'required|string|max:25',
            'marital_status' => 'required|in:married,single,widowed,divorced',
            'family_members_count' => 'required|integer|min:1',
            'monthly_income' => 'required|numeric|min:0',
            'monthly_expenses' => 'required|numeric|min:0',
            'social_status_category' => 'required|in:orphans,widows,special_needs,impoverished,chronic_illness',
        ]);

        $gap = max(0, $validated['monthly_expenses'] - $validated['monthly_income']);
        $fileNumber = 'BEN-' . date('Y') . '-' . str_pad((Beneficiary::where('tenant_id', $tenantId)->count() + 1), 3, '0', STR_PAD_LEFT);

        $beneficiary = Beneficiary::create(array_merge($validated, [
            'tenant_id' => $tenantId,
            'file_number' => $fileNumber,
            'poverty_line_gap' => $gap,
            'status' => 'active',
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Beneficiary created successfully.',
            'data' => $beneficiary,
        ], 201);
    }

    /**
     * Update an existing beneficiary record.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'phone' => 'required|string|max:25',
            'marital_status' => 'required|in:married,single,widowed,divorced',
            'family_members_count' => 'required|integer|min:1',
            'monthly_income' => 'required|numeric|min:0',
            'monthly_expenses' => 'required|numeric|min:0',
            'social_status_category' => 'required|in:orphans,widows,special_needs,impoverished,chronic_illness',
            'status' => 'nullable|in:active,suspended,archived',
            'iban' => 'nullable|string|max:34',
            'bank_name' => 'nullable|string|max:100',
        ]);

        $gap = max(0, $validated['monthly_expenses'] - $validated['monthly_income']);

        $beneficiary->update(array_merge($validated, [
            'poverty_line_gap' => $gap,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Beneficiary updated successfully.',
            'data' => $beneficiary,
        ]);
    }


    /**
     * Submit a new aid request for a beneficiary.
     */
    public function storeAidRequest(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'beneficiary_id' => 'required|exists:beneficiaries,id',
            'aid_type' => 'required|in:financial_cash,rent_relief,medical_support,educational,food_basket,emergency',
            'requested_amount' => 'required|numeric|min:1',
            'research_report' => 'nullable|string',
        ]);

        $requestNumber = 'REQ-' . date('Y') . '-' . str_pad((AidRequest::where('tenant_id', $tenantId)->count() + 1), 4, '0', STR_PAD_LEFT);

        $aidRequest = AidRequest::create([
            'tenant_id' => $tenantId,
            'beneficiary_id' => $validated['beneficiary_id'],
            'request_number' => $requestNumber,
            'aid_type' => $validated['aid_type'],
            'requested_amount' => $validated['requested_amount'],
            'researcher_id' => $request->user()->id,
            'research_report' => $validated['research_report'] ?? null,
            'recommended_amount' => $validated['requested_amount'],
            'status' => 'committee_review',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Aid request registered successfully.',
            'data' => $aidRequest->load(['beneficiary', 'researcher']),
        ], 201);
    }

    /**
     * Record aid committee decision (full approval, partial approval, rejection, deferred).
     */
    public function decision(Request $request, $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $aidRequest = AidRequest::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'decision_type' => 'required|in:full_approval,partial_approval,rejection,deferred',
            'approved_amount' => 'required|numeric|min:0',
            'notes' => 'nullable|string',
            'decision_date' => 'nullable|date',
        ]);

        $decisionDate = $validated['decision_date'] ?? now()->toDateString();

        $decision = \App\Models\CommitteeDecision::create([
            'aid_request_id' => $aidRequest->id,
            'decision_type' => $validated['decision_type'],
            'approved_amount' => $validated['approved_amount'],
            'notes' => $validated['notes'] ?? null,
            'decision_date' => $decisionDate,
        ]);

        // Update status of aid request based on committee decision
        if (in_array($validated['decision_type'], ['full_approval', 'partial_approval'])) {
            $aidRequest->update([
                'status' => 'approved',
                'recommended_amount' => $validated['approved_amount'],
            ]);
        } elseif ($validated['decision_type'] === 'rejection') {
            $aidRequest->update([
                'status' => 'rejected',
                'recommended_amount' => 0.00,
            ]);
        } else {
            $aidRequest->update([
                'status' => 'committee_review',
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Committee decision recorded successfully.',
            'data' => [
                'aid_request' => $aidRequest->fresh(['beneficiary', 'researcher', 'decisions']),
                'decision' => $decision,
            ],
        ]);
    }

    /**
     * Export official Saudi banking Sarie / WPS batch disbursement file for approved aid requests.
     */
    public function exportSariePayouts(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = $request->user()->tenant;

        $approvedRequests = AidRequest::with('beneficiary')
            ->where('tenant_id', $tenantId)
            ->where('status', 'approved')
            ->orderBy('id', 'desc')
            ->get();

        $records = [];
        $totalAmount = 0.0;
        $sarieLines = [];

        $today = now()->format('Y-m-d');
        $orgCode = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $tenant ? $tenant->domain_subdomain : 'YUMNAN'));

        foreach ($approvedRequests as $idx => $req) {
            $ben = $req->beneficiary;
            $amount = (float) $req->recommended_amount;
            $totalAmount += $amount;

            $iban = $ben && $ben->iban ? $ben->iban : 'SA0000000000000000000000';
            $bank = $ben && $ben->bank_name ? $ben->bank_name : 'Saudi Bank';
            $nationalId = $ben ? $ben->national_id : '0000000000';
            $name = $ben ? $ben->full_name : 'Unknown';

            $records[] = [
                'sequence' => $idx + 1,
                'request_number' => $req->request_number,
                'beneficiary_name' => $name,
                'national_id' => $nationalId,
                'iban' => $iban,
                'bank_name' => $bank,
                'amount' => $amount,
                'purpose_code' => 'AID_RELIEF',
            ];

            // Detail line in Sarie WPS standard comma/pipe delimited format
            $sarieLines[] = sprintf(
                "DET,%s,%s,%s,%0.2f,SAR,%s,%s,%s",
                $nationalId,
                $name,
                $iban,
                $amount,
                'AID_RELIEF',
                $req->request_number,
                $today
            );
        }

        $headerLine = sprintf("HDR,YUMNAN-SARIE,%s,%s,SAR,%0.2f,%d", $orgCode, $today, $totalAmount, count($records));
        $trailerLine = sprintf("TRL,%d,%0.2f", count($records), $totalAmount);

        $fileContent = implode("\r\n", array_merge([$headerLine], $sarieLines, [$trailerLine]));

        return response()->json([
            'success' => true,
            'data' => [
                'batch_reference' => 'SARIE-' . date('Ymd') . '-' . strtoupper(Str::random(4)),
                'generation_date' => $today,
                'tenant_name' => $tenant ? $tenant->ngo_name : 'Yumnan NGO',
                'summary' => [
                    'total_beneficiaries' => count($records),
                    'total_amount' => $totalAmount,
                    'currency' => 'SAR',
                ],
                'records' => $records,
                'sarie_file_content' => $fileContent,
                'filename' => 'SARIE_PAYOUTS_' . date('Ymd_His') . '.txt',
            ],
        ]);
    }
}
