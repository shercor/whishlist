<?php

namespace Tests\Feature;

use App\Enums\WishlistVisibility;
use App\Models\Gift;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;
use App\Services\ReservationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Reservar por HTTP: las dos cosas que la base de datos no puede decidir sola.
 *
 * Que el dueño no reserve en su propia lista lo sostiene únicamente la policy
 * —ningún índice de `reservations` puede saber de quién es el regalo—, y
 * que perder la carrera termine en un 409 y no en un error 500 lo sostiene
 * únicamente el controlador. Ninguna de las dos se cae sola si se rompe.
 */
class ReservationFlowTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Un regalo libre en una lista pública de otra persona: el caso en que
     * reservar está permitido. Los tests parten de acá y cambian una cosa.
     *
     * El dueño nace con el perfil abierto a propósito. Un usuario es privado
     * por defecto, y sobre un perfil privado hasta la lista pública queda
     * fuera del alcance de quien no lo sigue: sin esto, todos los 403 de acá
     * abajo saldrían por la razón equivocada.
     */
    private function regaloDeOtro(?User $duenio = null): Gift
    {
        $duenio ??= User::factory()->create(['is_private' => false]);

        $lista = Wishlist::factory()
            ->visibility(WishlistVisibility::PUBLIC)
            ->create(['user_id' => $duenio->id]);

        return Gift::factory()->in($lista)->create();
    }

    /**
     * Lo que manda la app al reservar: el regalo y la lista desde donde se mira.
     *
     * @return array{gift_id: int, wishlist_id: int}
     */
    private function pedido(Gift $gift): array
    {
        return ['gift_id' => $gift->id, 'wishlist_id' => $gift->wishlists()->value('wishlists.id')];
    }

    public function test_the_owner_cannot_reserve_a_gift_from_their_own_wishlist(): void
    {
        $gift = $this->regaloDeOtro();
        $duenio = $gift->user;

        $this->assertFalse($duenio->can('create', [Reservation::class, $gift, $gift->wishlists->first()]));

        $this->actingAs($duenio, 'sanctum')
            ->postJson(route('api.v1.reservations.store'), $this->pedido($gift))
            ->assertForbidden();

        // Y sobre todo: no quedó nada guardado. Una reserva del dueño sobre su
        // propia lista bloquearía el regalo para quien sí iba a comprarlo.
        $this->assertSame(0, $gift->reservations()->count());
    }

    public function test_someone_else_can_reserve_it_with_a_note(): void
    {
        $regalador = User::factory()->create();
        $gift = $this->regaloDeOtro();

        $this->actingAs($regalador, 'sanctum')
            ->postJson(route('api.v1.reservations.store'), [
                ...$this->pedido($gift),
                'note' => 'Se lo llevo el sábado',
            ])
            ->assertCreated();

        $reserva = $gift->reservations()->firstOrFail();

        $this->assertSame($regalador->id, $reserva->user_id);
        $this->assertTrue($reserva->isActive());
        $this->assertSame('Se lo llevo el sábado', $reserva->note);
    }

    /**
     * Cuando ya hay una reserva viva, la policy corta antes de llegar a la
     * base: el segundo no ve el botón y, si lo fuerza, recibe un 403.
     */
    public function test_a_gift_that_is_already_taken_cannot_be_reserved_again(): void
    {
        $gift = $this->regaloDeOtro();

        Reservation::factory()->for($gift)->create();

        $tardio = User::factory()->create();

        // Alcanza la lista de sobra: lo único que lo detiene es que el regalo
        // ya está tomado.
        $this->assertTrue($tardio->can('view', $gift->wishlists->first()));

        $this->actingAs($tardio, 'sanctum')
            ->postJson(route('api.v1.reservations.store'), $this->pedido($gift))
            ->assertForbidden();

        $this->assertSame(1, $gift->reservations()->count());
    }

    /**
     * La carrera de verdad: dos personas aprietan a la vez, las dos pasan la
     * policy porque en ese instante el regalo estaba libre, y quien decide es
     * el índice único. El servicio traduce ese choque a null en vez de dejar
     * salir la excepción.
     */
    public function test_the_service_returns_null_instead_of_throwing_when_someone_else_won(): void
    {
        $lista = Wishlist::factory()->create();
        $gift = Gift::factory()->in($lista)->create();
        $ganador = User::factory()->create();
        $perdedor = User::factory()->create();

        $reservations = app(ReservationService::class);

        $this->assertNotNull($reservations->reserve($gift, $lista, $ganador));
        $this->assertNull($reservations->reserve($gift, $lista, $perdedor));

        $this->assertSame(1, $gift->reservations()->whereNotNull('active_flag')->count());
    }

    /**
     * Y el controlador convierte ese null en un 409. Se simula el choque con
     * un doble del servicio porque por HTTP no se puede: la policy vería el
     * regalo ya tomado y cortaría antes, que es justo el camino que este test
     * no quiere probar.
     */
    public function test_losing_the_race_answers_409_instead_of_blowing_up(): void
    {
        $perdedor = User::factory()->create();
        $gift = $this->regaloDeOtro();

        $this->mock(ReservationService::class)
            ->shouldReceive('reserve')
            ->once()
            ->andReturnNull();

        $this->actingAs($perdedor, 'sanctum')
            ->postJson(route('api.v1.reservations.store'), $this->pedido($gift))
            ->assertConflict();
    }

    /**
     * Soltar la reserva la puede solo quien reservó, y el regalo vuelve a
     * ofrecerse. El dueño no aparece por acá: no debería ni saber que existía.
     */
    public function test_letting_go_of_your_reservation_frees_the_gift(): void
    {
        $regalador = User::factory()->create();
        $gift = $this->regaloDeOtro();

        $reserva = Reservation::factory()->for($gift)->for($regalador)->create();

        $this->actingAs($regalador, 'sanctum')
            ->deleteJson(route('api.v1.reservations.destroy', $reserva))
            ->assertNoContent();

        $this->assertSame(0, $gift->reservations()->whereNotNull('active_flag')->count());
        $this->assertSame(1, Gift::available()->whereKey($gift->id)->count());
    }
}
