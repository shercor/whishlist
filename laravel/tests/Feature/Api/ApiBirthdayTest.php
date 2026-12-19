<?php

namespace Tests\Feature\Api;

use App\Models\Follow;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * El cumpleaños en el perfil: lo da quien quiere, sin año, y lo ve quien ve su
 * perfil entero.
 */
class ApiBirthdayTest extends TestCase
{
    use RefreshDatabase;

    public function test_one_gives_their_birthday_without_the_year_and_can_take_it_back(): void
    {
        $ana = User::factory()->create();
        Sanctum::actingAs($ana);

        $this->patchJson(route('api.v1.me.update'), ['birthday' => '03-14'])
            ->assertOk()
            ->assertJsonPath('data.birthday', '03-14');
        $this->assertSame([3, 14], [$ana->fresh()->birthday_month, $ana->fresh()->birthday_day]);

        // Cambiar otra cosa no lo toca.
        $this->patchJson(route('api.v1.me.update'), ['name' => 'Ana Rojas'])
            ->assertJsonPath('data.birthday', '03-14');

        $this->patchJson(route('api.v1.me.update'), ['birthday' => null])
            ->assertOk()
            ->assertJsonPath('data.birthday', null);
        $this->assertNull($ana->fresh()->birthday_month);
    }

    public function test_the_29th_of_february_is_a_birthday_but_the_30th_is_not(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->patchJson(route('api.v1.me.update'), ['birthday' => '02-29'])->assertOk();
        $this->patchJson(route('api.v1.me.update'), ['birthday' => '02-30'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['birthday' => 'Ese día no existe en ese mes.']);
        $this->patchJson(route('api.v1.me.update'), ['birthday' => '1990-03-14'])
            ->assertJsonValidationErrors('birthday');
        $this->patchJson(route('api.v1.me.update'), ['birthday' => 'marzo'])
            ->assertJsonValidationErrors('birthday');
    }

    public function test_whoever_sees_the_whole_profile_sees_the_birthday(): void
    {
        $bruno = User::factory()->create(['is_private' => true, 'birthday_month' => 7, 'birthday_day' => 2]);
        $amiga = User::factory()->create();
        $extrania = User::factory()->create();
        Follow::factory()->between($amiga, $bruno)->accepted()->create();

        Sanctum::actingAs($amiga);
        $this->getJson(route('api.v1.users.show', $bruno))->assertJsonPath('data.birthday', '07-02');

        // Un perfil cerrado no muestra ni eso.
        Sanctum::actingAs($extrania);
        $this->getJson(route('api.v1.users.show', $bruno))
            ->assertJsonPath('data.profile_open', false)
            ->assertJsonPath('data.birthday', null);
    }

    public function test_a_list_of_people_does_not_carry_anyone_elses_birthday(): void
    {
        $bruno = User::factory()->create(['is_private' => false, 'birthday_month' => 7, 'birthday_day' => 2]);
        Sanctum::actingAs(User::factory()->create());

        $this->getJson(route('api.v1.users.index', ['q' => $bruno->username]))
            ->assertOk()
            ->assertJsonMissingPath('data.0.birthday');
    }
}
