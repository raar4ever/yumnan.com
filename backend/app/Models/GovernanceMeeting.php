<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class GovernanceMeeting extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'meeting_type',
        'meeting_title',
        'meeting_number',
        'meeting_date',
        'start_time',
        'location',
        'quorum_required',
        'quorum_achieved',
        'status',
        'approval_status',
        'minutes_text',
        'signed_by',
        'signed_at',
        'is_locked',
    ];

    protected $casts = [
        'meeting_date' => 'date',
        'signed_at' => 'datetime',
        'quorum_achieved' => 'boolean',
        'is_locked' => 'boolean',
        'quorum_required' => 'integer',
    ];

    public function resolutions()
    {
        return $this->hasMany(MeetingResolution::class, 'meeting_id');
    }

    public function attendees()
    {
        return $this->hasMany(MeetingAttendee::class, 'meeting_id');
    }
}
