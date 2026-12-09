<?php

namespace App\Policies;

use App\Enums\WishlistVisibility;
use App\Models\Gift;
use App\Models\SecretSantaParticipant;
use App\Models\User;
use App\Models\Wishlist;

class WishlistPolicy
{
    /**
     * Quién puede abrir la lista. Cuatro caminos y ninguno más:
     *
     * 1. Ser el dueño.
     * 2. Tener un acceso vivo anotado: entraste con el enlace secreto, te
     *    invitaron o lo pediste. El del enlace no exige seguir a nadie —es la
     *    puerta para la tía que no usa la app—; los otros dos se caen si dejas
     *    de seguir al dueño.
     * 3. Que te toque regalarle al dueño en un amigo secreto ya sorteado y él
     *    haya elegido esta lista para quien le regala, aunque sea privada.
     * 4. Que la lista sea pública *y* el perfil del dueño sea alcanzable.
     *
     * El cuarto no alcanza solo con que la lista sea pública: la de un perfil
     * privado la ven sus seguidores, quienes comparten un grupo con él y nadie
     * más. Si no fuera así, marcar el perfil como privado no serviría de nada.
     * Compartir un grupo no cuenta para el segundo: una lista privada sigue
     * pidiendo seguir al dueño.
     *
     * Todo sale de la base y nada de la petición, así que se puede preguntar en
     * nombre de otra persona, como hace el barrido de reservas.
     */
    public function view(User $user, Wishlist $wishlist): bool
    {
        if ($this->owns($user, $wishlist)) {
            return true;
        }

        if ($this->hasLiveAccess($user, $wishlist)) {
            return true;
        }

        if (SecretSantaParticipant::showsWishlistTo($wishlist, $user)) {
            return true;
        }

        return $wishlist->visibilityEnum() === WishlistVisibility::PUBLIC
            && $wishlist->user->profileIsVisibleTo($user);
    }

    /**
     * Un acceso anotado que todavía está en pie.
     *
     * «Aprobado» no basta: el acceso que nació de una invitación o de una
     * solicitud exige que la persona siga al dueño *ahora*, no solo el día que
     * se lo dieron. Sin esta segunda pregunta, dejar de seguir a alguien no le
     * quitaría nada y quedarían accesos sobreviviendo a la relación.
     */
    private function hasLiveAccess(User $user, Wishlist $wishlist): bool
    {
        $acceso = $wishlist->accesses()->approved()->where('user_id', $user->id)->first();

        if (! $acceso) {
            return false;
        }

        if (! $acceso->sourceEnum()->requiresFollow()) {
            return true;
        }

        return $wishlist->user->isFollowedBy($user);
    }

    public function update(User $user, Wishlist $wishlist): bool
    {
        return $this->owns($user, $wishlist);
    }

    public function delete(User $user, Wishlist $wishlist): bool
    {
        return $this->owns($user, $wishlist);
    }

    /**
     * Poner un regalo en la lista o sacarlo de ella. Los dos tienen que ser de
     * quien lo pide.
     */
    public function manageGift(User $user, Wishlist $wishlist, Gift $gift): bool
    {
        return $this->owns($user, $wishlist) && $gift->user_id === $user->id;
    }

    /**
     * Aprobar o rechazar solicitudes de acceso.
     */
    public function respondAccess(User $user, Wishlist $wishlist): bool
    {
        return $this->owns($user, $wishlist);
    }

    /**
     * Pedir acceso solo tiene sentido sobre la lista privada de otro, y una
     * sola vez: la tabla tiene único (wishlist_id, user_id).
     *
     * Además hay que seguir al dueño. No es un trámite de más: es lo que
     * convierte «cualquiera puede pedirme acceso» en «me lo pide gente a la
     * que ya le abrí la puerta». Y como el dueño acepta o rechaza el
     * seguimiento, controla desde antes quién puede siquiera pedirle algo.
     */
    public function requestAccess(User $user, Wishlist $wishlist): bool
    {
        if ($this->owns($user, $wishlist)) {
            return false;
        }

        if ($wishlist->visibilityEnum()->isReachableWithoutApproval()) {
            return false;
        }

        if (! $wishlist->user->isFollowedBy($user)) {
            return false;
        }

        return ! $wishlist->accesses()->where('user_id', $user->id)->exists();
    }

    /**
     * Ver quién entró a la lista y echar a alguien. Solo el dueño.
     */
    public function manageAccess(User $user, Wishlist $wishlist): bool
    {
        return $this->owns($user, $wishlist);
    }

    private function owns(User $user, Wishlist $wishlist): bool
    {
        return $wishlist->user_id === $user->id;
    }
}
