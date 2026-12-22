<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MeetingAttendee extends Model
{
    use HasFactory;

    protected $fillable = [
        'meeting_id',
        'user_id',
        'attendance_status',
        'signed_digitally',
        'signed_at',
    ];

    protected $casts = [
        'signed_digitally' => 'boolean',
        'signed_at' => 'datetime',
    ];

    public function meeting()
    {
        return $this->belongsTo(GovernanceMeeting::class, 'meeting_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
