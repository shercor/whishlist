<?php

namespace Tests\Feature;

use App\Enums\AccessRequestStatus;
use App\Enums\AccessSource;
use App\Enums\ReservationStatus;
use App\Enums\WishlistVisibility;
use App\Models\Follow;
use App\Models\Gift;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistAccess;
use App\Notifications\ReservationExpiring;
use App\Notifications\ReservationReleased;
use App\Services\ReservationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Los bordes del barrido de reservas fuera de alcance.
 *
 * `UnreachableReservationTest` cubre el caso central: por qué caminos se pierde
 * el acceso y qué pasa entonces. Este cubre lo que salió de auditar ese
 * barrido, que es otra cosa: qué pasa cuando el barrido corre sobre datos que
 * no son los que esperaba, y qué le cuesta.
 *
 * Los cinco son huecos que estaban abiertos y se arreglaron. Están acá para
 * que no vuelvan.
 */
class ReservationSweepHardeningTest extends TestCase
{
    use RefreshDatabase;

    private function barrer(): int
    {
        return app(ReservationService::class)->releaseUnreachable();
    }

    /**
     * Una lista privada con alguien invitado que sigue al dueño, y un regalo
     * suyo reservado.
     *
     * @return array{0: User, 1: User, 2: Wishlist, 3: Gift, 4: Reservation}
     */
    private function escena(): array
    {
        $duenio = User::factory()->create(['is_private' => true]);
        $regalador = User::factory()->create();
        Follow::factory()->between($regalador, $duenio)->accepted()->create();

        $lista = Wishlist::factory()->visibility(WishlistVisibility::PRIVATE)->create(['user_id' => $duenio->id]);
        $gift = Gift::factory()->in($lista)->create();

        WishlistAccess::factory()->status(AccessRequestStatus::APPROVED)->create([
            'wishlist_id' => $lista->id,
            'user_id' => $regalador->id,
            'source' => AccessSource::INVITATION->label(),
        ]);

        $reserva = Reservation::factory()->for($gift)->for($regalador)->create();

        $this->assertTrue($regalador->can('view', $lista));

        return [$duenio, $regalador, $lista, $gift, $reserva];
    }

    /**
     * Le quita a esta persona todo lo que la dejaba entrar a la lista.
     */
    private function quitarleElAcceso(Wishlist $lista, User $regalador): void
    {
        $lista->accesses()->where('user_id', $regalador->id)->delete();
        Follow::query()->where('follower_id', $regalador->id)->delete();
    }

    /**
     * Quien entró por el enlace conserva su reserva aunque no siga al dueño: el
     * acceso quedó anotado en la base.
     */
    public function test_a_link_access_keeps_the_reservation(): void
    {
        [, $regalador, $lista, , $reserva] = $this->escena();

        Follow::query()->where('follower_id', $regalador->id)->delete();
        $lista->accesses()->where('user_id', $regalador->id)->update([
            'source' => AccessSource::LINK->label(),
        ]);

        $this->assertSame(0, $this->barrer());
        $this->assertTrue($reserva->fresh()->isActive());
    }

    /**
     * Borrar la lista no borra el regalo, pero quien lo reservó desde ella ya no
     * lo alcanza: se suelta y se le avisa, porque el regalo sigue existiendo y
     * podría estar por comprarlo.
     */
    public function test_the_sweep_frees_a_reservation_whose_only_list_was_deleted(): void
    {
        Notification::fake();

        [$duenio, $regalador, $lista, $gift, $reserva] = $this->escena();

        $lista->delete();

        $this->assertTrue($reserva->fresh()->isActive());
        $this->assertSame(1, $this->barrer());
        $this->assertSame(ReservationStatus::REVOKED, $reserva->fresh()->statusEnum());
        $this->assertNotNull($gift->fresh());

        Notification::assertSentTo($regalador, ReservationReleased::class);
        Notification::assertNothingSentTo($duenio);
    }

    /**
     * Sacar el regalo de la lista deja a quien lo reservó en la misma situación.
     */
    public function test_the_sweep_frees_a_reservation_whose_gift_left_the_list(): void
    {
        [, , $lista, $gift, $reserva] = $this->escena();

        $lista->gifts()->detach($gift);

        $this->assertSame(1, $this->barrer());
        $this->assertSame(ReservationStatus::REVOKED, $reserva->fresh()->statusEnum());
    }

    /**
     * Si el regalo está además en otra lista que esa persona puede ver, la
     * reserva sigue en pie: todavía lo alcanza.
     */
    public function test_the_reservation_survives_through_another_list_you_can_see(): void
    {
        Notification::fake();

        [$duenio, $regalador, $lista, $gift, $reserva] = $this->escena();

        // Pública de alguien a quien sigue: la puede ver sin invitación.
        $otra = Wishlist::factory()->visibility(WishlistVisibility::PUBLIC)->create(['user_id' => $duenio->id]);
        $otra->addGift($gift);

        $lista->delete();

        $this->assertSame(0, $this->barrer());
        $this->assertTrue($reserva->fresh()->isActive());
        $this->assertTrue($otra->is(app(ReservationService::class)->reachableWishlist($reserva->fresh())));
        Notification::assertNothingSentTo($regalador);
    }

    /**
     * Estar en otra lista que esa persona **no** puede ver no le sirve.
     */
    public function test_another_list_you_cannot_see_does_not_keep_the_reservation(): void
    {
        [$duenio, , $lista, $gift, $reserva] = $this->escena();

        Wishlist::factory()->visibility(WishlistVisibility::PRIVATE)->create(['user_id' => $duenio->id])->addGift($gift);
        $lista->delete();

        $this->assertSame(1, $this->barrer());
        $this->assertFalse($reserva->fresh()->isActive());
    }

    /**
     * Una reserva colgando de un regalo borrado a mano.
     *
     * El hook de `Gift` suelta la reserva al borrar, pero solo si el borrado pasa
     * por el modelo. Un update masivo o SQL directo deja la reserva viva de un
     * regalo que ya nadie ve, y el barrido tiene que encontrarla igual.
     */
    public function test_the_sweep_frees_a_reservation_stranded_under_a_deleted_gift(): void
    {
        [, , , $gift, $reserva] = $this->escena();

        DB::table('gifts')->where('id', $gift->id)->update(['deleted_at' => now()]);

        $this->assertSame(1, $this->barrer());
        $this->assertFalse($reserva->fresh()->isActive());
    }

    /**
     * A la huérfana se la suelta en silencio: el aviso nombra el regalo, y ahí no
     * hay regalo que nombrar. Es lo mismo que hace el hook de borrado.
     */
    public function test_a_stranded_reservation_is_freed_without_telling_anyone(): void
    {
        Notification::fake();

        [, $regalador, , $gift] = $this->escena();

        DB::table('gifts')->where('id', $gift->id)->update(['deleted_at' => now()]);
        $this->barrer();

        Notification::assertNothingSentTo($regalador);
    }

    /**
     * Quien perdió el acceso no soltó nada: se lo soltaron.
     *
     * Guardarlo como «cancelada» era decirle en «Voy a regalar» que ella lo
     * canceló, y quedarse pensando que se equivocó de botón.
     */
    public function test_a_revoked_reservation_is_not_recorded_as_cancelled(): void
    {
        [, $regalador, $lista, , $reserva] = $this->escena();

        $this->quitarleElAcceso($lista, $regalador);
        $this->barrer();

        $this->assertSame(ReservationStatus::REVOKED, $reserva->fresh()->statusEnum());
    }

    /**
     * El estado nuevo no bloquea el regalo, que es lo único que la aplicación le
     * pide a un estado terminado.
     */
    public function test_the_revoked_status_does_not_block_the_gift(): void
    {
        $this->assertFalse(ReservationStatus::REVOKED->blocksItem());
        $this->assertSame(ReservationStatus::REVOKED, ReservationStatus::fromLabel('revocada'));
    }

    /**
     * No se avisa «te quedan 3 días» de una reserva que el barrido está a
     * punto de soltar.
     *
     * Antes esto dependía de que el barrido corriera primero, y los dos
     * comandos están programados a la misma hora: el orden lo decidía el orden
     * de registro en `routes/console.php`. Es un hilo muy fino del que colgar
     * un mensaje equivocado.
     */
    public function test_no_expiry_warning_goes_out_for_a_reservation_you_cannot_reach(): void
    {
        Notification::fake();

        [, $regalador, $lista, , $reserva] = $this->escena();

        $reserva->update(['expires_at' => now()->addDay()]);
        $this->quitarleElAcceso($lista, $regalador);

        $this->assertSame(0, app(ReservationService::class)->warnExpiring());
        Notification::assertNothingSentTo($regalador);

        // Y no se marca como avisada: si recupera el acceso, el aviso todavía
        // le sirve.
        $this->assertNull($reserva->fresh()->expiry_warned_at);
    }

    /**
     * Quien sí alcanza la lista sigue recibiendo su aviso.
     */
    public function test_the_expiry_warning_still_goes_out_when_you_can_reach_the_list(): void
    {
        Notification::fake();

        [, $regalador, , , $reserva] = $this->escena();

        $reserva->update(['expires_at' => now()->addDay()]);

        $this->assertSame(1, app(ReservationService::class)->warnExpiring());
        Notification::assertSentTo($regalador, ReservationExpiring::class);
    }

    /**
     * Lo que cuesta el barrido.
     *
     * `with()` seguido de `cursor()` no carga nada: cursor() ignora el eager
     * loading y vuelve a la base por cada relación de cada reserva. Eran seis
     * consultas por reserva en un comando que corre cada hora. Con `lazy()`
     * quedan las dos que gasta la policy —el acceso anotado y el seguimiento—,
     * que son las que no se pueden evitar sin repetir sus reglas en un `where`.
     */
    public function test_the_sweep_does_not_query_once_per_relation(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->escena();
        }

        DB::enableQueryLog();
        $this->barrer();
        $consultas = count(DB::getQueryLog());
        DB::disableQueryLog();

        // 5 personas y 5 listas distintas: 2 por pareja, más las de arranque.
        $this->assertLessThan(18, $consultas, "el barrido gastó {$consultas} consultas para 5 reservas");
    }

    /**
     * Tres regalos de la misma lista reservados por la misma persona son una
     * sola pregunta a la policy, no tres.
     */
    public function test_the_verdict_is_reused_for_the_same_person_and_list(): void
    {
        [, $regalador, $lista] = $this->escena();

        foreach (range(1, 2) as $ignorado) {
            $gift = Gift::factory()->in($lista)->create();
            Reservation::factory()->for($gift)->for($regalador)->create();
        }

        DB::enableQueryLog();
        $this->barrer();
        $consultas = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThan(8, $consultas, "3 reservas de una misma pareja costaron {$consultas} consultas");
    }

    /**
     * Y cuando esa pareja pierde el acceso, se sueltan las tres y se avisa una
     * vez por reserva —no una vez por lista—: cada regalo es una compra que la
     * persona podría estar por hacer.
     */
    public function test_every_reservation_of_the_same_list_is_freed(): void
    {
        Notification::fake();

        [, $regalador, $lista] = $this->escena();

        foreach (range(1, 2) as $ignorado) {
            $gift = Gift::factory()->in($lista)->create();
            Reservation::factory()->for($gift)->for($regalador)->create();
        }

        $this->quitarleElAcceso($lista, $regalador);

        $this->assertSame(3, $this->barrer());
        $this->assertSame(0, Reservation::query()->whereNotNull('active_flag')->count());
        Notification::assertSentToTimes($regalador, ReservationReleased::class, 3);
    }
}
