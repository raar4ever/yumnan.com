<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WaqfLease extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'awqaf_asset_id',
        'waqf_tenant_id',
        'waqf_unit_id',
        'contract_number',
        'ejar_contract_ref',
        'tenant_name',
        'tenant_id_number',
        'tenant_phone',
        'unit_name',
        'annual_rent',
        'payment_frequency',
        'start_date',
        'end_date',
        'total_due',
        'total_collected',
        'status',
        'notes',
    ];

    protected $casts = [
        'annual_rent' => 'float',
        'total_due' => 'float',
        'total_collected' => 'float',
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function awqafAsset()
    {
        return $this->belongsTo(AwqafAsset::class, 'awqaf_asset_id');
    }

    public function installments()
    {
        return $this->hasMany(WaqfLeaseInstallment::class, 'waqf_lease_id')->orderBy('installment_number');
    }
}
