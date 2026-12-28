<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Donor extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'donor_number',
        'donor_type',
        'name',
        'phone',
        'email',
        'city',
        'notes',
        'tags',
        'last_thanked_at',
        'donor_tier',
        'total_contributions',
    ];

    protected $casts = [
        'total_contributions' => 'float',
        'last_thanked_at' => 'datetime',
        'tags' => 'array',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
