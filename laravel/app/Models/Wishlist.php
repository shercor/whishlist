<?php

namespace App\Models;

use App\Enums\AccessRequestStatus;
use App\Enums\AccessSource;
use App\Enums\ItemPriority;
use App\Enums\WishlistVisibility;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Wishlist extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'user_id',
        'name',
        'description',
        'visibility',
        'share_token',
        'event_date',
    ];

    protected function casts(): array
    {
        return [
            'event_date' => 'date',
        ];
    }

    /**
     * Una lista nueva trae los regalos que su dueño tiene en todas sus listas.
     *
     * Los que ya le llegaron, no: en una lista nueva solo ocuparían lugar.
     */
    protected static function booted(): void
    {
        static::created(function (self $wishlist) {
            Gift::query()
                ->where('user_id', $wishlist->user_id)
                ->where('in_all_wishlists', true)
                ->whereNull('received_at')
                ->orderBy('id')
                ->get()
                ->each(fn (Gift $gift) => $wishlist->addGift($gift));
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Sus regalos. Son de la persona y no de la lista: borrar la lista los deja
     * en las demás, o sin lista, pero no los borra.
     */
    public function gifts(): BelongsToMany
    {
        return $this->belongsToMany(Gift::class)->withPivot('position');
    }

    /**
     * Sus regalos en el orden de la lista: el que les tocó al entrar y, si
     * empatan, primero lo que más quiere el dueño.
     */
    public function orderedGifts(): BelongsToMany
    {
        return $this->gifts()
            ->orderByPivot('position')
            ->orderByRaw('FIELD(gifts.priority, ?, ?, ?)', [
                ItemPriority::HIGH->label(),
                ItemPriority::MEDIUM->label(),
                ItemPriority::LOW->label(),
            ])
            ->orderBy('gifts.id');
    }

    /**
     * Suma un regalo al final de la lista. Si ya estaba, no cambia nada: ni se
     * repite ni se mueve.
     *
     * `insertOrIgnore` y no comprobar antes: con dos toques seguidos, las dos
     * comprobaciones dirían que no está.
     */
    public function addGift(Gift $gift): void
    {
        $this->gifts()->newPivotStatement()->insertOrIgnore([
            'wishlist_id' => $this->id,
            'gift_id' => $gift->id,
            'position' => ($this->gifts()->max('position') ?? 0) + 1,
        ]);
    }

    public function accesses(): HasMany
    {
        return $this->hasMany(WishlistAccess::class);
    }

    /**
     * Deja anotado que esta persona entró con el enlace. El acceso anotado es lo
     * que le abre la lista desde ahí en adelante, y lo que le deja al dueño
     * verla en «Quién la ve» y quitársela.
     *
     * No pisa un acceso aprobado: si a alguien lo invitaron y además abre el
     * enlace, el origen sigue siendo la invitación, que es la que manda sobre
     * cuánto dura. Uno pendiente, rechazado o quitado sí pasa a aprobado:
     * conocer el enlace es el permiso.
     */
    public function recordLinkAccess(User $user): void
    {
        if ($user->id === $this->user_id) {
            return;
        }

        $acceso = $this->accesses()->where('user_id', $user->id)->first();

        if ($acceso?->statusEnum() === AccessRequestStatus::APPROVED) {
            return;
        }

        $this->accesses()->updateOrCreate(
            ['user_id' => $user->id],
            [
                'status' => AccessRequestStatus::APPROVED->label(),
                'source' => AccessSource::LINK->label(),
                'responded_at' => now(),
            ]
        );
    }

    /**
     * El enum detrás de la columna. Se llama distinto que la columna para que
     * no haya dudas de si $wishlist->visibility devuelve string o enum.
     */
    public function visibilityEnum(): WishlistVisibility
    {
        return WishlistVisibility::fromLabel($this->visibility);
    }

    public function scopePublic(Builder $query): Builder
    {
        return $query->where('visibility', WishlistVisibility::PUBLIC->label());
    }
}
