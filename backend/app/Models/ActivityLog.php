<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ActivityLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'user_id',
        'user_name',
        'module',
        'action',
        'description',
        'details',
        'ip_address',
    ];

    protected $casts = [
        'details' => 'array',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Fast helper method to record an activity log
     */
    public static function record(
        int $tenantId,
        string $module,
        string $action,
        string $description,
        ?array $details = null,
        ?User $user = null,
        ?string $ip = null
    ): self {
        $currentUser = $user ?? auth('sanctum')->user() ?? auth()->user();
        return self::create([
            'tenant_id' => $tenantId,
            'user_id' => $currentUser?->id,
            'user_name' => $currentUser?->name ?? 'النظام الآلي (System Engine)',
            'module' => $module,
            'action' => $action,
            'description' => $description,
            'details' => $details,
            'ip_address' => $ip ?? request()?->ip() ?? '127.0.0.1',
        ]);
    }
}
