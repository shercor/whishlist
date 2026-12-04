<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Un grupo, visto por un integrante.
 */
class GroupResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $administra = $this->resource->isAdministeredBy($request->user());

        return [
            'id' => $this->id,
            'name' => $this->name,
            'is_admin' => $administra,
            'members_count' => $this->whenCounted('members'),
            // Conocer el enlace es poder entrar: solo lo reparte quien administra.
            'invite_token' => $this->when($administra, fn () => $this->invite_token),
            'members' => GroupMemberResource::collection($this->whenLoaded('members')),
        ];
    }
}
