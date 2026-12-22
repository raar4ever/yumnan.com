<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TransparencyDisclosure extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'title',
        'document_type',
        'year',
        'file_url',
        'published_date',
        'is_public',
        'description',
    ];

    protected $casts = [
        'year' => 'integer',
        'is_public' => 'boolean',
        'published_date' => 'date',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
