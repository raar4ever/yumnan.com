<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AdminAuditLog extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'admin_user_id',
        'admin_name',
        'action',
        'target_type',
        'target_id',
        'summary',
        'ip_address',
        'created_at',
    ];

    protected $casts = [
        'created_at' => 'datetime',
    ];

    public static function record(string $action, string $summary, ?string $targetType = null, ?int $targetId = null): self
    {
        $user = auth('sanctum')->user() ?? auth()->user();

        return self::create([
            'admin_user_id' => $user?->id,
            'admin_name' => $user?->name ?? 'مدير المنصة',
            'action' => $action,
            'target_type' => $targetType,
            'target_id' => $targetId,
            'summary' => $summary,
            'ip_address' => request()?->ip() ?? '127.0.0.1',
            'created_at' => now(),
        ]);
    }
}
