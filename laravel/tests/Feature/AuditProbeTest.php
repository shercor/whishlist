<?php

namespace Tests\Feature;

use App\Enums\ItemPriority;
use App\Enums\WishlistVisibility;
use App\Models\Category;
use App\Models\Follow;
use App\Models\Product;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistAccess;
use App\Models\WishlistItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Sonda de auditoría: recorre la API entera buscando agujeros, en vez de
 * comprobar una regla concreta.
 */
class AuditProbeTest extends TestCase
{
    use RefreshDatabase;

    private User $duenio;

    private User $extranio;

    private Wishlist $lista;

    private WishlistItem $item;

    protected function setUp(): void
    {
        parent::setUp();

        $this->duenio = User::factory()->create(['is_private' => true]);
        $this->extranio = User::factory()->create();
        $this->lista = Wishlist::factory()
            ->visibility(WishlistVisibility::PRIVATE)
            ->create(['user_id' => $this->duenio->id]);
        $this->item = WishlistItem::factory()->for($this->lista)->create();
    }

    /**
     * Un archivo de imagen real de cada formato.
     *
     * El webp se escribe desde bytes y no con `UploadedFile::fake()->image()`
     * a propósito: ese ayudante usa `imagewebp()`, que puede faltar en la imagen
     * de PHP. Justamente por eso hay que probarlo por el camino de verdad.
     */
    private function archivo(string $formato): UploadedFile
    {
        if ($formato !== 'webp') {
            return UploadedFile::fake()->image("foto.{$formato}", 1200, 900);
        }

        $ruta = tempnam(sys_get_temp_dir(), 'webp').'.webp';
        file_put_contents($ruta, base64_decode(
            'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA='
        ));

        return new UploadedFile($ruta, 'foto.webp', 'image/webp', null, true);
    }

    /**
     * Toda ruta que cambia algo, pedida por alguien sin relación con la lista.
     * Los datos son válidos a propósito: si no, el rechazo sería de validación y
     * no diría nada del permiso.
     */
    public function test_no_mutating_route_obeys_a_stranger(): void
    {
        $acceso = WishlistAccess::factory()->create(['wishlist_id' => $this->lista->id]);
        $follow = Follow::factory()->between($this->extranio, $this->duenio)->create();
        $lista = ['name' => 'Secuestrada', 'visibility' => WishlistVisibility::PRIVATE->label()];
        $regalo = [
            'name' => 'Colado',
            'category_id' => Category::factory()->create()->id,
            'priority' => ItemPriority::MEDIUM->label(),
        ];

        $peticiones = [
            'editar regalo' => ['patchJson', route('api.v1.items.update', $this->item), ['alias' => 'mío', 'priority' => ItemPriority::MEDIUM->label()]],
            'borrar regalo' => ['deleteJson', route('api.v1.items.destroy', $this->item), []],
            'marcar recibido' => ['putJson', route('api.v1.items.receipt.store', $this->item), []],
            'desmarcar recibido' => ['deleteJson', route('api.v1.items.receipt.destroy', $this->item), []],
            'ver los regalos' => ['getJson', route('api.v1.items.index', $this->lista), []],
            'agregar regalo' => ['postJson', route('api.v1.items.store', $this->lista), $regalo],
            'reservar' => ['postJson', route('api.v1.reservations.store'), ['wishlist_item_id' => $this->item->id]],
            'editar lista' => ['putJson', route('api.v1.wishlists.update', $this->lista), $lista],
            'borrar lista' => ['deleteJson', route('api.v1.wishlists.destroy', $this->lista), []],
            'repartir acceso' => ['postJson', route('api.v1.access.invite', $this->lista), ['username' => $this->extranio->username]],
            'quitar acceso' => ['deleteJson', route('api.v1.access.revoke', [$this->lista, $acceso]), []],
            'responder solicitud' => ['patchJson', route('api.v1.access.update', $acceso), ['status' => 'aprobado']],
            'responder seguimiento' => ['patchJson', route('api.v1.follows.update', $follow), ['decision' => 'aceptar']],
        ];

        foreach ($peticiones as $nombre => [$metodo, $url, $datos]) {
            $estado = $this->actingAs($this->extranio, 'sanctum')->$metodo($url, $datos)->status();

            $this->assertSame(403, $estado, "«{$nombre}» le respondió {$estado} a un extraño.");
        }

        // Nada de lo anterior debe haber tocado la lista ni sus regalos.
        $this->assertNotSame('Secuestrada', $this->lista->fresh()->name);
        $this->assertSame(1, $this->lista->items()->count());
        $this->assertNull($this->item->fresh()->received_at);
    }

    /**
     * La regla que sostiene el producto entero: nada de lo que le llega al dueño
     * puede llevar rastro de quién reservó qué, ni de que algo está reservado.
     */
    public function test_nothing_the_owner_receives_leaks_a_reservation(): void
    {
        $regalador = User::factory()->create([
            'name' => 'Ana Rojas',
            'username' => 'anarojas_9',
            'show_name' => true,
        ]);

        Reservation::factory()
            ->for($this->item, 'wishlistItem')
            ->for($regalador)
            ->create(['note' => 'Se lo llevo el sábado']);

        $urls = [
            route('api.v1.me.show'),
            route('api.v1.wishlists.index'),
            route('api.v1.wishlists.show', $this->lista),
            route('api.v1.items.index', $this->lista),
            route('api.v1.access.index'),
            route('api.v1.notifications.index'),
            route('api.v1.reservations.index'),
            route('api.v1.users.show', $this->duenio),
            route('api.v1.products.show', $this->item->product),
        ];

        foreach ($urls as $url) {
            $cuerpo = $this->actingAs($this->duenio, 'sanctum')->getJson($url)->assertOk()->json();

            foreach (['Ana Rojas', 'anarojas_9', 'Se lo llevo el sábado', 'reserved', 'my_reservation'] as $rastro) {
                $this->assertStringNotContainsString(
                    $rastro,
                    json_encode($cuerpo, JSON_UNESCAPED_UNICODE),
                    "«{$rastro}» se filtró al dueño en {$url}"
                );
            }
        }
    }

    /**
     * Datos sin sentido: debe salir un error de validación, nunca un 500.
     */
    public function test_garbage_input_is_rejected_and_never_returns_a_server_error(): void
    {
        $lista = Wishlist::factory()->create(['user_id' => $this->extranio->id]);
        $regalo = [
            'name' => 'X',
            'category_id' => Category::factory()->create()->id,
            'priority' => ItemPriority::MEDIUM->label(),
        ];
        $ajeno = Product::factory()->privateFor($this->duenio)->create();
        $regalos = route('api.v1.items.store', $lista);
        $listas = route('api.v1.wishlists.store');

        $basura = [
            'nombre larguísimo' => [$regalos, [...$regalo, 'name' => str_repeat('a', 5000)]],
            'precio negativo' => [$regalos, [...$regalo, 'reference_price' => -5]],
            'precio absurdo' => [$regalos, [...$regalo, 'reference_price' => '9e99']],
            'prioridad inventada' => [$regalos, [...$regalo, 'priority' => 'urgentísima']],
            'url que no es url' => [$regalos, [...$regalo, 'url' => 'javascript:alert(1)']],
            'producto ajeno privado' => [$regalos, ['product_id' => $ajeno->id, 'priority' => ItemPriority::MEDIUM->label()]],
            'categoría inexistente' => [$regalos, [...$regalo, 'category_id' => 999999]],
            'lista sin nombre' => [$listas, ['visibility' => 'publica']],
            'visibilidad inventada' => [$listas, ['name' => 'X', 'visibility' => 'secretísima']],
            'fecha imposible' => [$listas, ['name' => 'X', 'visibility' => 'publica', 'event_date' => '31/02/2026']],
        ];

        foreach ($basura as $nombre => [$url, $datos]) {
            $estado = $this->actingAs($this->extranio, 'sanctum')->postJson($url, $datos)->status();

            $this->assertContains($estado, [403, 422], "«{$nombre}» devolvió {$estado}.");
        }
    }

    /**
     * Ids que no existen y ids con forma rara. Deben dar 404, no 500.
     */
    public function test_strange_identifiers_give_a_not_found(): void
    {
        $urls = [
            route('api.v1.wishlists.show', 999999),
            route('api.v1.items.index', 999999),
            route('api.v1.wishlists.show', 'no-es-un-numero'),
            route('api.v1.users.show', 'nadie_con_este_arroba'),
            url('/api/v1/una-ruta-que-no-existe'),
            url('/'),
        ];

        foreach ($urls as $url) {
            $this->actingAs($this->extranio, 'sanctum')->getJson($url)->assertNotFound();
        }

        $this->postJson(route('api.v1.shared.open', ['token' => 'token-que-no-existe']))->assertNotFound();
        $this->patchJson(route('api.v1.notifications.update', 'no-es-un-uuid'))->assertNotFound();
        $this->patchJson(url('/api/v1/notifications/'.str_repeat('x', 300)))->assertNotFound();
    }

    /**
     * Cuántas consultas cuesta cada listado. No es una cifra sagrada: es un tope
     * que salta si alguien mete una consulta dentro de un bucle.
     */
    public function test_listings_do_not_query_once_per_row(): void
    {
        $duenio = User::factory()->create(['is_private' => false]);
        $lista = Wishlist::factory()->visibility(WishlistVisibility::PUBLIC)->create(['user_id' => $duenio->id]);

        WishlistItem::factory()->count(20)->for($lista)->create();

        $mirando = User::factory()->create();

        foreach ([
            'regalos de la lista, el dueño' => [$duenio, route('api.v1.items.index', $lista)],
            'regalos de la lista, quien regala' => [$mirando, route('api.v1.items.index', $lista)],
            'descubrir' => [$mirando, route('api.v1.discover')],
            'catálogo' => [$mirando, route('api.v1.products.index')],
        ] as $nombre => [$quien, $url]) {
            DB::enableQueryLog();
            DB::flushQueryLog();

            $this->actingAs($quien, 'sanctum')->getJson($url)->assertOk();

            $consultas = count(DB::getQueryLog());
            DB::disableQueryLog();

            $this->assertLessThan(15, $consultas, "«{$nombre}» hizo {$consultas} consultas para 20 filas.");
        }
    }

    /**
     * Formatos que la validación acepta pero que el sistema podría no saber
     * procesar. Se comprueba el camino entero: subir y achicar.
     */
    public function test_every_accepted_image_format_survives_the_whole_trip(): void
    {
        Storage::fake('public');

        $lista = Wishlist::factory()->create(['user_id' => $this->extranio->id]);

        foreach (['jpg', 'png', 'webp'] as $formato) {
            $this->actingAs($this->extranio, 'sanctum')->post(route('api.v1.items.store', $lista), [
                'name' => "Regalo {$formato}",
                'category_id' => Category::factory()->create()->id,
                'priority' => ItemPriority::MEDIUM->label(),
                'image' => $this->archivo($formato),
            ])->assertCreated();
        }
    }
}
