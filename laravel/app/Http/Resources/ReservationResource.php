<?php

namespace App\Http\Resources;

use App\Models\Wishlist;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una reserva, vista por quien la hizo.
 *
 * Este recurso solo se sirve al dueño de la reserva —nunca al dueño del
 * regalo—, así que sí lleva el id: es su propia reserva. Lo que no lleva es
 * `user_id`, que en una respuesta al interesado sobra y en cualquier otra
 * sería exactamente la filtración que hay que evitar.
 */
class ReservationResource extends JsonResource
{
    private ?Wishlist $lista = null;

    /**
     * La lista por la que esta persona llega al regalo, o null si ya no alcanza
     * ninguna. La decide `ReservationService::reachableWishlist()`: la columna
     * `wishlist_id` a secas podría nombrar una lista que ya no puede ver.
     */
    public function through(?Wishlist $lista): static
    {
        $this->lista = $lista;

        return $this;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'note' => $this->note,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'gift' => GiftResource::make($this->gift),
            // Para quién es: se dice aparte de la lista porque no depende de ella.
            'owner' => UserResource::make($this->gift->user),
            'wishlist' => $this->lista ? WishlistResource::make($this->lista) : null,
        ];
    }
}
