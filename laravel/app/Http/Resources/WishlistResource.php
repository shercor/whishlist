<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Una lista de deseos.
 *
 * El `share_token` es la llave de una lista privada, así que sale únicamente
 * para su dueño. Publicarlo en la respuesta que ve un invitado equivaldría a
 * darle permiso para repartir la lista por su cuenta.
 *
 * Al revés, `gifts_free_count` y `gifts_mine_count` (cuánto queda libre y cuánto
 * le llevo yo) salen solo para quien no es el dueño: al dueño le contarían
 * cuántos regalos ya tienen quien se los regale.
 */
class WishlistResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $esMia = $this->user_id === $request->user()?->id;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'visibility' => $this->visibilityEnum()->label(),
            'event_date' => $this->event_date?->toDateString(),
            'gifts_count' => $this->when(isset($this->gifts_count), fn () => $this->gifts_count),
            // Solo en los listados, donde se arma con Wishlist::loadCovers.
            'cover' => $this->when($this->resource->coverImages !== null, fn () => $this->resource->coverImages),
            'owner' => UserResource::make($this->whenLoaded('user')),
            'is_mine' => $esMia,
            'share_token' => $this->when($esMia, fn () => $this->share_token),
            'gifts_free_count' => $this->when(
                ! $esMia && isset($this->gifts_free_count),
                fn () => $this->gifts_free_count,
            ),
            'gifts_mine_count' => $this->when(
                ! $esMia && isset($this->gifts_mine_count),
                fn () => $this->gifts_mine_count,
            ),
        ];
    }
}
