<?php

namespace Tests\Feature\Api;

use App\Enums\ItemPriority;
use App\Enums\WishlistVisibility;
use App\Models\Gift;
use App\Models\Product;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * El regalo es de la persona y no de una lista: se crea una vez y puede estar en
 * varias, o en ninguna.
 *
 * Lo que se cuida acá es que las listas sigan siendo lo único que abre un regalo a
 * los demás, y que reservarlo desde una lo deje reservado en todas.
 */
class ApiGiftsTest extends TestCase
{
    use RefreshDatabase;

    private User $duenio;

    protected function setUp(): void
    {
        parent::setUp();

        $this->duenio = User::factory()->create(['is_private' => false]);
    }

    private function lista(WishlistVisibility $visibilidad = WishlistVisibility::PUBLIC): Wishlist
    {
        return Wishlist::factory()->visibility($visibilidad)->create(['user_id' => $this->duenio->id]);
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function nuevo(array $extra = []): array
    {
        return [
            'product_id' => Product::factory()->create()->id,
            'priority' => ItemPriority::MEDIUM->label(),
            ...$extra,
        ];
    }

    // --- Crear y elegir listas -----------------------------------------------

    public function test_a_gift_can_be_created_in_several_lists_at_once(): void
    {
        [$cumple, $navidad, $otra] = [$this->lista(), $this->lista(), $this->lista()];
        Sanctum::actingAs($this->duenio);

        $respuesta = $this->postJson(route('api.v1.gifts.store'), $this->nuevo([
            'wishlist_ids' => [$cumple->id, $navidad->id],
        ]))->assertCreated();

        $this->assertEqualsCanonicalizing(
            [$cumple->id, $navidad->id],
            $respuesta->json('data.wishlists.*.id')
        );
        $this->assertSame(1, $cumple->gifts()->count());
        $this->assertSame(1, $navidad->gifts()->count());
        $this->assertSame(0, $otra->gifts()->count());
        $this->assertSame(1, $this->duenio->gifts()->count());
    }

    public function test_a_gift_can_be_kept_without_any_list(): void
    {
        Sanctum::actingAs($this->duenio);

        $this->postJson(route('api.v1.gifts.store'), $this->nuevo())
            ->assertCreated()
            ->assertJsonPath('data.wishlists', []);
    }

    /**
     * Una lista ajena, una borrada y una repetida: ninguna deja el regalo creado.
     */
    public function test_only_my_own_lists_can_be_chosen(): void
    {
        $ajena = Wishlist::factory()->create();
        $borrada = $this->lista();
        $borrada->delete();
        $mia = $this->lista();

        Sanctum::actingAs($this->duenio);

        foreach ([[$ajena->id], [$borrada->id], [$mia->id, $mia->id], [999999], ['x']] as $listas) {
            $this->postJson(route('api.v1.gifts.store'), $this->nuevo(['wishlist_ids' => $listas]))
                ->assertUnprocessable();
        }

        $this->assertSame(0, Gift::count());

        $gift = Gift::factory()->in($mia)->create();
        $this->patchJson(route('api.v1.gifts.update', $gift), ['wishlist_ids' => [$ajena->id]])
            ->assertUnprocessable();

        $this->assertSame([$mia->id], $gift->wishlists()->pluck('wishlists.id')->all());
    }

    public function test_editing_changes_the_lists_only_when_they_are_sent(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        $gift = Gift::factory()->in($cumple)->create();
        Sanctum::actingAs($this->duenio);

        $this->patchJson(route('api.v1.gifts.update', $gift), ['notes' => 'El azul'])
            ->assertOk()
            ->assertJsonPath('data.wishlists.0.id', $cumple->id);

        // Y al revés: cambiar las listas no borra las notas.
        $this->patchJson(route('api.v1.gifts.update', $gift), ['wishlist_ids' => [$navidad->id]])
            ->assertOk()
            ->assertJsonPath('data.notes', 'El azul')
            ->assertJsonPath('data.wishlists.*.id', [$navidad->id]);

        $this->patchJson(route('api.v1.gifts.update', $gift), ['wishlist_ids' => []])
            ->assertOk()
            ->assertJsonPath('data.wishlists', []);
    }

    // --- En todas mis listas -------------------------------------------------

    /**
     * Va a todas las que tengo y a las que cree después. A una lista nueva no
     * llegan los que ya me llegaron, ni los de otra persona.
     */
    public function test_a_gift_in_all_my_lists_also_goes_to_the_ones_i_create_later(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        Sanctum::actingAs($this->duenio);

        // `wishlist_ids` no cuenta cuando va en todas.
        $id = $this->postJson(route('api.v1.gifts.store'), $this->nuevo([
            'in_all_wishlists' => true,
            'wishlist_ids' => [$cumple->id],
        ]))
            ->assertCreated()
            ->assertJsonPath('data.in_all_wishlists', true)
            ->json('data.id');
        $this->assertEqualsCanonicalizing(
            [$cumple->id, $navidad->id],
            Gift::findOrFail($id)->wishlists()->pluck('wishlists.id')->all()
        );

        $recibido = Gift::factory()->for($this->duenio)->received()->create(['in_all_wishlists' => true]);
        $ajeno = Gift::factory()->create(['in_all_wishlists' => true]);

        $nueva = $this->postJson(route('api.v1.wishlists.store'), ['name' => 'Verano', 'visibility' => 'publica'])
            ->assertCreated()
            ->json('data.id');

        $this->getJson(route('api.v1.wishlists.gifts.index', $nueva))
            ->assertJsonPath('data.*.id', [$id]);
        $this->assertFalse($recibido->wishlists()->exists());
        $this->assertFalse($ajeno->wishlists()->whereKey($nueva)->exists());
    }

    /**
     * Sacarlo de una lista lo deja en las demás, pero ya no en todas: la próxima
     * lista no lo trae.
     */
    public function test_taking_it_out_of_one_list_means_it_is_no_longer_in_all(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        $gift = Gift::factory()->in($cumple, $navidad)->create(['in_all_wishlists' => true]);
        Sanctum::actingAs($this->duenio);

        $this->deleteJson(route('api.v1.wishlists.gifts.destroy', [$cumple, $gift]))->assertNoContent();

        $this->assertFalse($gift->fresh()->in_all_wishlists);
        $this->assertSame([$navidad->id], $gift->wishlists()->pluck('wishlists.id')->all());
        $this->assertFalse($this->lista()->gifts()->exists());
    }

    /**
     * Elegir listas o mandar la marca en falso se la quita; cambiar otra cosa, no.
     */
    public function test_editing_takes_it_out_of_all_only_when_it_says_so(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        $gift = Gift::factory()->in($cumple, $navidad)->create(['in_all_wishlists' => true]);
        Sanctum::actingAs($this->duenio);

        $this->patchJson(route('api.v1.gifts.update', $gift), ['notes' => 'El azul'])
            ->assertJsonPath('data.in_all_wishlists', true);

        // En falso y sin listas: quedan las que tenía, pero las nuevas no lo traen.
        $this->patchJson(route('api.v1.gifts.update', $gift), ['in_all_wishlists' => false])
            ->assertJsonPath('data.in_all_wishlists', false);
        $this->assertSame(2, $gift->wishlists()->count());

        $this->patchJson(route('api.v1.gifts.update', $gift), ['in_all_wishlists' => true])
            ->assertJsonPath('data.in_all_wishlists', true);

        $this->patchJson(route('api.v1.gifts.update', $gift), ['wishlist_ids' => [$navidad->id]])
            ->assertJsonPath('data.in_all_wishlists', false)
            ->assertJsonPath('data.wishlists.*.id', [$navidad->id]);
    }

    /**
     * A quien mira la lista no se le dice que el regalo está en todas: sabría que
     * hay otras.
     */
    public function test_only_the_owner_knows_it_is_in_all_the_lists(): void
    {
        $lista = $this->lista();
        Gift::factory()->in($lista)->create(['in_all_wishlists' => true]);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson(route('api.v1.wishlists.gifts.index', $lista))
            ->assertOk()
            ->assertJsonMissingPath('data.0.in_all_wishlists');

        Sanctum::actingAs($this->duenio);
        $this->getJson(route('api.v1.wishlists.gifts.index', $lista))
            ->assertJsonPath('data.0.in_all_wishlists', true);
    }

    // --- Desde la lista ------------------------------------------------------

    public function test_a_gift_i_have_can_be_put_in_a_list_and_taken_out(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        $gift = Gift::factory()->in($cumple)->create();
        Sanctum::actingAs($this->duenio);

        // Dos veces el mismo PUT deja lo mismo.
        $this->putJson(route('api.v1.wishlists.gifts.store', [$navidad, $gift]))->assertNoContent();
        $this->putJson(route('api.v1.wishlists.gifts.store', [$navidad, $gift]))->assertNoContent();
        $this->assertSame(1, $navidad->gifts()->count());

        // Sacarlo de una no lo saca de la otra ni lo borra.
        $this->deleteJson(route('api.v1.wishlists.gifts.destroy', [$cumple, $gift]))->assertNoContent();
        $this->assertSame([$navidad->id], $gift->wishlists()->pluck('wishlists.id')->all());
        $this->assertNotNull($gift->fresh());

        // Eliminarlo sí lo quita de todas.
        $this->deleteJson(route('api.v1.gifts.destroy', $gift))->assertNoContent();
        $this->getJson(route('api.v1.wishlists.gifts.index', $navidad))->assertJsonCount(0, 'data');
    }

    /**
     * Hacen falta las dos cosas: que la lista sea mía y que el regalo también.
     */
    public function test_neither_a_foreign_gift_nor_a_foreign_list_can_be_mixed_with_mine(): void
    {
        $miLista = $this->lista();
        $miRegalo = Gift::factory()->in($miLista)->create();
        $suLista = Wishlist::factory()->withGifts()->visibility(WishlistVisibility::PUBLIC)->create();
        $suRegalo = $suLista->gifts()->firstOrFail();

        Sanctum::actingAs($this->duenio);

        foreach ([[$miLista, $suRegalo], [$suLista, $miRegalo], [$suLista, $suRegalo]] as $par) {
            $this->putJson(route('api.v1.wishlists.gifts.store', $par))->assertForbidden();
            $this->deleteJson(route('api.v1.wishlists.gifts.destroy', $par))->assertForbidden();
        }

        $this->assertSame(1, $miLista->gifts()->count());
        $this->assertSame(1, $suLista->gifts()->count());
    }

    // --- Mis regalos ---------------------------------------------------------

    public function test_my_gifts_are_mine_newest_first_and_received_last(): void
    {
        $antiguo = Gift::factory()->in($this->lista())->create();
        $recibido = Gift::factory()->for($this->duenio)->received()->create();
        $reciente = Gift::factory()->for($this->duenio)->create();
        Gift::factory()->create();

        Sanctum::actingAs($this->duenio);

        $this->getJson(route('api.v1.gifts.index'))
            ->assertOk()
            ->assertJsonPath('data.*.id', [$reciente->id, $antiguo->id, $recibido->id])
            ->assertJsonPath('meta.total', 3);
    }

    /**
     * Para ofrecer qué sumar a una lista: ni lo que ya está en ella ni lo que ya
     * llegó. Lo que está en todas sí va, para poder sacarlo de ahí.
     */
    public function test_my_gifts_can_leave_out_the_ones_already_in_a_list(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        Gift::factory()->in($cumple)->create();
        Gift::factory()->in($cumple, $navidad)->create();
        $deNavidad = Gift::factory()->in($navidad)->create();
        $suelto = Gift::factory()->for($this->duenio)->create();
        Gift::factory()->for($this->duenio)->received()->create();
        $enTodas = Gift::factory()->in($cumple, $navidad)->create(['in_all_wishlists' => true]);

        Sanctum::actingAs($this->duenio);

        $this->getJson(route('api.v1.gifts.index', ['without_wishlist' => $cumple->id]))
            ->assertOk()
            ->assertJsonPath('data.*.id', [$enTodas->id, $suelto->id, $deNavidad->id]);
    }

    // --- Lo que ven los demás ------------------------------------------------

    /**
     * Reservado desde una lista, aparece reservado en todas: es el mismo regalo.
     */
    public function test_reserving_from_one_list_takes_it_in_all_of_them(): void
    {
        [$cumple, $navidad] = [$this->lista(), $this->lista()];
        $gift = Gift::factory()->in($cumple, $navidad)->create();

        Sanctum::actingAs(User::factory()->create());
        $this->postJson(route('api.v1.reservations.store'), ['gift_id' => $gift->id, 'wishlist_id' => $cumple->id])
            ->assertCreated()
            ->assertJsonPath('data.wishlist.id', $cumple->id);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson(route('api.v1.wishlists.gifts.index', $navidad))
            ->assertJsonPath('data.0.is_reserved', true);
        $this->postJson(route('api.v1.reservations.store'), ['gift_id' => $gift->id, 'wishlist_id' => $navidad->id])
            ->assertForbidden();

        $this->assertSame(1, $gift->reservations()->count());
    }

    /**
     * El permiso para reservar sale de la lista que se mira. Si bastara con
     * nombrar cualquiera que se pueda ver, se podrían reservar regalos que solo
     * están en listas privadas, o en ninguna.
     */
    public function test_a_gift_cannot_be_reserved_through_a_list_where_it_is_not(): void
    {
        $publica = $this->lista();
        $privada = $this->lista(WishlistVisibility::PRIVATE);
        $oculto = Gift::factory()->in($privada)->create();
        $sinLista = Gift::factory()->for($this->duenio)->create();

        Sanctum::actingAs(User::factory()->create());

        foreach ([[$oculto, $publica], [$oculto, $privada], [$sinLista, $publica]] as [$gift, $lista]) {
            $this->postJson(route('api.v1.reservations.store'), ['gift_id' => $gift->id, 'wishlist_id' => $lista->id])
                ->assertForbidden();
        }

        $this->assertSame(0, Reservation::count());
    }

    /**
     * Sin lista lo ve solo su dueño: no hay camino que se lo muestre a otra
     * persona, ni siquiera con el perfil abierto.
     */
    public function test_a_gift_without_lists_is_only_for_its_owner(): void
    {
        $this->lista();
        Gift::factory()->for($this->duenio)->create(['alias' => 'Algo que todavía no decido']);

        Sanctum::actingAs(User::factory()->create());

        foreach ([
            route('api.v1.gifts.index'),
            route('api.v1.discover'),
            route('api.v1.users.show', $this->duenio),
            route('api.v1.wishlists.show', $this->duenio->wishlists()->first()),
            route('api.v1.wishlists.gifts.index', $this->duenio->wishlists()->first()),
        ] as $url) {
            $cuerpo = json_encode($this->getJson($url)->assertOk()->json(), JSON_UNESCAPED_UNICODE);
            $this->assertStringNotContainsString('todavía no decido', $cuerpo, "Se ve en {$url}");
        }
    }
}
