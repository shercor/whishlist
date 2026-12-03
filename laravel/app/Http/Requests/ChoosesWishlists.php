<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;

/**
 * Elegir en qué listas va un regalo, al crearlo y al editarlo.
 *
 * Solo sirven las listas propias. Se valida acá y no con un 403 para que el
 * error diga qué campo está mal.
 */
trait ChoosesWishlists
{
    /**
     * @return array<string, mixed>
     */
    protected function wishlistRules(): array
    {
        return [
            'wishlist_ids' => ['sometimes', 'array', 'max:100'],
            'wishlist_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('wishlists', 'id')
                    ->where('user_id', $this->user()->id)
                    ->whereNull('deleted_at'),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function wishlistAttributes(): array
    {
        return ['wishlist_ids' => 'listas', 'wishlist_ids.*' => 'lista'];
    }

    /**
     * @return array<string, string>
     */
    protected function wishlistMessages(): array
    {
        return ['wishlist_ids.*.exists' => 'Una de las listas que elegiste ya no existe.'];
    }

    /**
     * Las listas elegidas, o null si el pedido no habla de listas: en un PATCH,
     * no mandarlas es dejarlas como están.
     *
     * @return array<int, int>|null
     */
    public function wishlistIds(): ?array
    {
        return $this->has('wishlist_ids')
            ? array_map(intval(...), $this->validated('wishlist_ids', []))
            : null;
    }
}
