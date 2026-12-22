<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CostCenter extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'center_code',
        'center_name',
        'category',
        'allocated_budget',
        'is_active',
    ];

    protected $casts = [
        'allocated_budget' => 'float',
        'is_active' => 'boolean',
    ];

    public function journalLines()
    {
        return $this->hasMany(JournalEntryLine::class);
    }
}
