<?php

namespace App\Policies;

use App\Models\Group;
use App\Models\User;

/**
 * Un grupo lo ve quien está adentro y lo manejan sus administradores, que son
 * todos iguales: quien lo creó no tiene más permisos que los que nombró.
 */
class GroupPolicy
{
    public function view(User $user, Group $group): bool
    {
        return $group->hasMember($user);
    }

    /**
     * Cambiar el nombre y el enlace, invitar, sacar gente, nombrar
     * administradores y eliminar el grupo.
     */
    public function administer(User $user, Group $group): bool
    {
        return $group->isAdministeredBy($user);
    }
}
