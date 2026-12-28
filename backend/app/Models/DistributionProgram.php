<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DistributionProgram extends Model
{
    protected $fillable = [
        'tenant_id',
        'name',
        'inventory_item_id',
        'warehouse_id',
        'period_days',
        'period_mode',
        'cycle_start_date',
        'cycle_end_date',
        'double_basket_threshold',
        'low_stock_alert_threshold',
        'is_active',
        'is_default',
    ];

    protected $casts = [
        'period_days' => 'integer',
        'double_basket_threshold' => 'integer',
        'low_stock_alert_threshold' => 'integer',
        'is_active' => 'boolean',
        'is_default' => 'boolean',
        'cycle_start_date' => 'date:Y-m-d',
        'cycle_end_date' => 'date:Y-m-d',
    ];

    public function inventoryItem()
    {
        return $this->belongsTo(InventoryItem::class);
    }

    public function warehouse()
    {
        return $this->belongsTo(Warehouse::class);
    }

    public function deliveries()
    {
        return $this->hasMany(DistributionDelivery::class, 'program_id');
    }
}
