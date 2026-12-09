<?php

namespace App\Models;

use App\Enums\ParticipantStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Una persona en un amigo secreto, o invitada a él.
 *
 * `gives_to_id` dice a quién le regala, y es lo único secreto del amigo secreto:
 * la API se lo muestra a esta persona y a nadie más, tampoco a quien lo organizó.
 */
class SecretSantaParticipant extends Model
{
    use HasFactory;

    protected $fillable = [
        'secret_santa_id',
        'user_id',
        'status',
        'wishlist_id',
        'gives_to_id',
        'responded_at',
    ];

    protected function casts(): array
    {
        return [
            'responded_at' => 'datetime',
        ];
    }

    public function secretSanta(): BelongsTo
    {
        return $this->belongsTo(SecretSanta::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * La lista que eligió para quien le regala.
     */
    public function wishlist(): BelongsTo
    {
        return $this->belongsTo(Wishlist::class);
    }

    /**
     * A quién le regala.
     */
    public function givesTo(): BelongsTo
    {
        return $this->belongsTo(self::class, 'gives_to_id');
    }

    /**
     * Quién le regala a esta persona.
     */
    public function giver(): HasOne
    {
        return $this->hasOne(self::class, 'gives_to_id');
    }

    public function isAccepted(): bool
    {
        return $this->status === ParticipantStatus::ACCEPTED->label();
    }

    public function scopeAccepted(Builder $query): Builder
    {
        return $query->where('status', ParticipantStatus::ACCEPTED->label());
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', ParticipantStatus::PENDING->label());
    }

    /**
     * Si `$viewer` puede abrir esta lista porque le toca regalarle a su dueño y él
     * la eligió para su amigo secreto. Solo después del sorteo: antes no hay a
     * quién regalarle.
     */
    public static function showsWishlistTo(Wishlist $wishlist, User $viewer): bool
    {
        return self::query()
            ->where('wishlist_id', $wishlist->id)
            ->where('user_id', $wishlist->user_id)
            ->whereHas('secretSanta', fn ($query) => $query->whereNotNull('drawn_at'))
            ->whereHas('giver', fn ($query) => $query->where('user_id', $viewer->id))
            ->exists();
    }
}
