<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\GovernanceMeeting;
use App\Models\MeetingAttendee;
use App\Models\MeetingResolution;
use App\Models\NcnpComplianceTracker;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GovernanceController extends Controller
{
    /**
     * Get NCNP compliance tracker matrix and scores.
     */
    public function complianceTracker(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $standards = NcnpComplianceTracker::where('tenant_id', $tenantId)
            ->orderBy('id', 'asc')
            ->get();

        $average = (float) $standards->avg('achieved_score');

        return response()->json([
            'success' => true,
            'overall_score' => round($average, 1),
            'data' => $standards,
        ]);
    }

    /**
     * Get governance board meetings, resolutions, and attendees.
     */
    public function meetings(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $meetings = GovernanceMeeting::with([
            'resolutions' => function ($q) {
                $q->orderBy('id', 'asc');
            },
            'attendees.user'
        ])
            ->where('tenant_id', $tenantId)
            ->orderBy('meeting_date', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $meetings,
        ]);
    }

    /**
     * Update standard compliance score and status.
     */
    public function updateStandard(Request $request, $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $standard = NcnpComplianceTracker::where('tenant_id', $tenantId)->findOrFail($id);

        if ($standard->is_locked) {
            return response()->json([
                'success' => false,
                'message' => 'هذا المعيار معتمد ومقفول ولا يمكن تعديله مباشرة.',
            ], 422);
        }

        $validated = $request->validate([
            'status' => 'required|in:fully_compliant,partially_compliant,non_compliant,under_review',
            'achieved_score' => 'required|numeric|min:0|max:100',
            'evidence_path' => 'nullable|string|max:500',
            'evidence_file' => 'nullable|file|mimes:pdf,jpg,jpeg,png,webp,doc,docx,xlsx|max:10240',
            'lock' => 'nullable|boolean',
        ]);

        $evidencePath = $validated['evidence_path'] ?? $standard->evidence_path;
        if ($request->hasFile('evidence_file')) {
            $file = $request->file('evidence_file');
            $dir = public_path('uploads/governance-evidence');
            if (!is_dir($dir)) {
                mkdir($dir, 0775, true);
            }
            $filename = 'ev-' . $tenantId . '-' . $standard->id . '-' . time() . '.' . strtolower($file->getClientOriginalExtension() ?: 'pdf');
            $file->move($dir, $filename);
            $evidencePath = rtrim($request->getSchemeAndHttpHost(), '/') . '/uploads/governance-evidence/' . $filename;
        }

        if ($validated['status'] === 'fully_compliant' && empty($evidencePath)) {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن اعتماد الامتثال الكامل دون رفع ملف الدليل الموثق أو إرفاق رابطه.',
            ], 422);
        }

        $shouldLock = $request->boolean('lock', false) || $validated['status'] === 'fully_compliant';

        $standard->update([
            'status' => $validated['status'],
            'achieved_score' => $validated['achieved_score'],
            'evidence_path' => $evidencePath,
            'evaluator_name' => $request->user()?->name,
            'is_locked' => $shouldLock,
            'approved_at' => $shouldLock ? now() : $standard->approved_at,
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'governance',
                $shouldLock ? 'approve' : 'update',
                "تقييم معيار الحوكمة ({$standard->standard_code}): {$validated['achieved_score']}% بواسطة {$request->user()?->name}" . ($shouldLock ? ' [معتمد ومقفول]' : ''),
                ['standard_id' => $standard->id, 'evidence_path' => $evidencePath, 'is_locked' => $shouldLock]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $standard->is_locked
                ? 'تم اعتماد وقفل تقييم المعيار بالدليل الموثق.'
                : 'تم تحديث تقييم المعيار بنجاح.',
            'data' => $standard->fresh(),
        ]);
    }

    /**
     * Get eligible council members / users for meeting invitations.
     */
    public function getCouncilMembers(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $members = User::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->select('id', 'name', 'email', 'user_type', 'national_id')
            ->orderBy('name', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $members,
        ]);
    }

    /**
     * Create and schedule a new governance meeting with resolutions & attendees.
     */
    public function storeMeeting(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'meeting_type' => 'required|in:board,general_assembly_regular,general_assembly_extraordinary,executive_committee',
            'meeting_title' => 'required|string|max:255',
            'meeting_number' => 'nullable|string|max:50',
            'meeting_date' => 'required|date',
            'start_time' => 'nullable|string|max:20',
            'location' => 'required|string|max:255',
            'quorum_required' => 'nullable|integer|min:1|max:100',
            'minutes_text' => 'nullable|string',
            'resolutions' => 'nullable|array',
            'resolutions.*.title' => 'required|string|max:255',
            'resolutions.*.description' => 'required|string',
            'resolutions.*.voting_type' => 'nullable|in:unanimous,majority,declined',
            'attendee_ids' => 'nullable|array',
            'attendee_ids.*' => 'exists:users,id',
        ]);

        return DB::transaction(function () use ($tenantId, $validated, $request) {
            $meetingNumber = $validated['meeting_number'] ?? null;
            if (empty($meetingNumber)) {
                $count = GovernanceMeeting::where('tenant_id', $tenantId)->count() + 1;
                $prefix = match ($validated['meeting_type']) {
                    'board' => 'BM',
                    'general_assembly_regular' => 'GAM-R',
                    'general_assembly_extraordinary' => 'GAM-E',
                    'executive_committee' => 'EXC',
                    default => 'MTG',
                };
                $meetingNumber = $prefix . '-' . date('Y') . '-' . str_pad((string) $count, 2, '0', STR_PAD_LEFT);
            }

            $meeting = GovernanceMeeting::create([
                'tenant_id' => $tenantId,
                'meeting_type' => $validated['meeting_type'],
                'meeting_title' => $validated['meeting_title'],
                'meeting_number' => $meetingNumber,
                'meeting_date' => $validated['meeting_date'],
                'start_time' => $validated['start_time'] ?? '18:00',
                'location' => $validated['location'],
                'quorum_required' => $validated['quorum_required'] ?? 51,
                'quorum_achieved' => false,
                'status' => 'scheduled',
                'approval_status' => 'draft',
                'minutes_text' => $validated['minutes_text'] ?? null,
                'is_locked' => false,
            ]);

            // Create agenda resolutions
            if (!empty($validated['resolutions'])) {
                foreach ($validated['resolutions'] as $index => $resData) {
                    MeetingResolution::create([
                        'meeting_id' => $meeting->id,
                        'resolution_number' => 'RES-' . date('Y') . '-' . str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT),
                        'title' => $resData['title'],
                        'description' => $resData['description'],
                        'voting_type' => $resData['voting_type'] ?? 'majority',
                        'votes_for' => 0,
                        'votes_against' => 0,
                        'abstentions' => 0,
                        'status' => 'draft',
                    ]);
                }
            }

            // Create Attendees
            $attendeeIds = $validated['attendee_ids'] ?? [];
            if (!in_array($request->user()->id, $attendeeIds)) {
                $attendeeIds[] = $request->user()->id;
            }

            foreach ($attendeeIds as $userId) {
                MeetingAttendee::create([
                    'meeting_id' => $meeting->id,
                    'user_id' => $userId,
                    'attendance_status' => 'attended',
                    'signed_digitally' => false,
                    'signed_at' => null,
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Meeting scheduled successfully.',
                'data' => $meeting->load(['resolutions', 'attendees.user']),
            ], 201);
        });
    }

    /**
     * Add a resolution to an existing meeting.
     */
    public function addResolution(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $meeting = GovernanceMeeting::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'required|string',
            'voting_type' => 'nullable|in:unanimous,majority,declined',
        ]);

        $resCount = $meeting->resolutions()->count() + 1;
        $resolutionNumber = 'RES-' . date('Y') . '-' . str_pad((string) $resCount, 2, '0', STR_PAD_LEFT);

        $resolution = MeetingResolution::create([
            'meeting_id' => $meeting->id,
            'resolution_number' => $resolutionNumber,
            'title' => $validated['title'],
            'description' => $validated['description'],
            'voting_type' => $validated['voting_type'] ?? 'majority',
            'votes_for' => 0,
            'votes_against' => 0,
            'abstentions' => 0,
            'status' => 'draft',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Resolution added successfully.',
            'data' => $resolution,
        ], 201);
    }

    /**
     * Cast electronic vote on a resolution (for, against, abstain).
     */
    public function voteResolution(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $resolution = MeetingResolution::whereHas('meeting', function ($q) use ($tenantId) {
            $q->where('tenant_id', $tenantId);
        })->findOrFail($id);

        $validated = $request->validate([
            'vote' => 'required|in:for,against,abstain',
        ]);

        if ($validated['vote'] === 'for') {
            $resolution->increment('votes_for');
        } elseif ($validated['vote'] === 'against') {
            $resolution->increment('votes_against');
        } else {
            $resolution->increment('abstentions');
        }

        $resolution->refresh();

        // Dynamically compute approved / rejected
        if ($resolution->votes_for > $resolution->votes_against) {
            $resolution->status = 'approved';
            $resolution->voting_type = ($resolution->votes_against === 0 && $resolution->abstentions === 0) ? 'unanimous' : 'majority';
        } elseif ($resolution->votes_against > $resolution->votes_for) {
            $resolution->status = 'rejected';
        }
        $resolution->save();

        return response()->json([
            'success' => true,
            'message' => 'Vote cast successfully.',
            'data' => $resolution,
        ]);
    }

    /**
     * Digitally sign meeting minutes by the logged-in attendee.
     */
    public function signMeeting(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $userId = $request->user()->id;

        $meeting = GovernanceMeeting::where('tenant_id', $tenantId)->findOrFail($id);

        $attendee = MeetingAttendee::firstOrCreate([
            'meeting_id' => $meeting->id,
            'user_id' => $userId,
        ], [
            'attendance_status' => 'attended',
        ]);

        $attendee->update([
            'signed_digitally' => true,
            'signed_at' => Carbon::now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Meeting minutes digitally signed successfully.',
            'data' => $meeting->load(['resolutions', 'attendees.user']),
        ]);
    }

    /**
     * Update meeting status, minutes text, or lock status.
     */
    public function updateMeeting(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $meeting = GovernanceMeeting::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'status' => 'nullable|in:scheduled,in_progress,completed,canceled',
            'minutes_text' => 'nullable|string',
            'quorum_achieved' => 'nullable|boolean',
            'is_locked' => 'nullable|boolean',
            'location' => 'nullable|string|max:255',
            'meeting_date' => 'nullable|date',
            'start_time' => 'nullable|string|max:20',
        ]);

        $meeting->update(array_filter($validated, fn($val) => $val !== null));

        return response()->json([
            'success' => true,
            'message' => 'Meeting updated successfully.',
            'data' => $meeting->load(['resolutions', 'attendees.user']),
        ]);
    }

    /**
     * Formal meeting minutes approval & digital signing workflow (draft -> minutes_uploaded -> signed_approved).
     */
    public function approveMeeting(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $meeting = GovernanceMeeting::where('tenant_id', $tenantId)->findOrFail($id);

        if ($meeting->is_locked) {
            return response()->json([
                'success' => false,
                'message' => 'محضر الاجتماع معتمد وموقّع ومقفول مسبقاً.',
            ], 422);
        }

        $validated = $request->validate([
            'approval_status' => 'required|in:minutes_uploaded,signed_approved',
            'minutes_text' => 'required|string|min:10',
            'quorum_achieved' => 'nullable|boolean',
        ]);

        $isSigned = $validated['approval_status'] === 'signed_approved';

        $meeting->update([
            'approval_status' => $validated['approval_status'],
            'minutes_text' => $validated['minutes_text'],
            'quorum_achieved' => $request->has('quorum_achieved') ? $request->boolean('quorum_achieved') : true,
            'status' => $isSigned ? 'completed' : $meeting->status,
            'signed_by' => $isSigned ? $request->user()?->name : null,
            'signed_at' => $isSigned ? now() : null,
            'is_locked' => $isSigned,
        ]);

        return response()->json([
            'success' => true,
            'message' => $isSigned
                ? 'تم اعتماد وتوقيع محضر الاجتماع وقفله رسمياً.'
                : 'تم حفظ مسودة محضر الاجتماع بانتظار التوقيع النهائي.',
            'data' => $meeting->fresh(['resolutions', 'attendees.user']),
        ]);
    }

    /**
     * Seed official published NCNP governance standards (unassessed at 0% — zero fake scores).
     */
    public function seedNcnpStandards(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        if (NcnpComplianceTracker::where('tenant_id', $tenantId)->exists()) {
            return response()->json([
                'success' => true,
                'message' => 'معايير المركز الوطني مهيأة مسبقاً لهذه الجمعية.',
                'data' => NcnpComplianceTracker::where('tenant_id', $tenantId)->get(),
            ]);
        }

        $officialStandards = [
            ['standard_code' => 'NCNP-C1', 'standard_name' => 'تشكيل مجلس الإدارة والجمعية العمومية وفق اللائحة الأساسية', 'dimension' => 'compliance_commitment'],
            ['standard_code' => 'NCNP-C2', 'standard_name' => 'الالتزام بالأنظمة واللوائح وحفظ محاضر الاجتماعات المعتمدة', 'dimension' => 'compliance_commitment'],
            ['standard_code' => 'NCNP-T1', 'standard_name' => 'نشر التقارير السنوية والسياسات واللائحة الأساسية في البوابة', 'dimension' => 'transparency_disclosure'],
            ['standard_code' => 'NCNP-T2', 'standard_name' => 'الإفصاح عن أعضاء مجلس الإدارة وقنوات التواصل والشكاوى', 'dimension' => 'transparency_disclosure'],
            ['standard_code' => 'NCNP-F1', 'standard_name' => 'اعتماد القوائم المالية المدققة ومطابقة الحسابات البنكية', 'dimension' => 'financial_safety'],
            ['standard_code' => 'NCNP-F2', 'standard_name' => 'الالتزام بضوابط الصرف ومراكز التكلفة والفصل بين الصلاحيات', 'dimension' => 'financial_safety'],
        ];

        foreach ($officialStandards as $std) {
            NcnpComplianceTracker::create([
                'tenant_id' => $tenantId,
                'standard_code' => $std['standard_code'],
                'standard_name' => $std['standard_name'],
                'dimension' => $std['dimension'],
                'status' => 'under_review',
                'achieved_score' => 0,
                'is_locked' => false,
            ]);
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'governance',
                'create',
                'تهيئة مصفوفة معايير الحوكمة المنشورة للمركز الوطني (NCNP — 6 معايير بانتظار التقييم والأدلة)',
                ['standards_count' => count($officialStandards)]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تحميل معايير الحوكمة المنشورة للمركز الوطني بنجاح (بانتظار التقييم وإرفاق الأدلة).',
            'data' => NcnpComplianceTracker::where('tenant_id', $tenantId)->get(),
        ], 201);
    }

    /**
     * List compliance calendar deadlines (license, general assembly, financial statements, NCNP reports).
     */
    public function listDeadlines(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $rows = DB::table('governance_compliance_deadlines')
            ->where('tenant_id', $tenantId)
            ->orderBy('due_date', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $rows,
        ]);
    }

    /**
     * Create a compliance deadline in the Governance Compliance Calendar.
     */
    public function storeDeadline(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'category' => 'required|in:license,general_assembly,financial_statements,ncnp_report,other',
            'due_date' => 'required|date',
            'owner_name' => 'nullable|string|max:150',
            'evidence_url' => 'nullable|string|max:500',
            'notes' => 'nullable|string|max:1000',
        ]);

        $id = DB::table('governance_compliance_deadlines')->insertGetId([
            'tenant_id' => $tenantId,
            'title' => $validated['title'],
            'category' => $validated['category'],
            'due_date' => $validated['due_date'],
            'status' => 'pending',
            'owner_name' => $validated['owner_name'] ?? $request->user()?->name,
            'evidence_url' => $validated['evidence_url'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'governance',
                'create',
                "إضافة التزام في تقويم الامتثال: {$validated['title']} (تاريخ الاستحقاق: {$validated['due_date']})",
                ['deadline_id' => $id, 'category' => $validated['category']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تمت إضافة الالتزام إلى تقويم الامتثال بنجاح.',
            'data' => DB::table('governance_compliance_deadlines')->where('id', $id)->first(),
        ], 201);
    }

    /**
     * Mark a compliance deadline completed or update its evidence/status.
     */
    public function updateDeadline(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $row = DB::table('governance_compliance_deadlines')->where('tenant_id', $tenantId)->where('id', $id)->first();
        if (!$row) {
            return response()->json(['success' => false, 'message' => 'الالتزام غير موجود.'], 404);
        }

        $validated = $request->validate([
            'status' => 'required|in:pending,completed,overdue',
            'evidence_url' => 'nullable|string|max:500',
            'notes' => 'nullable|string|max:1000',
        ]);

        DB::table('governance_compliance_deadlines')->where('id', $id)->update([
            'status' => $validated['status'],
            'evidence_url' => $validated['evidence_url'] ?? $row->evidence_url,
            'notes' => $validated['notes'] ?? $row->notes,
            'updated_at' => now(),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'governance',
                'update',
                "تحديث حالة التزام الحوكمة ({$row->title}) إلى {$validated['status']}",
                ['deadline_id' => $id, 'status' => $validated['status']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث حالة الالتزام بنجاح.',
            'data' => DB::table('governance_compliance_deadlines')->where('id', $id)->first(),
        ]);
    }
}

