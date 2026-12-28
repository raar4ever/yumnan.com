<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $fillable = [
        'tenant_id',
        'code',
        'barcode',
        'name',
        'category_id',
        'default_unit_id',
        'standard_value',
        'track_expiry',
        'is_active',
    ];

    protected $casts = [
        'standard_value' => 'float',
        'track_expiry' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function category()
    {
        return $this->belongsTo(ReferenceList::class, 'category_id');
    }

    public function defaultUnit()
    {
        return $this->belongsTo(ReferenceList::class, 'default_unit_id');
    }
}
