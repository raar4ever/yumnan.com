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
        'nazir_employee_id',
        'nazir_board_member_id',
        'nazir_name',
        'nazir_phone',
        'cost_center_id',
        'annual_rental_value',
        'market_valuation',
        'valuation_date',
        'annual_depreciation_rate',
        'accumulated_depreciation',
        'maintenance_reserve_rate',
        'maintenance_reserve_balance',
        'waqf_condition_text',
    ];

    protected $casts = [
        'annual_rental_value' => 'float',
        'market_valuation' => 'float',
        'valuation_date' => 'date:Y-m-d',
        'annual_depreciation_rate' => 'float',
        'accumulated_depreciation' => 'float',
        'maintenance_reserve_rate' => 'float',
        'maintenance_reserve_balance' => 'float',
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
