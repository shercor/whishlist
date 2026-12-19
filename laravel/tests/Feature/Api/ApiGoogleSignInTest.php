<?php

namespace Tests\Feature\Api;

use App\Models\User;
use App\Services\GoogleSignIn\GoogleSignIn;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Entrar o crear una cuenta con Google. Google se reemplaza con Http::fake: se
 * prueba el flujo completo, desde «Continuar con Google» hasta el token.
 */
class ApiGoogleSignInTest extends TestCase
{
    use RefreshDatabase;

    private const VUELTA = 'http://localhost:4202/api/v1/auth/google/callback';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.google.client_id' => 'cliente.apps.googleusercontent.com',
            'services.google.client_secret' => 'secreto',
            'services.google.redirect' => self::VUELTA,
        ]);
    }

    /** Lo que Google responde por esa persona. */
    private function google(array $perfil = []): void
    {
        Http::fake([
            'oauth2.googleapis.com/token' => Http::response(['access_token' => 'acceso', 'id_token' => 'x']),
            'openidconnect.googleapis.com/v1/userinfo' => Http::response([
                'sub' => '1098765',
                'email' => 'Ana.Rojas@gmail.com',
                'email_verified' => true,
                'name' => 'Ana Rojas',
                ...$perfil,
            ]),
        ]);
    }

    /** Ir a Google y volver: devuelve la respuesta de la vuelta. */
    private function irYVolver(string $volver = '', array $vuelta = [])
    {
        $ida = $this->get(route('api.v1.auth.google.redirect', array_filter(['volver' => $volver])));
        $cookie = collect($ida->headers->getCookies())->firstWhere(fn ($c) => $c->getName() === 'google_sign_in');
        parse_str((string) parse_url($ida->headers->get('Location'), PHP_URL_QUERY), $consulta);

        return $this->withUnencryptedCookie('google_sign_in', $cookie->getValue())
            ->get(route('api.v1.auth.google.callback', $vuelta + ['state' => $consulta['state'], 'code' => 'codigo-de-google']));
    }

    private function codigoDe($vuelta): string
    {
        $this->assertMatchesRegularExpression('~^/login(\?[^#]*)?#google=\w{64}$~', $vuelta->headers->get('Location'));

        return explode('#google=', $vuelta->headers->get('Location'))[1];
    }

    public function test_it_sends_the_browser_to_google_asking_for_the_account(): void
    {
        $ida = $this->get(route('api.v1.auth.google.redirect'))->assertRedirect();

        $url = $ida->headers->get('Location');
        $this->assertStringStartsWith('https://accounts.google.com/o/oauth2/v2/auth?', $url);
        parse_str((string) parse_url($url, PHP_URL_QUERY), $consulta);
        $this->assertSame('cliente.apps.googleusercontent.com', $consulta['client_id']);
        $this->assertSame(self::VUELTA, $consulta['redirect_uri']);
        $this->assertSame('openid email profile', $consulta['scope']);
        $this->assertSame('select_account', $consulta['prompt']);
        $this->assertSame(40, strlen($consulta['state']));
    }

    public function test_a_new_person_gets_an_account_and_a_token(): void
    {
        $this->google();

        $codigo = $this->codigoDe($this->irYVolver());
        $respuesta = $this->postJson(route('api.v1.auth.google.token'), [
            'code' => $codigo,
            'device_name' => 'Navegador web',
        ])->assertCreated();

        $this->assertNotEmpty($respuesta->json('token'));
        $this->assertSame('ana.rojas@gmail.com', $respuesta->json('user.email'));
        $usuario = User::where('email', 'ana.rojas@gmail.com')->sole();
        $this->assertSame('1098765', $usuario->google_id);
        $this->assertSame('Ana Rojas', $usuario->name);
        $this->assertSame('ana_rojas', $usuario->username);
        $this->assertNotNull($usuario->email_verified_at);

        // El código sirve una sola vez.
        $this->postJson(route('api.v1.auth.google.token'), [
            'code' => $codigo,
            'device_name' => 'Navegador web',
        ])->assertStatus(422)->assertJsonValidationErrors('code');
    }

    public function test_an_account_with_that_email_is_joined_to_google_and_reused(): void
    {
        $ana = User::factory()->create(['email' => 'ana.rojas@gmail.com', 'username' => 'ana']);
        $this->google();

        $codigo = $this->codigoDe($this->irYVolver());
        $this->postJson(route('api.v1.auth.google.token'), ['code' => $codigo, 'device_name' => 'web'])
            ->assertCreated()
            ->assertJsonPath('user.username', 'ana');

        $this->assertSame(1, User::count());
        $this->assertSame('1098765', $ana->fresh()->google_id);
    }

    public function test_the_second_time_it_enters_by_the_google_account_even_if_the_email_changed(): void
    {
        $ana = User::factory()->create(['email' => 'vieja@gmail.com', 'username' => 'ana']);
        $ana->forceFill(['google_id' => '1098765'])->save();
        $this->google(['email' => 'nueva@gmail.com']);

        $codigo = $this->codigoDe($this->irYVolver());
        $this->postJson(route('api.v1.auth.google.token'), ['code' => $codigo, 'device_name' => 'web'])
            ->assertJsonPath('user.username', 'ana');
        $this->assertSame(1, User::count());
    }

    public function test_it_goes_back_where_the_person_was_going(): void
    {
        $this->google();

        $vuelta = $this->irYVolver('/s/abc123');

        $this->assertStringStartsWith('/login?volver=%2Fs%2Fabc123#google=', $vuelta->headers->get('Location'));
    }

    public function test_another_site_is_never_a_place_to_go_back_to(): void
    {
        $this->google();

        $vuelta = $this->irYVolver('//sitio-malo.com');

        $this->assertStringStartsWith('/login#google=', $vuelta->headers->get('Location'));
    }

    /** Sin la cookie de este navegador no entra nadie: es un link que alguien le pasó. */
    public function test_a_state_that_this_browser_did_not_start_is_rejected(): void
    {
        $this->google();

        $this->get(route('api.v1.auth.google.callback', ['state' => 'inventado', 'code' => 'x']))
            ->assertRedirect('/login?google=error');
        $this->assertSame(0, User::count());
        Http::assertNothingSent();
    }

    public function test_cancelling_at_google_goes_back_to_the_login(): void
    {
        $this->google();

        $vuelta = $this->irYVolver(vuelta: ['error' => 'access_denied']);

        $this->assertSame('/login?google=cancelado', $vuelta->headers->get('Location'));
        Http::assertNothingSent();
    }

    public function test_an_email_google_did_not_verify_is_not_accepted(): void
    {
        User::factory()->create(['email' => 'ana.rojas@gmail.com']);
        $this->google(['email_verified' => false]);

        $vuelta = $this->irYVolver();

        $this->assertSame('/login?google=sin-correo', $vuelta->headers->get('Location'));
        $this->assertNull(User::sole()->google_id);
    }

    public function test_if_google_fails_it_says_so(): void
    {
        Http::fake(['oauth2.googleapis.com/token' => Http::response(['error' => 'invalid_grant'], 400)]);

        $this->assertSame('/login?google=error', $this->irYVolver()->headers->get('Location'));
    }

    public function test_without_the_keys_it_is_not_available(): void
    {
        config(['services.google.client_secret' => null]);

        $this->get(route('api.v1.auth.google.redirect', ['volver' => '/amigos']))
            ->assertRedirect('/login?google=no-disponible&volver=%2Famigos');
    }

    public function test_the_code_is_exchanged_with_the_secret_and_the_same_return_address(): void
    {
        $this->google();

        $this->irYVolver();

        Http::assertSent(fn (Request $pedido) => $pedido->url() === 'https://oauth2.googleapis.com/token'
            && $pedido['code'] === 'codigo-de-google'
            && $pedido['client_secret'] === 'secreto'
            && $pedido['redirect_uri'] === self::VUELTA);
    }

    public function test_usernames_from_the_email_are_valid_and_free(): void
    {
        User::factory()->create(['username' => 'ana_rojas']);

        $this->assertSame('ana_rojas2', GoogleSignIn::usernameFrom('ana.rojas@gmail.com'));
        $this->assertSame('jose_nunez', GoogleSignIn::usernameFrom('José.Núñez@gmail.com'));
        $this->assertSame('maria', GoogleSignIn::usernameFrom('2024maria@gmail.com'));
        $this->assertSame('al_', GoogleSignIn::usernameFrom('al@gmail.com'));
        $this->assertSame('admin2', GoogleSignIn::usernameFrom('admin@empresa.cl'));
    }
}
