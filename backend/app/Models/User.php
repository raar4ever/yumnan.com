<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, HasRoles;

    protected string $guard_name = 'web';

    protected $fillable = [
        'tenant_id',
        'name',
        'national_id',
        'email',
        'phone',
        'password',
        'user_type',
        'is_active',
        'must_change_password',
        'invited_at',
        'invite_accepted_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
            'invited_at' => 'datetime',
            'invite_accepted_at' => 'datetime',
        ];
    }

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function isSuperAdmin(): bool
    {
        return $this->user_type === 'super_admin';
    }

    public function getTenantIdAttribute(): ?int
    {
        $val = $this->attributes['tenant_id'] ?? null;
        if (!$val && $this->isSuperAdmin()) {
            $headerTenant = request()?->header('X-Tenant-ID');
            return $headerTenant ? (int) $headerTenant : 1;
        }
        return $val ? (int) $val : null;
    }

    public function getEffectiveTenant(): ?Tenant
    {
        if ($this->attributes['tenant_id'] ?? null) {
            return $this->tenant;
        }
        if ($this->isSuperAdmin()) {
            $id = request()?->header('X-Tenant-ID') ?: 1;
            return Tenant::find($id);
        }
        return null;
    }
}
