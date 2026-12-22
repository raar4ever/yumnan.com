<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformBroadcast extends Model
{
    protected $fillable = [
        'title',
        'message',
        'channel',
        'target_audience',
        'severity',
        'recipients_count',
        'sent_by',
        'sent_at',
        'is_active',
    ];

    protected $casts = [
        'recipients_count' => 'integer',
        'is_active' => 'boolean',
        'sent_at' => 'datetime',
    ];
}
