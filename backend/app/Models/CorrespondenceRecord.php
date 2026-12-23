<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CorrespondenceRecord extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'tracking_number',
        'type',
        'category',
        'subject',
        'source_or_destination',
        'security_level',
        'urgency_level',
        'correspondence_date',
        'due_date',
        'reminder_date',
        'parent_correspondence_id',
        'summary',
        'action_required',
        'assigned_department',
        'assigned_to',
        'letter_content',
        'signatory_title',
        'signatory_name',
        'attachment_url',
        'status',
    ];

    protected $casts = [
        'correspondence_date' => 'date:Y-m-d',
        'due_date' => 'date:Y-m-d',
    ];

    protected $appends = [
        'reference_number',
        'direction',
        'external_party',
        'confidentiality_level',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function getReferenceNumberAttribute(): string
    {
        return $this->attributes['tracking_number'] ?? '';
    }

    public function setReferenceNumberAttribute($value): void
    {
        $this->attributes['tracking_number'] = $value;
    }

    public function getDirectionAttribute(): string
    {
        $type = $this->attributes['type'] ?? 'incoming';
        return match ($type) {
            'outgoing' => 'outward',
            'incoming' => 'inward',
            'internal' => 'internal',
            default => 'inward',
        };
    }

    public function setDirectionAttribute($value): void
    {
        $this->attributes['type'] = match ($value) {
            'outward', 'outgoing' => 'outgoing',
            'internal' => 'internal',
            default => 'incoming',
        };
    }

    public function getExternalPartyAttribute(): string
    {
        return $this->attributes['source_or_destination'] ?? '';
    }

    public function setExternalPartyAttribute($value): void
    {
        $this->attributes['source_or_destination'] = $value;
    }

    public function getConfidentialityLevelAttribute(): string
    {
        $sec = $this->attributes['security_level'] ?? 'normal';
        return match ($sec) {
            'confidential', 'secret' => 'secret',
            'top_secret' => 'top_secret',
            default => 'normal',
        };
    }

    public function setConfidentialityLevelAttribute($value): void
    {
        $this->attributes['security_level'] = match ($value) {
            'secret', 'confidential' => 'confidential',
            'top_secret' => 'top_secret',
            default => 'normal',
        };
    }
}

