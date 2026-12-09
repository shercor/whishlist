<?php

namespace App\Policies;

use App\Models\SecretSanta;
use App\Models\User;

/**
 * Lo ven los integrantes de su grupo, y lo manejan sus administradores. A quién le
 * toca a quién no se decide acá: la API se lo dice solo a quien regala.
 */
class SecretSantaPolicy
{
    public function view(User $user, SecretSanta $santa): bool
    {
        return $santa->group->hasMember($user);
    }

    /**
     * Cambiar el nombre, el presupuesto y la fecha, sortearlo y eliminarlo.
     */
    public function administer(User $user, SecretSanta $santa): bool
    {
        return $santa->group->isAdministeredBy($user);
    }

    /**
     * Sumarse: hasta el sorteo, cualquiera del grupo.
     */
    public function participate(User $user, SecretSanta $santa): bool
    {
        return ! $santa->isDrawn() && $santa->group->hasMember($user);
    }
}
