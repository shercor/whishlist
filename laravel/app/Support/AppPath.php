<?php

namespace App\Support;

use App\Models\SecretSanta;
use App\Models\User;
use App\Models\Wishlist;

/**
 * Las direcciones de la app Angular que guardan los avisos.
 *
 * Son rutas sueltas, sin dominio: la app las abre tal cual, y así un aviso
 * guardado sirve igual en cualquier servidor. Viven todas acá porque Laravel no
 * conoce las rutas de la app y no puede comprobarlas: si cambia una en
 * `app/src/app/app.routes.ts`, hay que cambiarla también en este archivo.
 */
class AppPath
{
    /** Una lista de otra persona, para regalarle algo. */
    public static function gifting(Wishlist $wishlist): string
    {
        return "/regalar/{$wishlist->id}";
    }

    /** Voy a regalar. */
    public static function reservations(): string
    {
        return '/reservas';
    }

    /** Notificaciones, en la pestaña Solicitudes. */
    public static function requests(): string
    {
        return '/avisos?ver=solicitudes';
    }

    /** Amigos, en la pestaña Te siguen. */
    public static function followers(): string
    {
        return '/amigos?ver=te-siguen';
    }

    /** Un amigo secreto, dentro de su grupo. */
    public static function secretSanta(SecretSanta $santa): string
    {
        return "/grupos/{$santa->group_id}/amigo-secreto/{$santa->id}";
    }

    /** El perfil de alguien. */
    public static function profile(User $user): string
    {
        return "/u/{$user->username}";
    }
}
