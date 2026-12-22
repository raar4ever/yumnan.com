<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Donor extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'donor_type',
        'name',
        'phone',
        'email',
        'donor_tier',
        'total_contributions',
    ];

    protected $casts = [
        'total_contributions' => 'float',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
