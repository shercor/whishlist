<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\GoogleSignIn\GoogleSignIn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Cookie;
use Throwable;

/**
 * Entrar o crear una cuenta con Google, en tres pasos:
 *
 * 1. `GET auth/google`: el navegador llega aquí desde «Continuar con Google» y se
 *    va a Google, con un `state` al azar que también queda en una cookie.
 * 2. `GET auth/google/callback`: Google lo devuelve aquí. Si el `state` coincide
 *    con la cookie (que fue este navegador el que empezó, y no alguien que le
 *    pasó un link), se buscan o crean la cuenta y se vuelve a la app con un
 *    código de un solo uso, en el `#` de la dirección: lo que va después del `#`
 *    no viaja al servidor ni queda en sus registros.
 * 3. `POST auth/google/token`: la app cambia ese código por su token, como al
 *    entrar con contraseña.
 *
 * El token nunca va en una dirección. Las vueltas a la app son direcciones
 * relativas: el navegador las completa con el dominio desde donde llegó, que es
 * el de la app (la API está detrás del mismo dominio).
 */
class GoogleSignInController extends Controller
{
    private const COOKIE = 'google_sign_in';

    private const COOKIE_PATH = '/api/v1/auth/google';

    /** Cuánto dura el código que la app cambia por su token. */
    private const CODIGO_MINUTOS = 2;

    public function redirect(Request $request, GoogleSignIn $google): RedirectResponse
    {
        $volver = $this->volver($request->query('volver'));
        if (! $google->configured()) {
            return $this->toLogin('no-disponible', $volver);
        }

        $state = Str::random(40);

        return redirect()->away($google->authorizationUrl($state))->withCookie(new Cookie(
            self::COOKIE,
            (string) json_encode(['state' => $state, 'volver' => $volver]),
            now()->addMinutes(10),
            self::COOKIE_PATH,
            null,
            $request->isSecure(),
            true,
            false,
            // Lax: la vuelta desde Google es una navegación normal y la trae.
            Cookie::SAMESITE_LAX,
        ));
    }

    public function callback(Request $request, GoogleSignIn $google): RedirectResponse
    {
        $guardado = json_decode((string) $request->cookie(self::COOKIE), true);
        $guardado = is_array($guardado) ? $guardado : [];
        $volver = $this->volver($guardado['volver'] ?? null);

        if ($request->filled('error')) {
            return $this->toLogin('cancelado', $volver);
        }
        if (! is_string($guardado['state'] ?? null) || ! hash_equals($guardado['state'], (string) $request->query('state'))) {
            return $this->toLogin('error', $volver);
        }

        try {
            $perfil = $google->profile((string) $request->query('code'));
        } catch (Throwable $error) {
            report($error);

            return $this->toLogin('error', $volver);
        }

        if ($perfil['sub'] === '' || $perfil['email'] === '' || ! $perfil['email_verified']) {
            return $this->toLogin('sin-correo', $volver);
        }

        $usuario = $google->userFor($perfil);
        $codigo = Str::random(64);
        Cache::put($this->claveCodigo($codigo), $usuario->id, now()->addMinutes(self::CODIGO_MINUTOS));

        return $this->forget(new RedirectResponse($this->loginPath($volver).'#google='.$codigo));
    }

    public function token(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'code' => ['required', 'string', 'max:100'],
            'device_name' => ['required', 'string', 'max:100'],
        ], [], ['code' => 'código', 'device_name' => 'nombre del dispositivo']);

        // De un solo uso: se saca de la caché al leerlo.
        $usuario = User::find(Cache::pull($this->claveCodigo($datos['code'])));
        if (! $usuario) {
            throw ValidationException::withMessages([
                'code' => 'El ingreso con Google venció. Prueba de nuevo.',
            ]);
        }

        // Para que UserResource lo reconozca como el perfil propio y traiga el correo.
        Auth::setUser($usuario);

        return response()->json([
            'token' => $usuario->createToken($datos['device_name'])->plainTextToken,
            'user' => UserResource::make($usuario),
        ], 201);
    }

    /** De vuelta a la entrada con lo que pasó (?google=cancelado...), y sin la cookie. */
    private function toLogin(string $motivo, ?string $volver): RedirectResponse
    {
        $consulta = http_build_query(array_filter(['google' => $motivo, 'volver' => $volver]));

        return $this->forget(new RedirectResponse('/login?'.$consulta));
    }

    private function loginPath(?string $volver): string
    {
        return '/login'.($volver ? '?'.http_build_query(['volver' => $volver]) : '');
    }

    private function forget(RedirectResponse $respuesta): RedirectResponse
    {
        return $respuesta->withCookie(new Cookie(self::COOKIE, '', 1, self::COOKIE_PATH));
    }

    /** Adónde volver después de entrar: solo una ruta de la app, nunca otro sitio. */
    private function volver(mixed $volver): ?string
    {
        return is_string($volver) && preg_match('~^/(?![/\\\\])[^\s]{0,500}$~', $volver) ? $volver : null;
    }

    private function claveCodigo(string $codigo): string
    {
        return 'google-sign-in:'.hash('sha256', $codigo);
    }
}
