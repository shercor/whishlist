<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * El perfil propio.
 *
 * La foto de perfil no se cambia por acá, sino en `PUT me/avatar`: es lo único
 * que viaja como multipart, y quitarla necesita un verbo propio porque en un
 * PATCH «no mando el campo» y «bórralo» se confunden. El porqué completo está
 * en AvatarController.
 */
class ProfileController extends Controller
{
    /**
     * El perfil propio, con lo que el menú cuenta en cada pantalla: avisos sin
     * leer y solicitudes que esperan respuesta.
     */
    public function show(Request $request): JsonResponse
    {
        $usuario = $request->user();

        return response()->json([
            'data' => UserResource::make($usuario)->resolve($request),
            'meta' => [
                'unread_notifications' => $usuario->unreadNotifications()->count(),
                'pending_requests' => $usuario->pendingRequestsCount(),
            ],
        ]);
    }

    /**
     * `sometimes` en todos los campos: un PATCH cambia lo que trae y deja el
     * resto en paz, que es la diferencia con un PUT.
     */
    public function update(Request $request): JsonResponse
    {
        $usuario = $request->user();

        // El arroba y las mayúsculas se perdonan, como al registrarse: un
        // cliente que manda «@Ana» quiere decir «ana», y rechazarlo sería
        // pedante sin ganar nada.
        if ($request->has('username')) {
            $request->merge([
                'username' => Str::of($request->input('username'))
                    ->trim()->ltrim('@')->lower()->toString(),
            ]);
        }

        $datos = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'username' => ['sometimes', ...User::usernameRules($usuario)],
            'show_name' => ['sometimes', 'boolean'],
            'is_private' => ['sometimes', 'boolean'],
            // «mm-dd», sin año; null lo borra. El año 2000 es bisiesto: así el 29
            // de febrero es una fecha válida.
            'birthday' => [
                'bail', 'sometimes', 'nullable', 'string', 'regex:/^\d{2}-\d{2}$/',
                function (string $campo, mixed $valor, Closure $falla) {
                    [$mes, $dia] = array_map('intval', explode('-', (string) $valor));
                    if (! checkdate($mes, $dia, 2000)) {
                        $falla('Ese día no existe en ese mes.');
                    }
                },
            ],
        ], [
            'birthday.regex' => 'El cumpleaños va como mes y día: 03-14.',
            'username.regex' => 'El usuario empieza con una letra y sigue con letras, números o guion bajo. Sin espacios ni tildes.',
            'username.unique' => 'Ese usuario ya está tomado. Prueba con otro.',
            'username.not_in' => 'Ese usuario está reservado por el sistema. Prueba con otro.',
        ], [
            'name' => 'nombre',
            'username' => 'usuario',
            'birthday' => 'cumpleaños',
        ]);

        if (array_key_exists('birthday', $datos)) {
            $usuario->setBirthday($datos['birthday']);
            unset($datos['birthday']);
        }
        $usuario->fill($datos)->save();

        return response()->json([
            'data' => UserResource::make($usuario->fresh())->resolve($request),
        ]);
    }
}
