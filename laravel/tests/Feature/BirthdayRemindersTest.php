<?php

namespace Tests\Feature;

use App\Models\Follow;
use App\Models\Group;
use App\Models\User;
use App\Notifications\BirthdayComing;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Los cumpleaños de tu gente: los próximos, en Regalar, y un aviso una semana
 * antes y otro el mismo día a quienes siguen a esa persona y a sus grupos.
 */
class BirthdayRemindersTest extends TestCase
{
    use RefreshDatabase;

    private function cumpleanero(string $cumple, array $extra = []): User
    {
        [$mes, $dia] = array_map('intval', explode('-', $cumple));

        return User::factory()->create(['birthday_month' => $mes, 'birthday_day' => $dia, ...$extra]);
    }

    private function sigue(User $quien, User $a): void
    {
        Follow::factory()->between($quien, $a)->accepted()->create();
    }

    public function test_upcoming_birthdays_are_those_of_whom_you_follow_and_your_groups_soonest_first(): void
    {
        $this->travelTo('2026-12-19 12:00');
        $yo = User::factory()->create();
        $navidad = $this->cumpleanero('12-25');
        $hoy = $this->cumpleanero('12-19');
        $enero = $this->cumpleanero('01-10');
        $delGrupo = $this->cumpleanero('12-30');
        $lejos = $this->cumpleanero('06-01');
        $desconocida = $this->cumpleanero('12-20', ['is_private' => false]);
        $pendiente = $this->cumpleanero('12-21');
        $sinCumple = User::factory()->create();

        foreach ([$navidad, $hoy, $enero, $lejos, $sinCumple] as $persona) {
            $this->sigue($yo, $persona);
        }
        Follow::factory()->between($yo, $pendiente)->create();
        Group::factory()->withMembers($yo, $delGrupo)->create();
        Sanctum::actingAs($yo);

        $this->getJson(route('api.v1.birthdays.index'))
            ->assertOk()
            ->assertJsonPath('data.*.user.username', [$hoy->username, $navidad->username, $delGrupo->username, $enero->username])
            ->assertJsonPath('data.0.birthday', '12-19')
            ->assertJsonPath('data.0.date', '2026-12-19')
            ->assertJsonPath('data.3.date', '2027-01-10');
    }

    public function test_a_29th_of_february_is_celebrated_on_the_28th_in_a_common_year(): void
    {
        $this->travelTo('2027-02-20 12:00');
        $yo = User::factory()->create();
        $bisiesta = $this->cumpleanero('02-29');
        $this->sigue($yo, $bisiesta);
        Sanctum::actingAs($yo);

        $this->getJson(route('api.v1.birthdays.index'))->assertJsonPath('data.0.date', '2027-02-28');
    }

    public function test_their_people_hear_about_it_a_week_before_and_on_the_day_once_each(): void
    {
        Notification::fake();
        $bruno = $this->cumpleanero('12-26');
        $seguidora = User::factory()->create();
        $delGrupo = User::factory()->create();
        $aQuienSigueEl = User::factory()->create();
        $this->sigue($seguidora, $bruno);
        $this->sigue($bruno, $aQuienSigueEl);
        Group::factory()->withMembers($bruno, $delGrupo)->create();

        $this->travelTo('2026-12-18 10:00');
        $this->artisan('birthdays:remind')->assertSuccessful();
        Notification::assertNothingSent();

        $this->travelTo('2026-12-19 10:00');
        $this->artisan('birthdays:remind')->assertSuccessful();
        $this->artisan('birthdays:remind')->assertSuccessful();
        Notification::assertSentToTimes($seguidora, BirthdayComing::class, 1);
        Notification::assertSentToTimes($delGrupo, BirthdayComing::class, 1);
        Notification::assertNotSentTo([$aQuienSigueEl, $bruno], BirthdayComing::class);
        Notification::assertSentTo(
            $seguidora,
            BirthdayComing::class,
            fn (BirthdayComing $aviso) => $aviso->toArray($seguidora)['titulo'] === "{$bruno->publicName()} está de cumpleaños en 7 días"
                && $aviso->toArray($seguidora)['url'] === "/u/{$bruno->username}",
        );

        $this->travelTo('2026-12-22 10:00');
        $this->artisan('birthdays:remind')->assertSuccessful();
        Notification::assertSentToTimes($seguidora, BirthdayComing::class, 1);

        $this->travelTo('2026-12-26 10:00');
        $this->artisan('birthdays:remind')->assertSuccessful();
        $this->artisan('birthdays:remind')->assertSuccessful();
        Notification::assertSentToTimes($seguidora, BirthdayComing::class, 2);
        Notification::assertSentTo(
            $seguidora,
            BirthdayComing::class,
            fn (BirthdayComing $aviso) => $aviso->toArray($seguidora)['titulo'] === "Hoy está de cumpleaños {$bruno->publicName()}",
        );

        // Al año siguiente vuelve a avisar.
        $this->travelTo('2027-12-19 10:00');
        $this->artisan('birthdays:remind')->assertSuccessful();
        Notification::assertSentToTimes($seguidora, BirthdayComing::class, 3);
    }

    public function test_a_birthday_given_late_gets_only_the_notice_of_the_day(): void
    {
        Notification::fake();
        $this->travelTo('2026-12-19 10:00');
        $bruno = $this->cumpleanero('12-19');
        $seguidora = User::factory()->create();
        $this->sigue($seguidora, $bruno);

        $this->artisan('birthdays:remind')->assertSuccessful();
        $this->artisan('birthdays:remind')->assertSuccessful();

        Notification::assertSentToTimes($seguidora, BirthdayComing::class, 1);
    }

    public function test_the_notice_says_what_it_is_about_so_the_app_can_pick_its_icon(): void
    {
        $bruno = $this->cumpleanero('12-26');
        $seguidora = User::factory()->create();
        $this->sigue($seguidora, $bruno);
        $this->travelTo('2026-12-19 10:00');
        $this->artisan('birthdays:remind');

        Sanctum::actingAs($seguidora);
        $this->getJson(route('api.v1.notifications.index'))
            ->assertJsonPath('data.0.kind', 'birthday-coming')
            ->assertJsonPath('data.0.url', "/u/{$bruno->username}");
    }
}
