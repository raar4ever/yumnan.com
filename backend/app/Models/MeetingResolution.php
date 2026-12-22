<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MeetingResolution extends Model
{
    use HasFactory;

    protected $fillable = [
        'meeting_id',
        'resolution_number',
        'title',
        'description',
        'voting_type',
        'votes_for',
        'votes_against',
        'abstentions',
        'status',
    ];

    protected $casts = [
        'votes_for' => 'integer',
        'votes_against' => 'integer',
        'abstentions' => 'integer',
    ];

    public function meeting()
    {
        return $this->belongsTo(GovernanceMeeting::class, 'meeting_id');
    }
}
