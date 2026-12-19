<?php

namespace Tests\Feature\Api;

use App\Enums\WishlistVisibility;
use App\Models\Gift;
use App\Models\Product;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * La portada de una lista en su tarjeta: un mosaico con hasta cuatro fotos de sus
 * regalos. Primero los que están solo en esa lista y, entre iguales, los últimos que
 * entraron.
 */
class ApiWishlistCoverTest extends TestCase
{
    use RefreshDatabase;

    private User $duenio;

    protected function setUp(): void
    {
        parent::setUp();

        $this->duenio = User::factory()->create(['is_private' => false]);
    }

    private function lista(): Wishlist
    {
        return Wishlist::factory()
            ->visibility(WishlistVisibility::PUBLIC)
            ->create(['user_id' => $this->duenio->id]);
    }

    private function regalo(string $foto, Wishlist ...$listas): Gift
    {
        return Gift::factory()
            ->for(Product::factory()->state(['image_url' => "https://tienda.cl/{$foto}.jpg"]))
            ->in(...$listas)
            ->create();
    }

    /** @return list<string> */
    private function portada(string $ruta, int $listaId, string $donde = 'data'): array
    {
        $listas = collect($this->getJson($ruta)->assertOk()->json($donde));

        return $listas->firstWhere('id', $listaId)['cover'];
    }

    public function test_the_gifts_only_in_that_list_come_first_then_the_last_ones_added(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        $this->regalo('solo-1', $cumple);
        $this->regalo('en-las-dos', $cumple, $navidad);
        $this->regalo('solo-2', $cumple);
        $this->regalo('sin-foto', $cumple)->product->update(['image_url' => null]);
        $this->regalo('solo-3', $cumple);
        $this->regalo('de-navidad', $navidad);

        Sanctum::actingAs($this->duenio);

        $this->assertSame(
            ['https://tienda.cl/solo-3.jpg', 'https://tienda.cl/solo-2.jpg', 'https://tienda.cl/solo-1.jpg', 'https://tienda.cl/en-las-dos.jpg'],
            $this->portada('/api/v1/wishlists', $cumple->id),
        );
        $this->assertSame(
            ['https://tienda.cl/de-navidad.jpg', 'https://tienda.cl/en-las-dos.jpg'],
            $this->portada('/api/v1/wishlists', $navidad->id),
        );
    }

    public function test_at_most_four_and_a_gift_in_all_lists_is_not_exclusive(): void
    {
        $cumple = $this->lista();
        $todas = $this->regalo('en-todas', $cumple);
        $todas->update(['in_all_wishlists' => true]);
        foreach (range(1, 5) as $n) {
            $this->regalo("solo-{$n}", $cumple);
        }

        Sanctum::actingAs($this->duenio);

        $this->assertSame(
            ['https://tienda.cl/solo-5.jpg', 'https://tienda.cl/solo-4.jpg', 'https://tienda.cl/solo-3.jpg', 'https://tienda.cl/solo-2.jpg'],
            $this->portada('/api/v1/wishlists', $cumple->id),
        );
    }

    public function test_a_gift_in_a_deleted_list_counts_as_only_in_this_one(): void
    {
        [$cumple, $vieja] = [$this->lista(), $this->lista()];
        $this->regalo('compartido', $cumple, $vieja);
        $this->regalo('solo', $cumple);
        $vieja->delete();

        Sanctum::actingAs($this->duenio);

        // Los dos quedan solo en cumpleaños: gana el último que entró.
        $this->assertSame(
            ['https://tienda.cl/solo.jpg', 'https://tienda.cl/compartido.jpg'],
            $this->portada('/api/v1/wishlists', $cumple->id),
        );
    }

    public function test_without_photos_the_cover_is_empty(): void
    {
        $cumple = $this->lista();
        Gift::factory()->in($cumple)->create();

        Sanctum::actingAs($this->duenio);

        $this->assertSame([], $this->portada('/api/v1/wishlists', $cumple->id));
    }

    public function test_others_see_it_when_looking_for_lists_and_on_the_profile(): void
    {
        $cumple = $this->lista();
        $this->regalo('consola', $cumple);

        Sanctum::actingAs(User::factory()->create());

        $this->assertSame(['https://tienda.cl/consola.jpg'], $this->portada('/api/v1/discover', $cumple->id));
        $this->assertSame(
            ['https://tienda.cl/consola.jpg'],
            $this->portada("/api/v1/users/{$this->duenio->username}", $cumple->id, 'data.wishlists'),
        );
    }
}
