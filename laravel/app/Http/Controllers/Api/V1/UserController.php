<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SearchTerm;
use App\Http\Resources\UserResource;
use App\Http\Resources\WishlistResource;
use App\Models\User;
use App\Models\Wishlist;
use App\Support\Tastes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Encontrar gente y ver su perfil.
 *
 * La búsqueda mira solo el `username`, nunca el nombre real ni el correo: si
 * buscara por nombre, la opción de ocultarlo no serviría de nada, y por correo bastaría con probar
 * direcciones para saber quién está registrado.
 */
class UserController extends Controller
{
    private const MINIMO_PARA_BUSCAR = 3;

    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(SearchTerm::rules(), [], SearchTerm::attributes());
        $termino = trim($request->string('q')->toString());

        // Sin término no se lista a nadie: el directorio completo de la
        // plataforma no debe poder recorrerse de corrido.
        if (mb_strlen(ltrim($termino, '@')) < self::MINIMO_PARA_BUSCAR) {
            return UserResource::collection(collect());
        }

        return UserResource::collection(
            User::searchByUsername($termino)
                ->whereKeyNot($request->user()->id)
                ->orderBy('username')
                ->paginate(20)
                ->withQueryString()
        );
    }

    /**
     * El perfil público de alguien, con las listas que quien pregunta puede
     * abrir de verdad. Las que no, no se cuentan ni se insinúan: decir «tiene
     * 2 listas más que no puedes ver» ya es contar algo sobre alguien que
     * eligió no contarlo.
     */
    public function show(Request $request, User $user): JsonResponse
    {
        $yo = $request->user();
        $abierto = $user->profileIsVisibleTo($yo);

        return response()->json([
            'data' => [
                ...UserResource::make($user)->resolve($request),
                // Decide si el botón es «Seguir» o «Pedir seguirlo».
                'is_private' => (bool) $user->is_private,
                // null si no lo sigo ni se lo pedí; si no, `pendiente` o `aceptado`.
                'follow_status' => $user->id === $yo->id ? null : $yo->followTo($user)?->status,
                'profile_open' => $abierto,
                // «mm-dd», sin año. Lo ve quien ve su perfil entero, igual que sus
                // listas: a un perfil cerrado no se le ve ni eso.
                'birthday' => $abierto ? $user->birthday() : null,
                // Sus gustos, con la misma regla; null también si no llenó nada.
                'tastes' => $abierto ? Tastes::forProfile($user) : null,
                'wishlists' => WishlistResource::collection(
                    tap($user->visibleWishlistsFor($yo), Wishlist::loadCovers(...))
                )->resolve($request),
            ],
        ]);
    }
}
