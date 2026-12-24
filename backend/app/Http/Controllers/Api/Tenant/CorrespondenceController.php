<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\CorrespondenceRecord;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CorrespondenceController extends Controller
{
    /**
     * Get official communications records and metrics.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $query = CorrespondenceRecord::where('tenant_id', $tenantId);

        if ($request->filled('direction')) {
            $dir = $request->query('direction');
            if ($dir === 'inward') {
                $query->whereIn('type', ['incoming', 'inward']);
            } elseif ($dir === 'outward') {
                $query->whereIn('type', ['outgoing', 'outward']);
            } elseif ($dir === 'internal') {
                $query->where('type', 'internal');
            }
        }

        if ($request->filled('confidentiality_level')) {
            $query->where('security_level', $request->query('confidentiality_level'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = '%' . $request->query('search') . '%';
            $query->where(function ($q) use ($search) {
                $q->where('subject', 'like', $search)
                  ->orWhere('tracking_number', 'like', $search)
                  ->orWhere('source_or_destination', 'like', $search);
            });
        }

        $records = $query->orderBy('created_at', 'desc')->get();

        $allRecords = CorrespondenceRecord::where('tenant_id', $tenantId)->get();

        return response()->json([
            'success' => true,
            'data' => [
                'records' => $records,
                'metrics' => [
                    'total_correspondence' => $allRecords->count(),
                    'inward_count' => $allRecords->whereIn('type', ['incoming', 'inward'])->count(),
                    'outward_count' => $allRecords->whereIn('type', ['outgoing', 'outward'])->count(),
                    'internal_count' => $allRecords->where('type', 'internal')->count(),
                    'urgent_count' => $allRecords->filter(function ($r) {
                        return in_array($r->urgency_level, ['urgent', 'immediate']) ||
                               in_array($r->security_level, ['top_secret', 'confidential']);
                    })->count(),
                    'pending_action_count' => $allRecords->filter(function ($r) {
                        return !in_array($r->status, ['completed', 'closed', 'archived'], true);
                    })->count(),
                ],
            ],
        ]);
    }

    /**
     * Store new official correspondence record.
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'reference_number' => 'nullable|string|max:100',
            'direction' => 'required|in:inward,outward,internal,incoming,outgoing',
            'category' => 'required|string|max:100',
            'subject' => 'required|string|max:255',
            'external_party' => 'required|string|max:255',
            'confidentiality_level' => 'required|in:normal,secret,top_secret,confidential',
            'urgency_level' => 'required|in:normal,urgent,immediate',
            'correspondence_date' => 'required|date',
            'due_date' => 'nullable|date',
            'reminder_date' => 'nullable|date',
            'parent_correspondence_id' => 'nullable|exists:correspondence_records,id',
            'summary' => 'nullable|string|max:2000',
            'action_required' => 'nullable|string|max:255',
            'assigned_department' => 'nullable|string|max:100',
            'assigned_to' => 'nullable|string|max:150',
            'letter_content' => 'nullable|string|max:10000',
            'signatory_title' => 'nullable|string|max:100',
            'signatory_name' => 'nullable|string|max:150',
            'attachment_url' => 'nullable|string|max:500',
            'attachment_file' => 'nullable|file|mimes:pdf,jpg,jpeg,png,webp,doc,docx,xlsx|max:10240',
        ]);

        $attachmentUrl = $validated['attachment_url'] ?? null;
        if ($request->hasFile('attachment_file')) {
            $file = $request->file('attachment_file');
            $dir = public_path('uploads/correspondence');
            if (!is_dir($dir)) {
                mkdir($dir, 0775, true);
            }
            $filename = 'corr-' . $tenantId . '-' . time() . '.' . strtolower($file->getClientOriginalExtension() ?: 'pdf');
            $file->move($dir, $filename);
            $attachmentUrl = rtrim($request->getSchemeAndHttpHost(), '/') . '/uploads/correspondence/' . $filename;
        }

        $trackingNumber = $validated['reference_number'] ?? ('CORR-' . date('Y') . '-' . str_pad((string) rand(100, 9999), 4, '0', STR_PAD_LEFT));

        $record = CorrespondenceRecord::create([
            'tenant_id' => $tenantId,
            'tracking_number' => $trackingNumber,
            'type' => match ($validated['direction']) {
                'outward', 'outgoing' => 'outgoing',
                'internal' => 'internal',
                default => 'incoming',
            },
            'category' => $validated['category'],
            'subject' => $validated['subject'],
            'source_or_destination' => $validated['external_party'],
            'security_level' => match ($validated['confidentiality_level']) {
                'secret', 'confidential' => 'confidential',
                'top_secret' => 'top_secret',
                default => 'normal',
            },
            'urgency_level' => $validated['urgency_level'],
            'correspondence_date' => $validated['correspondence_date'],
            'due_date' => $validated['due_date'] ?? null,
            'reminder_date' => $validated['reminder_date'] ?? null,
            'parent_correspondence_id' => $validated['parent_correspondence_id'] ?? null,
            'summary' => $validated['summary'] ?? null,
            'action_required' => $validated['action_required'] ?? null,
            'assigned_department' => $validated['assigned_department'] ?? null,
            'assigned_to' => $validated['assigned_to'] ?? null,
            'letter_content' => $validated['letter_content'] ?? null,
            'signatory_title' => $validated['signatory_title'] ?? 'المدير التنفيذي',
            'signatory_name' => $validated['signatory_name'] ?? $request->user()->name,
            'attachment_url' => $attachmentUrl,
            'status' => 'registered',
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'correspondence',
                'create',
                "قيد مراسلة جديدة ({$record->reference_number}): {$record->subject}",
                ['correspondence_id' => $record->id, 'type' => $record->correspondence_type]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'Correspondence recorded successfully',
            'data' => $record,
        ], 201);
    }

    /**
     * Refer/dispatch correspondence to a department/employee.
     */
    public function refer(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'assigned_department' => 'required|string|max:100',
            'assigned_to' => 'nullable|string|max:150',
            'action_required' => 'required|string|max:255',
            'due_date' => 'nullable|date',
            'notes' => 'nullable|string|max:1000',
        ]);

        $record = CorrespondenceRecord::where('tenant_id', $tenantId)->findOrFail($id);

        $existingSummary = $record->summary ? ($record->summary . "\n---\n") : '';
        $referralLog = "[" . date('Y-m-d H:i') . "] إحالة إلى " . $validated['assigned_department'] . 
                       ($validated['assigned_to'] ? " (" . $validated['assigned_to'] . ")" : "") . 
                       " - الإجراء: " . $validated['action_required'] . 
                       ($validated['notes'] ? " | توجيه: " . $validated['notes'] : "");

        $record->update([
            'assigned_department' => $validated['assigned_department'],
            'assigned_to' => $validated['assigned_to'] ?? $record->assigned_to,
            'action_required' => $validated['action_required'],
            'due_date' => $validated['due_date'] ?? $record->due_date,
            'summary' => $existingSummary . $referralLog,
            'status' => 'referred',
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'correspondence',
                'update',
                "إحالة المراسلة ({$record->reference_number}) إلى {$validated['assigned_department']}",
                ['correspondence_id' => $record->id, 'department' => $validated['assigned_department']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'Correspondence referred successfully',
            'data' => $record,
        ]);
    }

    /**
     * Update correspondence status.
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'status' => 'required|in:draft,sent,received,under_review,referred,replied,archived,completed',
            'notes' => 'nullable|string|max:500',
        ]);

        $record = CorrespondenceRecord::where('tenant_id', $tenantId)->findOrFail($id);
        $record->update(['status' => $validated['status']]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'correspondence',
                'update',
                "تحديث حالة المراسلة ({$record->reference_number}) إلى ({$validated['status']})",
                ['correspondence_id' => $record->id, 'status' => $validated['status']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'Correspondence status updated',
            'data' => $record,
        ]);
    }

    /**
     * Get specific correspondence with tenant letterhead details.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $record = CorrespondenceRecord::where('tenant_id', $tenantId)->findOrFail($id);
        $tenant = Tenant::find($tenantId);

        return response()->json([
            'success' => true,
            'data' => [
                'record' => $record,
                'tenant' => [
                    'name' => $tenant->name ?? 'الجمعية الأهلية للخدمات الإنسانية',
                    'license_number' => $tenant->license_number ?? '1042',
                    'ncnp_supervised' => true,
                    'national_address' => $tenant->national_address ?? 'الرياض - المملكة العربية السعودية',
                ],
            ],
        ]);
    }
}

