<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BeneficiaryEntitlement extends Model
{
    protected $fillable = [
        'tenant_id',
        'beneficiary_id',
        'aid_request_id',
        'aid_disbursement_id',
        'inventory_item_id',
        'warehouse_id',
        'basket_template_id',
        'entitlement_type',
        'title',
        'quantity',
        'amount',
        'pickup_code',
        'pickup_date',
        'pickup_time_window',
        'pickup_location',
        'status',
        'delivered_at',
        'delivered_by_user_id',
        'delivered_by_name',
        'identification_method',
        'journal_entry_id',
        'voucher_number',
        'inventory_transaction_id',
        'notes',
    ];

    protected $casts = [
        'quantity' => 'float',
        'amount' => 'float',
        'pickup_date' => 'date',
        'delivered_at' => 'datetime',
    ];

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }

    public function inventoryItem()
    {
        return $this->belongsTo(InventoryItem::class);
    }

    public function aidDisbursement()
    {
        return $this->belongsTo(AidDisbursement::class);
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }
}
