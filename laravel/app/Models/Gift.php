<?php

namespace App\Models;

use App\Enums\ItemPriority;
use App\Enums\ReservationStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Algo que una persona quiere que le regalen.
 *
 * El regalo es de la persona y no de una lista: se crea una vez y puede estar en
 * varias de sus listas, o en ninguna. Su nombre, sus notas, su prioridad y si ya
 * llegó son los mismos en todas. La reserva también es del regalo: quien lo
 * reserva desde una lista lo deja reservado en todas.
 *
 * Quién puede verlo lo deciden las listas donde está. Uno sin lista lo ve solo su
 * dueño.
 *
 * Con `in_all_wishlists` está en todas las listas de su dueño, también en las que
 * cree después. La marca no reemplaza a `gift_wishlist`: el regalo tiene su fila en
 * cada lista, como cualquier otro, y Wishlist se la agrega a una lista nueva.
 */
class Gift extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'user_id',
        'product_id',
        'alias',
        'notes',
        'priority',
        'in_all_wishlists',
        'received_at',
    ];

    protected function casts(): array
    {
        return [
            'in_all_wishlists' => 'boolean',
            'received_at' => 'datetime',
        ];
    }

    /**
     * Al borrar un regalo se sueltan sus reservas.
     *
     * El borrado es suave, así que el `cascadeOnDelete` de la migración no se
     * dispara y la reserva quedaría viva apuntando a un regalo que ya no
     * existe. Se sueltan como canceladas: nadie va a regalar algo que su dueño
     * borró.
     */
    protected static function booted(): void
    {
        static::deleting(function (self $gift) {
            if ($gift->isForceDeleting()) {
                return;
            }

            $gift->releaseActiveReservation(ReservationStatus::CANCELLED);
        });
    }

    /**
     * Suelta la reserva viva de este regalo, si la hay.
     *
     * Devuelve si había alguna. No dice quién la tenía —ni podría—: esto lo
     * llama el dueño del regalo sin enterarse de nada.
     */
    public function releaseActiveReservation(ReservationStatus $status): bool
    {
        $reserva = $this->reservations()->whereNotNull('active_flag')->first();

        return $reserva?->release($status) ?? false;
    }

    /** Quien lo quiere. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Las listas donde está, siempre de su mismo dueño. Las borradas no salen.
     *
     * OJO: nunca en una respuesta para otra persona. Quien mira una lista no tiene
     * por qué saber en qué otras está el regalo, y menos si son privadas.
     */
    public function wishlists(): BelongsToMany
    {
        return $this->belongsToMany(Wishlist::class);
    }

    /**
     * Deja el regalo en estas listas y en ninguna otra. En las nuevas entra al
     * final; en las que ya estaba conserva su lugar.
     *
     * @param  array<int, int>  $wishlistIds
     */
    public function moveToWishlists(array $wishlistIds): void
    {
        $this->wishlists()->detach(
            $this->wishlists()->whereKeyNot($wishlistIds)->pluck('wishlists.id')
        );

        Wishlist::findMany($wishlistIds)->each->addGift($this);
    }

    /**
     * Lo deja en todas las listas de su dueño y marcado para entrar en las que cree
     * después.
     */
    public function putInAllWishlists(): void
    {
        $this->update(['in_all_wishlists' => true]);

        $this->user->wishlists()->get()->each->addGift($this);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * OJO: nunca cargar esta relación en una respuesta que vaya a ver el dueño
     * del regalo. Toda la sorpresa depende de eso.
     */
    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

    /**
     * La reserva viva, si la hay. Misma advertencia que reservations().
     */
    public function activeReservation(): HasOne
    {
        return $this->hasOne(Reservation::class)->whereNotNull('active_flag');
    }

    public function priorityEnum(): ItemPriority
    {
        return ItemPriority::fromLabel($this->priority);
    }

    /**
     * Cómo se muestra: el alias del dueño manda sobre el nombre del catálogo.
     */
    public function displayName(): string
    {
        return $this->alias ?? $this->product->name;
    }

    public function isReceived(): bool
    {
        return $this->received_at !== null;
    }

    /**
     * Lo que todavía se le puede regalar: ni recibido ni reservado.
     */
    public function scopeAvailable(Builder $query): Builder
    {
        return $query->whereNull('received_at')
            ->whereDoesntHave('reservations', function (Builder $query) {
                $query->whereNotNull('active_flag');
            });
    }

    /**
     * Lo que el dueño ya marcó como recibido y deja de ofrecerse.
     */
    public function scopeReceived(Builder $query): Builder
    {
        return $query->whereNotNull('received_at');
    }

    /**
     * Estado de reserva pensado para quien mira la lista de otro. Devuelve
     * solo si está tomado o no, nunca por quién.
     */
    public function isReservedForViewer(): bool
    {
        return $this->reservations()
            ->whereNotNull('active_flag')
            ->where('status', ReservationStatus::ACTIVE->label())
            ->exists();
    }
}
