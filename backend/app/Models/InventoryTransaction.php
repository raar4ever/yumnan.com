<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InventoryTransaction extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'item_id',
        'donor_id',
        'beneficiary_id',
        'pickup_code',
        'recipient_name',
        'supplier_id',
        'source_warehouse_id',
        'destination_warehouse_id',
        'transaction_type',
        'quantity',
        'unit_cost',
        'batch_number',
        'expiry_date',
        'related_voucher_id',
        'created_by',
        'journal_entry_id',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'unit_cost' => 'float',
        'expiry_date' => 'date:Y-m-d',
    ];

    public function donor()
    {
        return $this->belongsTo(Donor::class, 'donor_id');
    }

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }

    public function item()
    {
        return $this->belongsTo(InventoryItem::class, 'item_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }
}
