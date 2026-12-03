<?php

namespace App\Policies;

use App\Models\Gift;
use App\Models\User;

/**
 * El regalo lo maneja su dueño. Los demás lo ven, y lo reservan, a través de las
 * listas donde está (ver `WishlistPolicy` y `ReservationPolicy`).
 */
class GiftPolicy
{
    public function update(User $user, Gift $gift): bool
    {
        return $gift->user_id === $user->id;
    }

    public function delete(User $user, Gift $gift): bool
    {
        return $gift->user_id === $user->id;
    }

    /**
     * Marcar «Ya me llegó». Solo el dueño sabe eso.
     */
    public function markReceived(User $user, Gift $gift): bool
    {
        return $gift->user_id === $user->id;
    }
}
