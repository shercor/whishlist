<?php

namespace Tests\Feature;

use App\Enums\ItemPriority;
use App\Enums\ReservationStatus;
use App\Models\Gift;
use App\Models\Product;
use App\Models\Reservation;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GiftTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_available_scope_hides_reserved_and_received_gifts(): void
    {
        $wishlist = Wishlist::factory()->create();

        $libre = Gift::factory()->in($wishlist)->create();
        $reservado = Gift::factory()->in($wishlist)->create();
        $recibido = Gift::factory()->in($wishlist)->received()->create();

        Reservation::factory()->for($reservado)->create();

        $disponibles = $wishlist->gifts()->available()->pluck('gifts.id');

        $this->assertTrue($disponibles->contains($libre->id));
        $this->assertFalse($disponibles->contains($reservado->id));
        $this->assertFalse($disponibles->contains($recibido->id));
    }

    public function test_a_gift_whose_reservation_was_released_is_available_again(): void
    {
        $wishlist = Wishlist::factory()->create();
        $gift = Gift::factory()->in($wishlist)->create();

        // Reserva histórica: ya no bloquea.
        Reservation::factory()->for($gift)->released()->create();

        $this->assertTrue($wishlist->gifts()->available()->pluck('gifts.id')->contains($gift->id));
    }

    public function test_the_received_scope_only_returns_gifts_already_delivered(): void
    {
        $wishlist = Wishlist::factory()->create();
        Gift::factory()->count(2)->in($wishlist)->create();
        $recibido = Gift::factory()->in($wishlist)->received()->create();

        $recibidos = $wishlist->gifts()->received()->get();

        $this->assertCount(1, $recibidos);
        $this->assertTrue($recibidos->first()->is($recibido));
        $this->assertTrue($recibido->isReceived());
    }

    public function test_a_list_sorts_its_gifts_by_position_and_then_by_priority(): void
    {
        $wishlist = Wishlist::factory()->create();

        // Misma posición para los tres: así el desempate lo tiene que resolver
        // el FIELD() de la prioridad.
        $baja = Gift::factory()->priority(ItemPriority::LOW)->create();
        $alta = Gift::factory()->priority(ItemPriority::HIGH)->create();
        $media = Gift::factory()->priority(ItemPriority::MEDIUM)->create();

        // Este va primero por posición aunque su prioridad sea la más baja.
        $primero = Gift::factory()->priority(ItemPriority::LOW)->create();

        $wishlist->gifts()->attach([
            $baja->id => ['position' => 1],
            $alta->id => ['position' => 1],
            $media->id => ['position' => 1],
            $primero->id => ['position' => 0],
        ]);

        $this->assertSame(
            [$primero->id, $alta->id, $media->id, $baja->id],
            $wishlist->orderedGifts()->pluck('gifts.id')->all()
        );
    }

    public function test_the_alias_takes_precedence_over_the_catalog_name(): void
    {
        $product = Product::factory()->create(['name' => 'Peluche Pikachu 30 cm']);

        $sinAlias = Gift::factory()->for($product)->create(['alias' => null]);
        $conAlias = Gift::factory()->for($product)->create(['alias' => 'El Pikachu grande']);

        $this->assertSame('Peluche Pikachu 30 cm', $sinAlias->displayName());
        $this->assertSame('El Pikachu grande', $conAlias->displayName());
    }

    public function test_is_reserved_for_viewer_says_if_it_is_taken_but_not_by_whom(): void
    {
        $gift = Gift::factory()->create();

        $this->assertFalse($gift->isReservedForViewer());

        $reservation = Reservation::factory()->for($gift)->create();
        $this->assertTrue($gift->isReservedForViewer());

        $reservation->release(ReservationStatus::CANCELLED);
        $this->assertFalse($gift->isReservedForViewer());
    }

    public function test_the_same_product_can_be_added_twice_to_ask_for_two_units(): void
    {
        $wishlist = Wishlist::factory()->create();
        $product = Product::factory()->create();

        // Un regalo equivale a una unidad: repetir el producto es cómo se piden
        // tres tazas. Por eso gifts no tiene único (user, product).
        Gift::factory()->count(3)->in($wishlist)->for($product)->create();

        $this->assertSame(3, $wishlist->gifts()->where('product_id', $product->id)->count());
    }

    public function test_a_gift_joins_a_list_at_the_end_and_only_once(): void
    {
        $wishlist = Wishlist::factory()->withGifts(2)->create();
        $gift = Gift::factory()->for($wishlist->user)->create();

        $wishlist->addGift($gift);
        $wishlist->addGift($gift);

        $this->assertSame(3, $wishlist->gifts()->count());
        $this->assertTrue($wishlist->orderedGifts()->get()->last()->is($gift));
    }

    /**
     * Cambiar en qué listas está no le quita el lugar que tenía en las que sigue.
     */
    public function test_moving_a_gift_keeps_its_place_in_the_lists_where_it_stays(): void
    {
        $sigue = Wishlist::factory()->create();
        [$sale, $entra] = Wishlist::factory()->count(2)->create(['user_id' => $sigue->user_id]);

        $gift = Gift::factory()->in($sigue, $sale)->create();
        Gift::factory()->in($sigue)->create();

        $gift->moveToWishlists([$sigue->id, $entra->id]);

        $this->assertEqualsCanonicalizing([$sigue->id, $entra->id], $gift->wishlists()->pluck('wishlists.id')->all());
        $this->assertTrue($sigue->orderedGifts()->first()->is($gift));
    }

    public function test_deleting_a_list_keeps_its_gifts(): void
    {
        $wishlist = Wishlist::factory()->create();
        $gift = Gift::factory()->in($wishlist)->create();

        $wishlist->delete();

        $this->assertNotNull($gift->fresh());
        $this->assertSame(0, $gift->wishlists()->count());
    }
}
