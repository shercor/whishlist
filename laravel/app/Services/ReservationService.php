<?php

namespace App\Services;

use App\Enums\ReservationStatus;
use App\Models\Gift;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;
use App\Notifications\ReservationExpiring;
use App\Notifications\ReservationReleased;
use Illuminate\Database\QueryException;

/**
 * Reservar y soltar regalos. Existe para tener un solo lugar donde se maneje
 * el choque de dos personas reservando a la vez: la policy mira si el regalo
 * está libre, pero entre esa mirada y el insert cabe otra reserva. Quien
 * decide es la base, y acá se traduce su error a algo que se le pueda decir
 * al usuario.
 */
class ReservationService
{
    /**
     * Días que dura una reserva antes de que el job la libere. Si nadie
     * compra en dos semanas, el regalo vuelve a estar disponible.
     */
    public const DIAS_DE_PLAZO = 14;

    /**
     * Devuelve la reserva creada, o null si alguien se adelantó.
     */
    public function reserve(Gift $gift, Wishlist $wishlist, User $user, ?string $note = null): ?Reservation
    {
        try {
            return Reservation::create([
                'gift_id' => $gift->id,
                'wishlist_id' => $wishlist->id,
                'user_id' => $user->id,
                'status' => ReservationStatus::ACTIVE->label(),
                'active_flag' => 1,
                'expires_at' => now()->addDays(self::DIAS_DE_PLAZO),
                'note' => $note,
            ]);
        } catch (QueryException $e) {
            // 23000 acá solo puede ser el índice único de reserva activa: se
            // adelantó otra persona por milisegundos.
            if ($e->getCode() === '23000') {
                return null;
            }

            throw $e;
        }
    }

    /**
     * Respuestas ya dadas por la policy en esta pasada: la misma persona suele
     * tener reservados varios regalos de la misma lista, y cada pregunta cuesta
     * dos consultas.
     *
     * @var array<string, bool>
     */
    private array $veredictos = [];

    /**
     * Una lista que quien reservó todavía puede ver y donde está el regalo, o null
     * si no queda ninguna. Es lo que decide si la reserva sigue en pie.
     *
     * Manda la lista desde la que reservó; si ya no sirve, cualquier otra. Le
     * pregunta a la misma policy que abre las listas, así que la regla vive en un
     * solo lugar.
     */
    public function reachableWishlist(Reservation $reservation): ?Wishlist
    {
        return $reservation->gift->wishlists
            ->sortByDesc(fn (Wishlist $wishlist) => $wishlist->id === $reservation->wishlist_id)
            ->first(fn (Wishlist $wishlist) => $this->veredictos["{$reservation->user_id}:{$wishlist->id}"]
                ??= $reservation->user->can('view', $wishlist));
    }

    public function release(Reservation $reservation, ReservationStatus $status = ReservationStatus::CANCELLED): void
    {
        $reservation->release($status);
    }

    /**
     * Días de antelación con que se avisa a quien reservó.
     *
     * Tres deja margen para ir a comprar el fin de semana sin que el aviso
     * llegue tan pronto que se olvide.
     */
    public const DIAS_DE_AVISO = 3;

    /**
     * Avisa a quien reservó que su plazo está por vencer, una sola vez por
     * reserva. Devuelve cuántos avisos salieron.
     */
    public function warnExpiring(): int
    {
        $avisadas = 0;
        $this->veredictos = [];

        $porAvisar = Reservation::expiringSoon(self::DIAS_DE_AVISO)
            // Sin el regalo no hay nada que decir: el aviso nombra el regalo y a
            // quién es. Sobre una reserva huérfana fallaría **dentro del worker**,
            // donde no lo ve nadie: la petición que la encoló termina bien.
            ->whereHas('gift')
            ->with(['user', 'gift.user', 'gift.wishlists.user']);

        foreach ($porAvisar->lazy() as $reservation) {
            // A quien ya no alcanza el regalo no le sirve un «te quedan 3 días»: el
            // barrido de fuera de alcance está a punto de soltarle la reserva. Los
            // dos comandos están programados a la misma hora, así que no se puede
            // contar con que el barrido haya corrido antes.
            if (! $this->reachableWishlist($reservation)) {
                continue;
            }

            $reservation->user->notify(new ReservationExpiring($reservation));

            // Se marca aunque la notificación se encole: si el worker falla,
            // el aviso se pierde, pero repetirlo cada día sería peor. La
            // notificación fallida queda en `failed_jobs`.
            $reservation->update(['expiry_warned_at' => now()]);

            $avisadas++;
        }

        return $avisadas;
    }

    /**
     * Suelta las reservas de quien ya no puede ver el regalo en ninguna lista.
     * Devuelve cuántas soltó.
     *
     * **Por qué barre en vez de engancharse a cada acción.** El regalo se deja de
     * alcanzar por muchos caminos: dejar de seguir, que te echen de seguidores,
     * que te quiten el acceso; y otros que no tocan ninguna fila de seguimiento ni
     * de acceso: que el dueño vuelva privada la lista, cierre su perfil, borre la
     * lista o saque el regalo de ella. Enganchar cada sitio es cómo se olvida el
     * siguiente.
     *
     * Que pase hasta una hora también le da tiempo al dueño de corregirse: si saca
     * el regalo de una lista y lo pone en otra que esa persona ve, la reserva
     * sigue en pie y nadie se entera de nada.
     */
    public function releaseUnreachable(): int
    {
        $soltadas = 0;
        $this->veredictos = [];

        $vivas = Reservation::query()
            ->whereNotNull('active_flag')
            // `withTrashed` a propósito: un `whereHas` **descartaría** las reservas
            // de un regalo borrado, que es justo al revés de lo que hace falta. El
            // hook de borrado las suelta, pero un borrado que no pase por el
            // modelo —un update masivo, SQL a mano— dejaría la reserva viva y
            // ningún barrido volvería a mirarla.
            ->with([
                'user',
                'gift' => fn ($query) => $query->withTrashed(),
                'gift.wishlists.user',
            ])
            // `lazy()` y no `cursor()`: cursor() ignora el `with()` de arriba y
            // vuelve a la base por cada relación de cada reserva.
            ->lazy();

        foreach ($vivas as $reservation) {
            if (! $reservation->user || ! $reservation->gift || $reservation->gift->trashed()) {
                // En silencio, igual que el hook de borrado: el aviso nombra el
                // regalo, y aquí no hay regalo que nombrar.
                $reservation->release(ReservationStatus::CANCELLED);
                $soltadas++;

                continue;
            }

            if ($this->reachableWishlist($reservation)) {
                continue;
            }

            $reservation->release(ReservationStatus::REVOKED);

            // Soltarla sin decirlo sería peor que dejarla: la persona iría a
            // comprar un regalo que ya no tiene tomado.
            $reservation->user->notify(new ReservationReleased($reservation));

            $soltadas++;
        }

        return $soltadas;
    }

    /**
     * Libera las reservas cuyo plazo venció. Lo usa el comando programado.
     */
    public function releaseExpired(): int
    {
        $liberadas = 0;

        foreach (Reservation::expired()->cursor() as $reservation) {
            $reservation->release(ReservationStatus::EXPIRED);
            $liberadas++;
        }

        return $liberadas;
    }
}
