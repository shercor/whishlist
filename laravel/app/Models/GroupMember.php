<?php

namespace App\Models;

use App\Enums\GroupMemberStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Una persona en un grupo, o invitada a él.
 */
class GroupMember extends Model
{
    use HasFactory;

    protected $fillable = [
        'group_id',
        'user_id',
        'invited_by_id',
        'status',
        'is_admin',
        'responded_at',
    ];

    protected function casts(): array
    {
        return [
            'is_admin' => 'boolean',
            'responded_at' => 'datetime',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function invitedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by_id');
    }

    public function isAccepted(): bool
    {
        return $this->status === GroupMemberStatus::ACCEPTED->label();
    }

    public function scopeAccepted(Builder $query): Builder
    {
        return $query->where('status', GroupMemberStatus::ACCEPTED->label());
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', GroupMemberStatus::PENDING->label());
    }

    public function scopeAdmins(Builder $query): Builder
    {
        return $query->accepted()->where('is_admin', true);
    }
}
