<?php

namespace Tests\Feature\Api;

use App\Enums\ItemPriority;
use App\Models\Category;
use App\Models\Group;
use App\Models\User;
use App\Models\Wishlist;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Todo texto que escribe una persona tiene un máximo, también el que no se guarda
 * (lo que se busca, el usuario que se nombra, la contraseña al entrar): igual llega
 * a la base.
 *
 * Lo que se guarda ya lo cubren las pruebas de cada recurso; aquí va lo que antes no
 * tenía límite.
 */
class ApiInputLimitsTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_search_cannot_be_longer_than_one_hundred_characters(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $largo = str_repeat('a', 101);

        foreach (['api.v1.products.index', 'api.v1.users.index', 'api.v1.discover'] as $ruta) {
            $this->getJson(route($ruta, ['q' => $largo]))
                ->assertUnprocessable()
                ->assertJsonValidationErrors('q');
            $this->getJson(route($ruta, ['q' => str_repeat('a', 100)]))->assertOk();
        }
    }

    public function test_a_named_person_cannot_be_longer_than_a_username(): void
    {
        $yo = User::factory()->create();
        $lista = Wishlist::factory()->create(['user_id' => $yo->id]);
        $grupo = Group::factory()->withAdmin($yo)->create();
        Sanctum::actingAs($yo);
        $largo = ['username' => str_repeat('a', 31)];

        $this->postJson(route('api.v1.access.invite', $lista), $largo)
            ->assertJsonValidationErrors('username');
        $this->postJson(route('api.v1.groups.members.store', $grupo), $largo)
            ->assertJsonValidationErrors('username');
    }

    public function test_signing_in_with_a_huge_email_or_password_is_rejected(): void
    {
        $this->postJson(route('api.v1.tokens.store'), [
            'email' => str_repeat('a', 251).'@x.cl',
            'password' => str_repeat('a', 256),
            'device_name' => 'Prueba',
        ])->assertJsonValidationErrors(['email', 'password']);
    }

    /**
     * Es un link que otros van a tocar: nada de `javascript:`, `data:` ni `ftp:`.
     */
    public function test_a_product_link_only_accepts_http_and_https(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $categoria = Category::factory()->create();
        $regalo = fn (string $url) => [
            'name' => 'Taza',
            'category_id' => $categoria->id,
            'priority' => ItemPriority::MEDIUM->label(),
            'url' => $url,
        ];

        foreach (['javascript:alert(1)', 'data:text/html,hola', 'ftp://tienda.cl/taza'] as $url) {
            $this->postJson(route('api.v1.gifts.store'), $regalo($url))
                ->assertJsonValidationErrors('url');
        }

        $this->postJson(route('api.v1.gifts.store'), $regalo('https://tienda.cl/taza'))->assertCreated();
    }
}
