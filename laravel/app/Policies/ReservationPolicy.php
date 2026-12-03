<?php

namespace App\Policies;

use App\Models\Gift;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;

/**
 * La regla que la base no puede hacer cumplir: nadie reserva un regalo suyo. La
 * base no conoce esa relación (reservations no sabe de quién es el regalo), así
 * que este es el único lugar donde se sostiene.
 */
class ReservationPolicy
{
    /**
     * Se reserva desde una lista: es lo que da el permiso, porque un regalo se ve
     * solo a través de las listas donde está.
     */
    public function create(User $user, Gift $gift, Wishlist $wishlist): bool
    {
        // Reservarse un regalo a sí mismo no tiene sentido y además le
        // revelaría al dueño que la reserva existe.
        if ($gift->user_id === $user->id) {
            return false;
        }

        // Hay que poder ver la lista, y el regalo tiene que estar en ella: si no,
        // cualquier lista abierta serviría para reservar lo que está en una
        // privada.
        if ($user->cannot('view', $wishlist) || ! $wishlist->gifts()->whereKey($gift->id)->exists()) {
            return false;
        }

        // Lo que el dueño ya recibió deja de ofrecerse.
        if ($gift->isReceived()) {
            return false;
        }

        // El chequeo final lo hace la base con el índice único; este solo
        // evita mostrar un botón que iba a fallar.
        return ! $gift->reservations()->whereNotNull('active_flag')->exists();
    }

    /**
     * Soltar la reserva la puede solo quien reservó. Ni el dueño del regalo
     * —que no debería ni saber que existe— ni nadie más.
     */
    public function release(User $user, Reservation $reservation): bool
    {
        return $reservation->user_id === $user->id && $reservation->isActive();
    }

    public function view(User $user, Reservation $reservation): bool
    {
        return $reservation->user_id === $user->id;
    }
}
