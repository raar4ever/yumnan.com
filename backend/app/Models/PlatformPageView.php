<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformPageView extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'path',
        'page_title',
        'referrer',
        'referrer_host',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'device_type',
        'browser',
        'os',
        'visitor_hash',
        'ip_address',
        'created_at',
    ];

    protected $casts = [
        'created_at' => 'datetime',
    ];
}
