<?php

namespace Database\Factories;

use App\Enums\ItemPriority;
use App\Models\Gift;
use App\Models\Product;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Gift>
 */
class GiftFactory extends Factory
{
    /**
     * Nace sin lista, que es lo que nadie más que su dueño ve. Para que esté en
     * una, `in($lista)`.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'product_id' => Product::factory(),
            // En null se muestra el nombre del catálogo.
            'alias' => null,
            'notes' => null,
            'priority' => ItemPriority::MEDIUM->label(),
            'received_at' => null,
        ];
    }

    /**
     * En estas listas, al final de cada una, y de quien son ellas: un regalo solo
     * puede estar en listas de su dueño.
     */
    public function in(Wishlist ...$wishlists): static
    {
        return $this
            ->state(fn () => ['user_id' => $wishlists[0]->user_id])
            ->afterCreating(fn (Gift $gift) => collect($wishlists)->each->addGift($gift));
    }

    public function priority(ItemPriority $priority): static
    {
        return $this->state(fn () => ['priority' => $priority->label()]);
    }

    /**
     * El dueño ya lo recibió, así que deja de ofrecerse a los demás.
     */
    public function received(): static
    {
        return $this->state(fn () => ['received_at' => now()->subDay()]);
    }
}
