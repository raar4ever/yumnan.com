<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DonationCart extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'cart_token',
        'donor_name',
        'donor_phone',
        'donor_email',
        'program_name',
        'amount',
        'is_gift',
        'recipient_name',
        'recipient_phone',
        'occasion',
        'gift_message',
        'gift_card_theme',
        'status',
        'abandoned_at',
        'last_reminded_at',
        'reminder_count',
        'completed_at',
        'receipt_voucher_id',
    ];

    protected $casts = [
        'amount' => 'float',
        'is_gift' => 'boolean',
        'abandoned_at' => 'datetime',
        'last_reminded_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function receiptVoucher()
    {
        return $this->belongsTo(ReceiptVoucher::class, 'receipt_voucher_id');
    }
}
