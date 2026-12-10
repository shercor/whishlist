<?php

namespace Tests\Feature\Api;

use App\Enums\WishlistVisibility;
use App\Models\Gift;
use App\Models\Group;
use App\Models\SecretSanta;
use App\Models\SecretSantaParticipant;
use App\Models\User;
use App\Models\Wishlist;
use App\Notifications\ReservationReleased;
use App\Notifications\SecretSantaDrawn;
use App\Notifications\SecretSantaInvited;
use App\Notifications\SecretSantaReassigned;
use App\Notifications\SecretSantaReminder;
use App\Services\GroupService;
use App\Services\ReservationService;
use App\Services\SecretSantaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * El amigo secreto: quién lo organiza, cómo se sortea y que a quién le toca a
 * quién lo sepa solo quien regala.
 */
class ApiSecretSantaTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Un grupo que Ana administra, con estas personas adentro.
     */
    private function grupo(User $admin, User ...$integrantes): Group
    {
        return Group::factory()->withAdmin($admin)->withMembers(...$integrantes)->create();
    }

    /**
     * Un amigo secreto ya organizado, en que participan todas estas personas.
     */
    private function amigoSecreto(Group $grupo, User ...$participantes): SecretSanta
    {
        $santa = SecretSanta::factory()->create(['group_id' => $grupo->id]);
        foreach ($participantes as $persona) {
            SecretSantaParticipant::factory()->accepted()->create([
                'secret_santa_id' => $santa->id,
                'user_id' => $persona->id,
            ]);
        }

        return $santa;
    }

    private function filaDe(SecretSanta $santa, User $persona): SecretSantaParticipant
    {
        return $santa->participants()->where('user_id', $persona->id)->firstOrFail();
    }

    /**
     * A quién le regala cada uno, por usuario.
     *
     * @return array<string, string>
     */
    private function asignaciones(SecretSanta $santa): array
    {
        return $santa->participants()->with('user', 'givesTo.user')->get()
            ->mapWithKeys(fn ($fila) => [$fila->user->username => $fila->givesTo?->user->username])
            ->all();
    }

    /**
     * Que todos tengan a quién regalarle, que a nadie le toque dos veces ni a sí
     * mismo, y que sea una sola ronda: partiendo de cualquiera se pasa por todos.
     *
     * @param  array<string, string>  $asignaciones
     */
    private function assertUnaSolaRonda(array $asignaciones): void
    {
        $this->assertNotContains(null, $asignaciones);
        $this->assertEqualsCanonicalizing(array_keys($asignaciones), array_values($asignaciones));

        $visitados = [];
        $actual = array_key_first($asignaciones);
        while (! in_array($actual, $visitados, true)) {
            $visitados[] = $actual;
            $actual = $asignaciones[$actual];
        }
        $this->assertCount(count($asignaciones), $visitados);
    }

    // --- Organizar y participar ---------------------------------------------

    public function test_an_admin_organizes_it_and_the_rest_of_the_group_is_asked(): void
    {
        Notification::fake();
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $camila = User::factory()->create();
        $diego = User::factory()->create();
        $extrano = User::factory()->create();
        $grupo = $this->grupo($ana, $bruno, $camila);
        app(GroupService::class)->invite($grupo, $diego, $ana);

        $datos = ['name' => 'Navidad', 'budget' => 20000, 'exchange_date' => now()->addDays(20)->toDateString()];

        Sanctum::actingAs($bruno);
        $this->postJson(route('api.v1.secret-santas.store', $grupo), $datos)->assertForbidden();
        Sanctum::actingAs($extrano);
        $this->postJson(route('api.v1.secret-santas.store', $grupo), $datos)->assertForbidden();

        Sanctum::actingAs($ana);
        $santa = $this->postJson(route('api.v1.secret-santas.store', $grupo), $datos)
            ->assertCreated()
            ->assertJsonPath('data.status', 'abierto')
            ->assertJsonPath('data.budget', 20000)
            ->assertJsonPath('data.is_admin', true)
            ->assertJsonPath('data.me.status', 'aceptado')
            ->assertJsonPath('data.me.gives_to', null)
            ->assertJsonPath('data.participants_count', 1)
            ->assertJsonPath('data.pending_count', 2)
            ->json('data');

        // A quien todavía no acepta el grupo no se le pregunta nada.
        Notification::assertSentTo([$bruno, $camila], SecretSantaInvited::class);
        Notification::assertNotSentTo([$ana, $diego], SecretSantaInvited::class);

        Sanctum::actingAs($bruno);
        $this->getJson(route('api.v1.me.show'))->assertJsonPath('meta.pending_requests', 1);
        $this->getJson(route('api.v1.secret-santas.index', $grupo))
            ->assertOk()
            ->assertJsonPath('data.0.id', $santa['id'])
            ->assertJsonPath('data.0.is_admin', false)
            ->assertJsonPath('data.0.me.status', 'pendiente');

        Sanctum::actingAs($extrano);
        $this->getJson(route('api.v1.secret-santas.show', $santa['id']))->assertForbidden();
        $this->getJson(route('api.v1.secret-santas.index', $grupo))->assertForbidden();
    }

    public function test_whoever_is_in_the_group_can_join_or_say_no_until_the_draw(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $camila = User::factory()->create();
        $extrano = User::factory()->create();
        $grupo = $this->grupo($ana, $bruno, $camila);
        $santa = app(SecretSantaService::class)->create($grupo, $ana, ['name' => 'Navidad']);

        Sanctum::actingAs($bruno);
        $this->putJson(route('api.v1.secret-santas.participation.join', $santa))->assertNoContent();
        $this->putJson(route('api.v1.secret-santas.participation.join', $santa))->assertNoContent();
        $this->getJson(route('api.v1.me.show'))->assertJsonPath('meta.pending_requests', 0);

        // Decir que no borra la pregunta, y se puede cambiar de idea hasta el sorteo.
        Sanctum::actingAs($camila);
        $this->deleteJson(route('api.v1.secret-santas.participation.destroy', $santa))->assertNoContent();
        $this->getJson(route('api.v1.secret-santas.show', $santa))->assertJsonPath('data.me', null);
        $this->putJson(route('api.v1.secret-santas.participation.join', $santa))->assertNoContent();

        Sanctum::actingAs($extrano);
        $this->putJson(route('api.v1.secret-santas.participation.join', $santa))->assertForbidden();

        app(SecretSantaService::class)->draw($santa);
        $dani = User::factory()->create();
        $grupo->members()->create(['user_id' => $dani->id, 'status' => 'aceptado']);

        Sanctum::actingAs($dani);
        $this->putJson(route('api.v1.secret-santas.participation.join', $santa))->assertForbidden();
        $this->assertNull($santa->participantFor($dani));
    }

    // --- El sorteo -----------------------------------------------------------

    public function test_the_draw_is_one_round_and_leaves_out_who_did_not_answer(): void
    {
        Notification::fake();
        $ana = User::factory()->create();
        $otros = User::factory()->count(4)->create();
        $callado = User::factory()->create();
        $grupo = $this->grupo($ana, ...$otros, ...[$callado]);
        $santa = $this->amigoSecreto($grupo, $ana, ...$otros);
        SecretSantaParticipant::factory()->create(['secret_santa_id' => $santa->id, 'user_id' => $callado->id]);

        Sanctum::actingAs($otros[0]);
        $this->postJson(route('api.v1.secret-santas.draw', $santa))->assertForbidden();

        Sanctum::actingAs($ana);
        $this->postJson(route('api.v1.secret-santas.draw', $santa))
            ->assertOk()
            ->assertJsonPath('data.status', 'sorteado')
            ->assertJsonPath('data.participants_count', 5)
            ->assertJsonPath('data.pending_count', 0);

        $this->assertNull($santa->participantFor($callado));
        $asignaciones = $this->asignaciones($santa);
        $this->assertCount(5, $asignaciones);
        $this->assertUnaSolaRonda($asignaciones);

        Notification::assertSentTo([$ana, ...$otros], SecretSantaDrawn::class);
        Notification::assertNotSentTo($callado, SecretSantaDrawn::class);

        // No se vuelve a sortear: cambiaría lo que cada uno ya sabe.
        $this->postJson(route('api.v1.secret-santas.draw', $santa))->assertUnprocessable();
        $this->assertSame($asignaciones, $this->asignaciones($santa));
    }

    public function test_it_takes_three_to_draw(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $santa = $this->amigoSecreto($this->grupo($ana, $bruno), $ana, $bruno);

        Sanctum::actingAs($ana);
        $this->postJson(route('api.v1.secret-santas.draw', $santa))
            ->assertUnprocessable()
            ->assertJsonPath('errors.secret_santa.0', 'Hacen falta al menos tres personas que participen.');
        $this->assertFalse($santa->fresh()->isDrawn());
    }

    /**
     * Lo que importa de todo esto: ni quien organiza, ni otro participante, ni la
     * persona sorteada saben quién le regala a quién.
     */
    public function test_only_the_giver_learns_who_they_got(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $camila = User::factory()->create();
        $diego = User::factory()->create();
        $mirona = User::factory()->create();
        $grupo = $this->grupo($ana, $bruno, $camila, $diego, $mirona);
        $santa = $this->amigoSecreto($grupo, $ana, $bruno, $camila, $diego);
        app(SecretSantaService::class)->draw($santa);
        $asignaciones = $this->asignaciones($santa);

        foreach ([$ana, $bruno, $camila, $diego] as $persona) {
            Sanctum::actingAs($persona);
            $respuesta = $this->getJson(route('api.v1.secret-santas.show', $santa))->assertOk();

            $respuesta->assertJsonPath('data.me.gives_to.user.username', $asignaciones[$persona->username]);
            // La lista del grupo también trae a quienes participan, para sus fotos.
            $delGrupo = $this->getJson(route('api.v1.secret-santas.index', $grupo))->json('data.0.participants');
            $this->assertCount(4, $delGrupo);
            foreach ([...$respuesta->json('data.participants'), ...$delGrupo] as $participante) {
                $this->assertSame(['status', 'user'], array_keys($participante));
            }
            $this->assertSame(
                $asignaciones[$persona->username],
                $this->getJson(route('api.v1.secret-santas.mine'))->json('data.0.me.gives_to.user.username'),
            );
        }

        // Quien está en el grupo y no participa ve que se sorteó, y nada más.
        Sanctum::actingAs($mirona);
        $this->getJson(route('api.v1.secret-santas.show', $santa))
            ->assertOk()
            ->assertJsonPath('data.status', 'sorteado')
            ->assertJsonPath('data.me', null);
        $this->getJson(route('api.v1.secret-santas.index', $grupo))->assertJsonPath('data.0.me', null);
    }

    // --- La lista para el amigo secreto ----------------------------------------

    public function test_the_chosen_list_opens_only_to_whoever_gives_to_its_owner(): void
    {
        Notification::fake();
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $camila = User::factory()->create();
        $diego = User::factory()->create();
        $grupo = $this->grupo($ana, $bruno, $camila, $diego);
        $santa = $this->amigoSecreto($grupo, $ana, $bruno, $camila, $diego);
        $privada = Wishlist::factory()->visibility(WishlistVisibility::PRIVATE)->withGifts()->create(['user_id' => $camila->id]);
        $ajena = Wishlist::factory()->create(['user_id' => $bruno->id]);

        Sanctum::actingAs($camila);
        $this->patchJson(route('api.v1.secret-santas.participation.wishlist', $santa), ['wishlist_id' => $ajena->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('wishlist_id');
        $this->patchJson(route('api.v1.secret-santas.participation.wishlist', $santa), ['wishlist_id' => $privada->id])
            ->assertNoContent();
        $this->getJson(route('api.v1.secret-santas.show', $santa))
            ->assertJsonPath('data.me.wishlist', ['id' => $privada->id, 'name' => $privada->name]);

        // Antes del sorteo no hay a quién mostrársela.
        foreach ([$ana, $bruno, $diego] as $persona) {
            $this->assertFalse($persona->can('view', $privada));
        }

        app(SecretSantaService::class)->draw($santa);
        $quienLeRegala = User::where('username', array_search($camila->username, $this->asignaciones($santa), true))->first();

        foreach ([$ana, $bruno, $diego] as $persona) {
            $this->assertSame($persona->is($quienLeRegala), $persona->can('view', $privada));
        }

        Sanctum::actingAs($quienLeRegala);
        $this->getJson(route('api.v1.secret-santas.show', $santa))
            ->assertJsonPath('data.me.gives_to.wishlist', ['id' => $privada->id, 'name' => $privada->name]);
        $this->getJson(route('api.v1.wishlists.show', $privada))->assertOk();
        $reservas = app(ReservationService::class);
        $reserva = $reservas->reserve(Gift::factory()->in($privada)->create(), $privada, $quienLeRegala);

        // Si se elimina el amigo secreto, la lista se cierra y la reserva se suelta con aviso.
        Sanctum::actingAs($ana);
        $this->deleteJson(route('api.v1.secret-santas.destroy', $santa))->assertNoContent();
        $this->assertFalse($quienLeRegala->fresh()->can('view', $privada));
        $this->assertSame(1, $reservas->releaseUnreachable());
        $this->assertFalse($reserva->fresh()->isActive());
        Notification::assertSentTo($quienLeRegala, ReservationReleased::class);
    }

    // --- Salir después del sorteo -------------------------------------------

    public function test_whoever_gave_to_someone_who_leaves_gets_who_was_next(): void
    {
        Notification::fake();
        $personas = User::factory()->count(4)->create();
        $grupo = $this->grupo(...$personas);
        $santa = $this->amigoSecreto($grupo, ...$personas);
        app(SecretSantaService::class)->draw($santa);

        $antes = $this->asignaciones($santa);
        $sale = $personas[1];
        $leRegalaba = array_search($sale->username, $antes, true);

        Sanctum::actingAs($sale);
        $this->deleteJson(route('api.v1.secret-santas.participation.destroy', $santa))->assertNoContent();

        $despues = $this->asignaciones($santa);
        $this->assertArrayNotHasKey($sale->username, $despues);
        // Solo cambia lo de quien le regalaba: ahora le toca a quien le tocaba al que salió.
        $this->assertSame($antes[$sale->username], $despues[$leRegalaba]);
        foreach ($despues as $quien => $aQuien) {
            if ($quien !== $leRegalaba) {
                $this->assertSame($antes[$quien], $aQuien);
            }
        }
        $this->assertUnaSolaRonda($despues);
        Notification::assertSentTo(User::where('username', $leRegalaba)->first(), SecretSantaReassigned::class);
        Notification::assertSentTimes(SecretSantaReassigned::class, 1);

        // Salir del grupo es salir también del amigo secreto.
        $otro = User::where('username', $despues[$leRegalaba])->first();
        Sanctum::actingAs($otro);
        $this->deleteJson(route('api.v1.groups.membership.destroy', $grupo))->assertNoContent();
        $this->assertNull($santa->participantFor($otro));
        $this->assertUnaSolaRonda($this->asignaciones($santa));
    }

    public function test_with_one_person_left_nobody_gives_to_themselves(): void
    {
        $personas = User::factory()->count(3)->create();
        $santa = $this->amigoSecreto($this->grupo(...$personas), ...$personas);
        $servicio = app(SecretSantaService::class);
        $servicio->draw($santa);

        $servicio->leave($this->filaDe($santa, $personas[0]));
        $this->assertUnaSolaRonda($this->asignaciones($santa));

        $servicio->leave($this->filaDe($santa, $personas[1]));
        $this->assertSame([$personas[2]->username => null], $this->asignaciones($santa));
    }

    // --- Avisos ---------------------------------------------------------------

    public function test_the_reminder_goes_once_a_few_days_before(): void
    {
        Notification::fake();
        $personas = User::factory()->count(3)->create();
        $grupo = $this->grupo(...$personas);
        $pronto = $this->amigoSecreto($grupo, ...$personas);
        $pronto->update(['exchange_date' => now()->addDays(3)->toDateString()]);
        $lejos = $this->amigoSecreto($grupo, ...$personas);
        $lejos->update(['exchange_date' => now()->addDays(10)->toDateString()]);
        $sinSortear = $this->amigoSecreto($grupo, ...$personas);
        $sinSortear->update(['exchange_date' => now()->addDay()->toDateString()]);
        app(SecretSantaService::class)->draw($pronto);
        app(SecretSantaService::class)->draw($lejos);

        $this->artisan('secret-santas:remind')->assertSuccessful();
        $this->artisan('secret-santas:remind')->assertSuccessful();

        foreach ($personas as $persona) {
            Notification::assertSentToTimes($persona, SecretSantaReminder::class, 1);
        }
        $this->assertNotNull($pronto->fresh()->reminded_at);
        $this->assertNull($lejos->fresh()->reminded_at);
    }

    public function test_the_draw_notice_does_not_name_who_you_got(): void
    {
        $personas = User::factory()->count(3)->create();
        $santa = $this->amigoSecreto($this->grupo(...$personas), ...$personas);
        $santa->update(['name' => 'Navidad']);
        app(SecretSantaService::class)->draw($santa);
        $fila = $this->filaDe($santa, $personas[0]);

        $aviso = (new SecretSantaDrawn($fila))->toArray($personas[0]);

        $this->assertSame('Ya se sorteó el amigo secreto «Navidad»', $aviso['titulo']);
        $this->assertSame("/grupos/{$santa->group_id}/amigo-secreto/{$santa->id}", $aviso['url']);
        foreach ($personas as $persona) {
            $this->assertStringNotContainsString($persona->username, implode(' ', $aviso));
        }
    }
}
