<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class BeneficiaryDependent extends Model
{
    use HasFactory;

    protected $fillable = [
        'beneficiary_id',
        'dependent_name',
        'national_id',
        'relationship',
        'birth_date',
        'has_disability',
    ];

    protected $casts = [
        'birth_date' => 'date',
        'has_disability' => 'boolean',
    ];

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }
}
