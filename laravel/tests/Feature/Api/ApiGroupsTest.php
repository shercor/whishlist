<?php

namespace Tests\Feature\Api;

use App\Enums\AccessRequestStatus;
use App\Enums\AccessSource;
use App\Enums\WishlistVisibility;
use App\Models\Follow;
use App\Models\Gift;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Models\Wishlist;
use App\Notifications\GroupInvited;
use App\Notifications\ReservationReleased;
use App\Services\ReservationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Los grupos: quién entra, quién manda y qué abre estar en uno.
 */
class ApiGroupsTest extends TestCase
{
    use RefreshDatabase;

    private function lista(User $dueno, WishlistVisibility $visibilidad = WishlistVisibility::PUBLIC): Wishlist
    {
        return Wishlist::factory()->visibility($visibilidad)->withGifts()->create(['user_id' => $dueno->id]);
    }

    /**
     * @return array<int, int>
     */
    private function descubrir(array $filtros): array
    {
        return array_column($this->getJson(route('api.v1.discover', $filtros))->assertOk()->json('data'), 'id');
    }

    // --- Qué abre estar en un grupo -----------------------------------------

    public function test_an_invitation_opens_nothing_until_it_is_accepted(): void
    {
        $ana = User::factory()->create(['is_private' => true]);
        $bruno = User::factory()->create(['is_private' => true]);
        $deAna = $this->lista($ana);
        $deBruno = $this->lista($bruno);
        $grupo = Group::factory()->withAdmin($ana)->create();

        Sanctum::actingAs($ana);
        $this->postJson(route('api.v1.groups.members.store', $grupo), ['username' => $bruno->username])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pendiente')
            ->assertJsonPath('data.is_admin', false);

        // Ni quien invita ve al invitado, ni al revés.
        $this->assertFalse($ana->can('view', $deBruno));
        $this->assertFalse($bruno->can('view', $deAna));
        $this->assertSame([], $this->descubrir(['people' => 'following']));
        $this->assertSame([], $this->descubrir(['group' => $grupo->id]));

        Sanctum::actingAs($bruno);
        $this->getJson(route('api.v1.groups.show', $grupo))->assertForbidden();
        $this->getJson(route('api.v1.discover', ['group' => $grupo->id]))->assertForbidden();

        $this->putJson(route('api.v1.groups.membership.accept', $grupo))->assertNoContent();

        $this->assertTrue($ana->can('view', $deBruno));
        $this->assertTrue($bruno->can('view', $deAna));
        $this->getJson(route('api.v1.users.show', $ana))
            ->assertOk()
            ->assertJsonPath('data.profile_open', true)
            ->assertJsonPath('data.follow_status', null)
            ->assertJsonPath('data.wishlists.0.id', $deAna->id);
    }

    public function test_private_lists_still_need_a_follow_and_the_owner(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        Group::factory()->withMembers($ana, $bruno)->create();
        $privada = $this->lista($ana, WishlistVisibility::PRIVATE);

        $this->assertFalse($bruno->can('view', $privada));
        $this->assertFalse($bruno->can('requestAccess', $privada));

        // Una invitación vieja a la lista no revive por compartir un grupo: se
        // cayó cuando dejó de seguirla.
        $privada->accesses()->create([
            'user_id' => $bruno->id,
            'status' => AccessRequestStatus::APPROVED->label(),
            'source' => AccessSource::INVITATION->label(),
        ]);
        $this->assertFalse($bruno->can('view', $privada));

        Sanctum::actingAs($bruno);
        $this->assertSame([], $this->descubrir(['people' => 'following']));
        $this->getJson(route('api.v1.wishlists.show', $privada))
            ->assertForbidden()
            ->assertJsonPath('can_request', false);

        Follow::factory()->between($bruno, $ana)->accepted()->create();
        $this->assertTrue($bruno->can('view', $privada));
    }

    public function test_discover_puts_groupmates_with_my_people_after_those_i_follow(): void
    {
        $yo = User::factory()->create();
        $sigo = User::factory()->create(['is_private' => true]);
        $delGrupo = User::factory()->create(['is_private' => true]);
        $delGrupoAbierta = User::factory()->create(['is_private' => false]);
        $invitada = User::factory()->create(['is_private' => false]);
        $otra = User::factory()->create(['is_private' => false]);
        Follow::factory()->between($yo, $sigo)->accepted()->create();
        $grupo = Group::factory()->withMembers($yo, $delGrupo, $delGrupoAbierta)->create();
        GroupMember::factory()->create(['group_id' => $grupo->id, 'user_id' => $invitada->id]);
        // Un grupo ajeno no junta a nadie conmigo.
        Group::factory()->withMembers($delGrupo, $otra)->create();

        $deQuienSigo = $this->lista($sigo);
        $deGrupo = $this->lista($delGrupo);
        $deGrupoAbierta = $this->lista($delGrupoAbierta);
        $this->lista($delGrupo, WishlistVisibility::PRIVATE);
        $deInvitada = $this->lista($invitada);
        $deOtra = $this->lista($otra);
        $this->lista($yo);

        Sanctum::actingAs($yo);

        $miGente = $this->descubrir(['people' => 'following']);
        $this->assertSame([$deQuienSigo->id, $deGrupoAbierta->id, $deGrupo->id], $miGente);
        foreach (Wishlist::findMany($miGente) as $visible) {
            $this->assertTrue($yo->can('view', $visible));
        }
        $this->assertEqualsCanonicalizing([$deInvitada->id, $deOtra->id], $this->descubrir(['people' => 'others']));
        $this->assertEqualsCanonicalizing([$deGrupo->id, $deGrupoAbierta->id], $this->descubrir(['group' => $grupo->id]));
    }

    public function test_leaving_closes_the_lists_at_once_and_releases_what_was_reserved(): void
    {
        Notification::fake();
        $ana = User::factory()->create(['is_private' => true]);
        $bruno = User::factory()->create();
        $grupo = Group::factory()->withAdmin($ana)->withMembers($bruno)->create();
        $lista = $this->lista($ana);
        $reservas = app(ReservationService::class);
        $reserva = $reservas->reserve(Gift::factory()->in($lista)->create(), $lista, $bruno);

        $this->assertSame(0, $reservas->releaseUnreachable());

        Sanctum::actingAs($bruno);
        $this->deleteJson(route('api.v1.groups.membership.destroy', $grupo))->assertNoContent();

        $this->assertFalse($bruno->can('view', $lista));
        $this->assertSame(1, $reservas->releaseUnreachable());
        $this->assertFalse($reserva->fresh()->isActive());
        Notification::assertSentTo($bruno, ReservationReleased::class);
    }

    // --- Quién manda --------------------------------------------------------

    public function test_whoever_creates_it_is_its_only_admin_and_can_name_others(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $carla = User::factory()->create();

        Sanctum::actingAs($ana);
        $id = $this->postJson(route('api.v1.groups.store'), ['name' => 'Familia'])
            ->assertCreated()
            ->assertJsonPath('data.is_admin', true)
            ->assertJsonPath('data.members_count', 1)
            ->json('data.id');
        $grupo = Group::findOrFail($id);
        GroupMember::factory()->accepted()->create(['group_id' => $id, 'user_id' => $bruno->id]);

        Sanctum::actingAs($bruno);
        $this->postJson(route('api.v1.groups.members.store', $grupo), ['username' => $carla->username])
            ->assertForbidden();

        Sanctum::actingAs($ana);
        $this->patchJson(route('api.v1.groups.members.update', [$grupo, $bruno]), ['is_admin' => true])
            ->assertOk()
            ->assertJsonPath('data.is_admin', true);

        Sanctum::actingAs($bruno);
        $this->postJson(route('api.v1.groups.members.store', $grupo), ['username' => $carla->username])
            ->assertCreated();

        // Quien no ha aceptado no puede administrar nada.
        $this->patchJson(route('api.v1.groups.members.update', [$grupo, $carla]), ['is_admin' => true])
            ->assertUnprocessable();
    }

    public function test_a_plain_member_cannot_manage_nor_see_the_link_or_who_was_invited(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $invitada = User::factory()->create();
        $grupo = Group::factory()->withAdmin($ana)->withMembers($bruno)->create();
        GroupMember::factory()->create(['group_id' => $grupo->id, 'user_id' => $invitada->id]);

        foreach ([$bruno, $invitada, User::factory()->create()] as $sinPermiso) {
            Sanctum::actingAs($sinPermiso);

            $this->patchJson(route('api.v1.groups.update', $grupo), ['name' => 'Otro'])->assertForbidden();
            $this->putJson(route('api.v1.groups.link.renew', $grupo))->assertForbidden();
            $this->patchJson(route('api.v1.groups.members.update', [$grupo, $bruno]), ['is_admin' => true])->assertForbidden();
            $this->deleteJson(route('api.v1.groups.members.destroy', [$grupo, $ana]))->assertForbidden();
            $this->deleteJson(route('api.v1.groups.destroy', $grupo))->assertForbidden();
        }

        Sanctum::actingAs($bruno);
        $respuesta = $this->getJson(route('api.v1.groups.show', $grupo))
            ->assertOk()
            ->assertJsonPath('data.is_admin', false)
            ->assertJsonPath('data.members_count', 2)
            ->assertJsonMissingPath('data.invite_token');
        $this->assertStringNotContainsString($invitada->username, $respuesta->content());

        Sanctum::actingAs($ana);
        $this->getJson(route('api.v1.groups.show', $grupo))
            ->assertJsonPath('data.invite_token', $grupo->invite_token)
            ->assertJsonPath('data.members_count', 2)
            ->assertJsonCount(3, 'data.members')
            ->assertJsonPath('data.members.0.user.username', $ana->username);
    }

    public function test_a_group_with_people_never_runs_out_of_admins(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $grupo = Group::factory()->withAdmin($ana)->withMembers($bruno)->create();

        Sanctum::actingAs($ana);
        $this->deleteJson(route('api.v1.groups.membership.destroy', $grupo))->assertUnprocessable();
        $this->deleteJson(route('api.v1.groups.members.destroy', [$grupo, $ana]))->assertUnprocessable();
        $this->patchJson(route('api.v1.groups.members.update', [$grupo, $ana]), ['is_admin' => false])
            ->assertUnprocessable();
        $this->assertTrue($grupo->isAdministeredBy($ana));

        $this->patchJson(route('api.v1.groups.members.update', [$grupo, $bruno]), ['is_admin' => true])->assertOk();
        $this->deleteJson(route('api.v1.groups.membership.destroy', $grupo))->assertNoContent();

        // La última persona se lleva el grupo, con sus invitaciones sin responder.
        GroupMember::factory()->create(['group_id' => $grupo->id]);
        Sanctum::actingAs($bruno);
        $this->deleteJson(route('api.v1.groups.membership.destroy', $grupo))->assertNoContent();
        $this->assertModelMissing($grupo);
        $this->assertSame(0, GroupMember::count());
    }

    // --- Cómo se entra ------------------------------------------------------

    public function test_an_invitation_is_told_once_and_counts_as_something_to_answer(): void
    {
        Notification::fake();
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $grupo = Group::factory()->withAdmin($ana)->create(['name' => 'Familia']);

        Sanctum::actingAs($ana);
        $invitar = fn (string $usuario) => $this->postJson(
            route('api.v1.groups.members.store', $grupo),
            ['username' => $usuario]
        );
        $invitar($bruno->username)->assertCreated();
        $invitar($bruno->username)->assertCreated();
        $invitar('nadie_usa_esto')->assertUnprocessable()->assertJsonValidationErrors('username');
        // Invitar a quien ya está no le quita su lugar.
        $invitar($ana->username)->assertJsonPath('data.status', 'aceptado')->assertJsonPath('data.is_admin', true);

        Notification::assertSentToTimes($bruno, GroupInvited::class, 1);
        Notification::assertNotSentTo($ana, GroupInvited::class);

        Sanctum::actingAs($bruno);
        $this->getJson(route('api.v1.me.show'))->assertJsonPath('meta.pending_requests', 1);
        $this->getJson(route('api.v1.groups.index'))
            ->assertOk()
            ->assertJsonCount(0, 'data.groups')
            ->assertJsonPath('data.invitations.0.group', ['id' => $grupo->id, 'name' => 'Familia', 'members_count' => 1])
            ->assertJsonPath('data.invitations.0.invited_by.username', $ana->username);

        $this->deleteJson(route('api.v1.groups.membership.destroy', $grupo))->assertNoContent();
        $this->getJson(route('api.v1.me.show'))->assertJsonPath('meta.pending_requests', 0);
        $this->putJson(route('api.v1.groups.membership.accept', $grupo))->assertNotFound();
    }

    public function test_the_notice_names_the_group_and_leads_to_requests(): void
    {
        $ana = User::factory()->create(['username' => 'ana', 'show_name' => false]);
        $invitacion = GroupMember::factory()->create([
            'group_id' => Group::factory()->create(['name' => 'Familia'])->id,
            'invited_by_id' => $ana->id,
        ]);

        $aviso = (new GroupInvited($invitacion))->toArray($invitacion->user);

        $this->assertSame('@ana te invitó al grupo «Familia»', $aviso['titulo']);
        $this->assertSame('/avisos?ver=solicitudes', $aviso['url']);
    }

    public function test_the_link_shows_the_group_before_joining(): void
    {
        $ana = User::factory()->create();
        $carla = User::factory()->create();
        $grupo = Group::factory()->withAdmin($ana)->create(['name' => 'Familia']);
        $enlace = $grupo->invite_token;

        Sanctum::actingAs($carla);
        $this->getJson(route('api.v1.group-links.show', $enlace))
            ->assertOk()
            ->assertExactJson(['data' => [
                'id' => $grupo->id, 'name' => 'Familia', 'members_count' => 1, 'is_member' => false,
            ]]);
        $this->assertFalse($grupo->hasMember($carla));

        $this->postJson(route('api.v1.group-links.join', $enlace))->assertOk()->assertJsonPath('data.id', $grupo->id);
        $this->assertTrue($grupo->hasMember($carla));
        $this->assertFalse($grupo->isAdministeredBy($carla));

        // Abrirlo otra vez no le quita la administración a nadie.
        Sanctum::actingAs($ana);
        $this->postJson(route('api.v1.group-links.join', $enlace))->assertOk();
        $this->assertTrue($grupo->isAdministeredBy($ana));

        // A quien tenía una invitación sin responder, se la da por aceptada.
        $invitada = User::factory()->create();
        GroupMember::factory()->create(['group_id' => $grupo->id, 'user_id' => $invitada->id]);
        Sanctum::actingAs($invitada);
        $this->postJson(route('api.v1.group-links.join', $enlace))->assertOk();
        $this->assertTrue($grupo->hasMember($invitada));
    }

    public function test_whoever_is_removed_cannot_come_back_with_the_link(): void
    {
        $ana = User::factory()->create();
        $bruno = User::factory()->create();
        $grupo = Group::factory()->withAdmin($ana)->withMembers($bruno)->create();
        $invitacion = GroupMember::factory()->create(['group_id' => $grupo->id]);
        $enlace = $grupo->invite_token;

        Sanctum::actingAs($ana);
        // Retirar una invitación no cambia el enlace: esa persona no estaba adentro.
        $this->deleteJson(route('api.v1.groups.members.destroy', [$grupo, $invitacion->user]))->assertNoContent();
        $this->assertSame($enlace, $grupo->fresh()->invite_token);

        $this->deleteJson(route('api.v1.groups.members.destroy', [$grupo, $bruno]))->assertNoContent();
        $this->deleteJson(route('api.v1.groups.members.destroy', [$grupo, $bruno]))->assertNotFound();

        Sanctum::actingAs($bruno);
        $this->getJson(route('api.v1.group-links.show', $enlace))->assertNotFound();
        $this->postJson(route('api.v1.group-links.join', $enlace))->assertNotFound();
        $this->assertFalse($grupo->hasMember($bruno));
    }
}
