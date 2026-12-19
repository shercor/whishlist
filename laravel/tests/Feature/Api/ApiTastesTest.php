<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Follow;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Los gustos del perfil: los llena quien quiere, se guardan enteros y los ve
 * quien ve su perfil entero.
 */
class ApiTastesTest extends TestCase
{
    use RefreshDatabase;

    public function test_one_fills_in_their_tastes_and_reads_them_back_whole(): void
    {
        $ana = User::factory()->create();
        [$libros, $musica] = Category::factory()->count(2)->create();
        Sanctum::actingAs($ana);

        $this->getJson(route('api.v1.me.tastes.show'))
            ->assertOk()
            ->assertJsonPath('data.sizes.top', null)
            ->assertJsonPath('data.colors', [])
            ->assertJsonPath('data.categories', []);

        $this->putJson(route('api.v1.me.tastes.update'), [
            'sizes' => ['top' => 'M', 'shoes' => ' 38,5 ', 'ring' => ''],
            'colors' => ['verde', 'negro'],
            'prefers' => 'experiencias',
            'loves' => 'El café de especialidad y las plantas',
            'avoid' => 'Perfumes',
            'category_ids' => [$libros->id, $musica->id],
        ])
            ->assertOk()
            ->assertJsonPath('data.sizes', ['top' => 'M', 'bottom' => null, 'shoes' => '38,5', 'ring' => null])
            ->assertJsonPath('data.colors', ['verde', 'negro'])
            ->assertJsonPath('data.prefers', 'experiencias')
            ->assertJsonPath('data.avoid', 'Perfumes')
            ->assertJsonPath('data.diet', null)
            ->assertJsonCount(2, 'data.categories');

        // Se guardan enteros: lo que no viene queda vacío.
        $this->putJson(route('api.v1.me.tastes.update'), ['colors' => ['azul']])
            ->assertJsonPath('data.colors', ['azul'])
            ->assertJsonPath('data.sizes.top', null)
            ->assertJsonPath('data.loves', null)
            ->assertJsonPath('data.categories', []);
    }

    public function test_only_known_sizes_colors_and_active_categories_are_kept(): void
    {
        $apagada = Category::factory()->inactive()->create();
        Sanctum::actingAs(User::factory()->create());

        $this->putJson(route('api.v1.me.tastes.update'), [
            'sizes' => ['top' => 'XXXL', 'shoes' => str_repeat('4', 11), 'otra' => 'x'],
            'colors' => ['turquesa'],
            'prefers' => 'plata',
            'category_ids' => [$apagada->id],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sizes', 'sizes.top', 'sizes.shoes', 'colors.0', 'prefers', 'category_ids.0']);

        $this->putJson(route('api.v1.me.tastes.update'), [
            'colors' => ['negro', 'blanco', 'gris', 'rojo', 'azul', 'verde'],
        ])->assertJsonValidationErrors(['colors' => 'Elige hasta 5 colores.']);
    }

    public function test_whoever_sees_the_whole_profile_sees_the_tastes_and_an_empty_one_is_null(): void
    {
        $bruno = User::factory()->create(['is_private' => true]);
        $amiga = User::factory()->create();
        Follow::factory()->between($amiga, $bruno)->accepted()->create();

        Sanctum::actingAs($amiga);
        $this->getJson(route('api.v1.users.show', $bruno))->assertJsonPath('data.tastes', null);

        Sanctum::actingAs($bruno);
        $this->putJson(route('api.v1.me.tastes.update'), ['avoid' => 'Tazas'])->assertOk();

        Sanctum::actingAs($amiga);
        $this->getJson(route('api.v1.users.show', $bruno))->assertJsonPath('data.tastes.avoid', 'Tazas');

        Sanctum::actingAs(User::factory()->create());
        $this->getJson(route('api.v1.users.show', $bruno))->assertJsonPath('data.tastes', null);
    }
}
