<?php

namespace Tests\Feature;

use App\Models\Gift;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * La sorpresa es lo que hace especial a esta aplicación: el dueño de la lista
 * no puede enterarse de quién le va a regalar qué. La estructura lo protege
 * —las reservas viven en otra tabla— y estos tests vigilan que siga así.
 */
class SurpriseProtectionTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_gifts_table_stores_nothing_about_who_reserved(): void
    {
        $columnas = Schema::getColumnListing('gifts');

        // El modelo original traía reserved_by_user dentro del regalo. Si alguien
        // lo vuelve a agregar, cualquier select del dueño se lleva la sorpresa.
        foreach ($columnas as $columna) {
            $this->assertStringNotContainsString('reserv', $columna);
        }

        // La única persona que nombra es quien lo quiere.
        $this->assertSame(['user_id'], array_values(array_filter(
            $columnas,
            fn (string $columna) => str_contains($columna, 'user')
        )));
    }

    public function test_reading_a_gift_does_not_carry_reservation_data(): void
    {
        $gift = Gift::factory()->create();
        Reservation::factory()->for($gift)->create();

        // Así es como el dueño ve su propia lista.
        $comoLoVeElDueno = Gift::query()->whereKey($gift->id)->firstOrFail()->toArray();

        $this->assertArrayNotHasKey('reservations', $comoLoVeElDueno);
        $this->assertArrayNotHasKey('active_reservation', $comoLoVeElDueno);
        // La única persona que aparece es él mismo.
        $this->assertSame($gift->user_id, $comoLoVeElDueno['user_id']);
    }

    public function test_loading_a_whole_wishlist_never_eager_loads_reservations(): void
    {
        $wishlist = Wishlist::factory()->create();
        $gift = Gift::factory()->in($wishlist)->create();
        Reservation::factory()->for($gift)->create();

        // La consulta más golosa que haría una pantalla del dueño.
        $cargada = Wishlist::with('gifts.product')->whereKey($wishlist->id)->firstOrFail();

        $this->assertFalse($cargada->gifts->first()->relationLoaded('reservations'));
        $this->assertFalse($cargada->gifts->first()->relationLoaded('activeReservation'));

        // Y tampoco aparece al serializar toda la lista.
        $this->assertStringNotContainsString('"reservations"', json_encode($cargada));
    }

    public function test_getting_to_the_reserver_requires_asking_for_it_explicitly(): void
    {
        $bruno = User::factory()->create();
        $gift = Gift::factory()->create();
        Reservation::factory()->for($gift)->for($bruno)->create();

        // Nadie llega acá por accidente: hay que nombrar la relación.
        $this->assertTrue($gift->activeReservation->user->is($bruno));
    }

    public function test_the_owner_can_count_what_is_available_without_learning_who_took_it(): void
    {
        $wishlist = Wishlist::factory()->create();
        $reservado = Gift::factory()->in($wishlist)->create();
        Gift::factory()->count(2)->in($wishlist)->create();

        Reservation::factory()->for($reservado)->create();

        // El dueño puede saber cuántos siguen libres —eso no delata a nadie—
        // pero el resultado no trae una sola fila de reservations.
        $disponibles = $wishlist->gifts()->available()->get();

        $this->assertCount(2, $disponibles);
        $this->assertFalse($disponibles->first()->relationLoaded('reservations'));
    }
}
