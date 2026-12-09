<?php

namespace App\Models;

use App\Enums\GroupMemberStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Personas que ven las listas públicas de las demás, también las de un perfil
 * privado, sin seguirse. Las listas privadas no cambian: siguen pidiendo seguir
 * a su dueño y que él las dé.
 *
 * Entrar, salir y administrar pasa por `GroupService`.
 */
class Group extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'invite_token'];

    /**
     * Integrantes e invitados que todavía no responden.
     */
    public function members(): HasMany
    {
        return $this->hasMany(GroupMember::class);
    }

    /**
     * Las mismas personas. Además es lo que usa Laravel para que
     * `groups/{group}/members/{user}` responda 404 con alguien de afuera.
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'group_members');
    }

    public function secretSantas(): HasMany
    {
        return $this->hasMany(SecretSanta::class);
    }

    public function hasMember(User $user): bool
    {
        return $this->members()->accepted()->where('user_id', $user->id)->exists();
    }

    public function isAdministeredBy(User $user): bool
    {
        return $this->members()->admins()->where('user_id', $user->id)->exists();
    }

    /**
     * Cuántos integrantes tiene, sin contar a los invitados que no responden.
     */
    public function scopeWithMembersCount(Builder $query): Builder
    {
        return $query->withCount([
            'members' => fn ($query) => $query->where('status', GroupMemberStatus::ACCEPTED->label()),
        ]);
    }
}
