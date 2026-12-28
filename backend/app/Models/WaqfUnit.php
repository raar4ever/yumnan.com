<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WaqfUnit extends Model
{
    protected $fillable = [
        'tenant_id',
        'awqaf_asset_id',
        'unit_code',
        'unit_name',
        'unit_type',
        'annual_rent',
        'status',
    ];

    protected $casts = [
        'annual_rent' => 'float',
    ];

    public function awqafAsset()
    {
        return $this->belongsTo(AwqafAsset::class, 'awqaf_asset_id');
    }
}
