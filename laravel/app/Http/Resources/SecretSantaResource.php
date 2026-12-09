<?php

namespace App\Http\Resources;

use App\Models\SecretSantaParticipant;
use App\Models\Wishlist;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un amigo secreto, visto por alguien de su grupo.
 *
 * A quién le toca a quién sale solo en `me.gives_to`, y solo el de quien pregunta.
 * Ni `participants` ni ninguna otra clave lo dicen: ni siquiera a quien organiza.
 */
class SecretSantaResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'budget' => $this->budget,
            'exchange_date' => $this->exchange_date?->toDateString(),
            'status' => $this->resource->isDrawn() ? 'sorteado' : 'abierto',
            'group' => $this->group->only(['id', 'name']),
            'organizer' => $this->createdBy ? UserResource::make($this->createdBy) : null,
            'is_admin' => $this->group->isAdministeredBy($request->user()),
            'participants_count' => $this->whenCounted('participants'),
            'pending_count' => $this->whenCounted('pending_count'),
            'participants' => $this->whenLoaded('participants', fn () => $this->participants->map(
                fn (SecretSantaParticipant $participant) => [
                    'status' => $participant->status,
                    'user' => UserResource::make($participant->user),
                ],
            )),
            'me' => $this->mine($request),
        ];
    }

    /**
     * Lo de quien pregunta: si participa, qué lista eligió y a quién le regala.
     *
     * @return array<string, mixed>|null
     */
    private function mine(Request $request): ?array
    {
        $mia = $this->resource->participants()
            ->where('user_id', $request->user()->id)
            ->with(['wishlist', 'givesTo.user', 'givesTo.wishlist'])
            ->first();

        if (! $mia) {
            return null;
        }

        $leRegala = $this->resource->isDrawn() ? $mia->givesTo : null;

        return [
            'status' => $mia->status,
            'wishlist' => $this->listName($mia->wishlist),
            'gives_to' => $leRegala ? [
                'user' => UserResource::make($leRegala->user),
                'wishlist' => $this->listName($leRegala->wishlist),
            ] : null,
        ];
    }

    /**
     * @return array{id: int, name: string}|null
     */
    private function listName(?Wishlist $wishlist): ?array
    {
        return $wishlist?->only(['id', 'name']);
    }
}
