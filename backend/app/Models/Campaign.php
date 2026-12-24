<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Campaign extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'code',
        'title',
        'title_en',
        'description',
        'description_en',
        'goal_amount',
        'target_beneficiaries',
        'raised_amount',
        'start_date',
        'end_date',
        'cost_center_id',
        'restriction_type',
        'is_published_on_portal',
        'status',
    ];

    protected $casts = [
        'goal_amount' => 'float',
        'raised_amount' => 'float',
        'target_beneficiaries' => 'integer',
        'is_published_on_portal' => 'boolean',
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
    ];

    protected $appends = ['completion_percentage', 'remaining_amount'];

    public function costCenter()
    {
        return $this->belongsTo(CostCenter::class);
    }

    public function vouchers()
    {
        return $this->hasMany(ReceiptVoucher::class, 'campaign_id');
    }

    public function getCompletionPercentageAttribute(): float
    {
        if ($this->goal_amount <= 0) {
            return 0.0;
        }
        return round(min(100, ($this->raised_amount / $this->goal_amount) * 100), 1);
    }

    public function getRemainingAmountAttribute(): float
    {
        return max(0.0, round($this->goal_amount - $this->raised_amount, 2));
    }
}
