<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InventoryItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'warehouse_id',
        'product_id',
        'category_id',
        'unit_id',
        'supplier_id',
        'item_code',
        'item_name',
        'unit_of_measure',
        'current_stock',
        'reorder_level',
        'estimated_unit_value',
        'batch_number',
        'expiry_date',
    ];

    protected $casts = [
        'current_stock' => 'integer',
        'reorder_level' => 'integer',
        'estimated_unit_value' => 'float',
        'expiry_date' => 'date:Y-m-d',
    ];

    protected $appends = [
        'current_quantity',
        'min_reorder_level',
        'cost_per_unit',
        'total_stock_value',
        'warehouse_location',
        'category',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function transactions()
    {
        return $this->hasMany(InventoryTransaction::class, 'item_id');
    }

    public function getCurrentQuantityAttribute(): int
    {
        return (int) $this->current_stock;
    }

    public function getMinReorderLevelAttribute(): int
    {
        return (int) $this->reorder_level;
    }

    public function getCostPerUnitAttribute(): float
    {
        return (float) $this->estimated_unit_value;
    }

    public function warehouse()
    {
        return $this->belongsTo(Warehouse::class);
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function categoryRef()
    {
        return $this->belongsTo(ReferenceList::class, 'category_id');
    }

    public function unitRef()
    {
        return $this->belongsTo(ReferenceList::class, 'unit_id');
    }

    public function getCategoryAttribute(): string
    {
        return $this->categoryRef?->name_ar ?: 'عام';
    }

    public function supplier()
    {
        return $this->belongsTo(Supplier::class);
    }

    public function getWarehouseLocationAttribute(): string
    {
        return $this->warehouse?->name ?: '—';
    }

    public function getTotalStockValueAttribute(): float
    {
        return (float) ($this->current_stock * $this->estimated_unit_value);
    }
}
