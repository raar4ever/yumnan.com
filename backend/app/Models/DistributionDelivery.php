<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DistributionDelivery extends Model
{
    protected $fillable = [
        'tenant_id',
        'program_id',
        'beneficiary_id',
        'warehouse_id',
        'inventory_item_id',
        'inventory_transaction_id',
        'journal_entry_id',
        'pickup_code',
        'quantity',
        'unit_cost',
        'total_cost',
        'recipient_name',
        'recipient_relation',
        'recipient_national_id_masked',
        'is_supervisor_override',
        'override_reason',
        'override_by_user_id',
        'delivered_by_user_id',
        'delivered_by_name',
        'delivered_at',
        'period_key',
        'next_eligible_at',
        'status',
        'reversed_at',
        'reversed_by_user_id',
        'reversed_by_name',
        'reversal_reason',
        'reversal_journal_entry_id',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'unit_cost' => 'float',
        'total_cost' => 'float',
        'is_supervisor_override' => 'boolean',
        'delivered_at' => 'datetime',
        'reversed_at' => 'datetime',
        'next_eligible_at' => 'date:Y-m-d',
    ];

    public function program()
    {
        return $this->belongsTo(DistributionProgram::class, 'program_id');
    }

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }

    public function warehouse()
    {
        return $this->belongsTo(Warehouse::class);
    }

    public function inventoryItem()
    {
        return $this->belongsTo(InventoryItem::class);
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class, 'journal_entry_id');
    }
}
