<?php

namespace App\Services\GoogleSignIn;

use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Entrar o crear una cuenta con Google, por el flujo de siempre de OAuth: la app
 * manda a Google, Google vuelve con un código y el servidor lo cambia por los
 * datos de la persona. Sin el script de Google en la app: Google solo se entera
 * cuando alguien toca «Continuar con Google», no de cada visita a la entrada.
 *
 * Los datos se piden directo a Google con la clave secreta, por https: no hay
 * que creerle a nada que venga del navegador.
 */
class GoogleSignIn
{
    private const AUTORIZAR = 'https://accounts.google.com/o/oauth2/v2/auth';

    private const TOKEN = 'https://oauth2.googleapis.com/token';

    private const PERFIL = 'https://openidconnect.googleapis.com/v1/userinfo';

    /** Si están la clave y la dirección de vuelta. Sin ellas, el botón avisa que no está disponible. */
    public function configured(): bool
    {
        return filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'))
            && filled(config('services.google.redirect'));
    }

    /** Adónde mandar a la persona para que elija su cuenta de Google. */
    public function authorizationUrl(string $state): string
    {
        return self::AUTORIZAR.'?'.http_build_query([
            'client_id' => config('services.google.client_id'),
            'redirect_uri' => config('services.google.redirect'),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            // Siempre deja elegir la cuenta: en un computador compartido, entrar
            // directo con la que estaba abierta sería entrar como otra persona.
            'prompt' => 'select_account',
        ]);
    }

    /**
     * Cambia el código que trajo Google por los datos de la persona.
     *
     * @return array{sub: string, email: string, email_verified: bool, name: ?string}
     */
    public function profile(string $code): array
    {
        $token = Http::asForm()->timeout(10)->post(self::TOKEN, [
            'code' => $code,
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'redirect_uri' => config('services.google.redirect'),
            'grant_type' => 'authorization_code',
        ])->throw()->json('access_token');

        $perfil = Http::withToken((string) $token)->timeout(10)->get(self::PERFIL)->throw()->json();

        return [
            'sub' => (string) ($perfil['sub'] ?? ''),
            'email' => Str::lower((string) ($perfil['email'] ?? '')),
            'email_verified' => ($perfil['email_verified'] ?? false) === true,
            'name' => filled($perfil['name'] ?? null) ? mb_substr((string) $perfil['name'], 0, 255) : null,
        ];
    }

    /**
     * La cuenta de esa persona: la que ya entró con Google; si no, la que tiene ese
     * correo (Google lo verificó, así que es suya), que queda unida a Google; y si
     * no hay ninguna, una nueva, con un usuario sacado del correo que puede cambiar
     * en Mi perfil.
     *
     * @param  array{sub: string, email: string, email_verified: bool, name: ?string}  $perfil
     */
    public function userFor(array $perfil): User
    {
        $usuario = User::where('google_id', $perfil['sub'])->first();
        if ($usuario) {
            return $usuario;
        }

        $usuario = User::where('email', $perfil['email'])->first();
        if ($usuario) {
            $usuario->forceFill([
                'google_id' => $perfil['sub'],
                'email_verified_at' => $usuario->email_verified_at ?? now(),
            ])->save();

            return $usuario;
        }

        $usuario = User::create([
            'name' => $perfil['name'] ?? Str::before($perfil['email'], '@'),
            'username' => self::usernameFrom($perfil['email']),
            'email' => $perfil['email'],
            // Nadie la conoce: entra con Google. Si un día quiere contraseña, la
            // pide con «Recuperar la contraseña».
            'password' => Str::password(40),
        ]);
        $usuario->forceFill(['google_id' => $perfil['sub'], 'email_verified_at' => now()])->save();

        event(new Registered($usuario));

        return $usuario;
    }

    /**
     * Un usuario libre y válido a partir del correo: «ana.rojas@gmail.com» da
     * «ana_rojas», y si está tomado, «ana_rojas2», «ana_rojas3»...
     */
    public static function usernameFrom(string $email): string
    {
        $base = Str::of(Str::before($email, '@'))
            ->ascii()
            ->lower()
            ->replaceMatches('/[^a-z0-9_]+/', '_')
            ->replaceMatches('/_+/', '_')
            ->trim('_')
            ->toString();
        // Tiene que empezar con una letra y tener al menos tres caracteres.
        $base = preg_replace('/^[^a-z]+/', '', $base) ?: 'amigo';
        $base = mb_substr(str_pad($base, 3, '_'), 0, 26);

        for ($n = 1; ; $n++) {
            $candidato = $n === 1 ? $base : $base.$n;
            if (! in_array($candidato, User::USERNAMES_RESERVADOS, true)
                && ! User::where('username', $candidato)->exists()) {
                return $candidato;
            }
        }
    }
}
