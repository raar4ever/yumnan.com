<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AwqafAsset extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'waqf_name',
        'waqf_deed_number',
        'cost_center_id',
        'annual_rental_value',
        'waqf_condition_text',
    ];

    protected $casts = [
        'annual_rental_value' => 'float',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function costCenter()
    {
        return $this->belongsTo(CostCenter::class);
    }

    public function leases()
    {
        return $this->hasMany(WaqfLease::class, 'awqaf_asset_id');
    }
}
