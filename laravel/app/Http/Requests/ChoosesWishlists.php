<?php

namespace App\Http\Requests;

use App\Models\Gift;
use Illuminate\Validation\Rule;

/**
 * Elegir en qué listas va un regalo, al crearlo y al editarlo: en todas las mías
 * (`in_all_wishlists`, también las que cree después) o en las de `wishlist_ids`.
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
            'in_all_wishlists' => ['sometimes', 'boolean'],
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
        return [
            'in_all_wishlists' => 'en todas mis listas',
            'wishlist_ids' => 'listas',
            'wishlist_ids.*' => 'lista',
        ];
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

    /**
     * Deja el regalo donde dice el pedido. Con `in_all_wishlists` verdadero va a
     * todas y `wishlist_ids` no cuenta. Si no, elegir listas o mandar la marca en
     * falso le quita la marca. Un pedido que no habla de listas no cambia nada.
     */
    public function placeInWishlists(Gift $gift): void
    {
        if ($this->boolean('in_all_wishlists')) {
            $gift->putInAllWishlists();

            return;
        }

        $listas = $this->wishlistIds();

        if ($listas !== null || $this->has('in_all_wishlists')) {
            $gift->update(['in_all_wishlists' => false]);
        }

        if ($listas !== null) {
            $gift->moveToWishlists($listas);
        }
    }
}
