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
        'id_document_url',
        'id_document_name',
        'relationship',
        'birth_date',
        'has_disability',
    ];

    protected $casts = [
        'birth_date' => 'date:Y-m-d',
        'has_disability' => 'boolean',
    ];

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }
}
