<?php

namespace App\Models;

use App\Enums\ParticipantStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Un amigo secreto de un grupo. Mientras no se sortea, sus integrantes dicen si
 * participan; al sortearlo, a cada uno le toca regalarle a otro y solo él lo sabe.
 *
 * Participar, sortear y salir pasa por `SecretSantaService`.
 */
class SecretSanta extends Model
{
    use HasFactory;

    protected $fillable = [
        'group_id',
        'created_by_id',
        'name',
        'budget',
        'exchange_date',
        'drawn_at',
        'reminded_at',
    ];

    protected function casts(): array
    {
        return [
            'budget' => 'integer',
            'exchange_date' => 'date',
            'drawn_at' => 'datetime',
            'reminded_at' => 'datetime',
        ];
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    /**
     * Quienes participan y quienes todavía no responden.
     */
    public function participants(): HasMany
    {
        return $this->hasMany(SecretSantaParticipant::class);
    }

    public function isDrawn(): bool
    {
        return $this->drawn_at !== null;
    }

    public function participantFor(User $user): ?SecretSantaParticipant
    {
        return $this->participants()->where('user_id', $user->id)->first();
    }

    /**
     * Cuántos participan y cuántos no han respondido.
     */
    public function scopeWithParticipantCounts(Builder $query): Builder
    {
        return $query->withCount([
            'participants' => fn ($query) => $query->where('status', ParticipantStatus::ACCEPTED->label()),
            'participants as pending_count' => fn ($query) => $query->where('status', ParticipantStatus::PENDING->label()),
        ]);
    }
}
