<?php

namespace App\Notifications;

use App\Models\WishlistAccess;
use App\Support\AppPath;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * Al dueño: alguien pidió ver una de tus listas privadas.
 *
 * Sin esto, una solicitud solo se descubre entrando a «Solicitudes» a
 * propósito, que es justo lo que no se hace cuando uno no sabe que hay algo
 * esperando. El que pide se queda mirando un pedido que quizá nadie vio.
 */
class AccessRequested extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * Si lo que se iba a anunciar ya no existe, el aviso se descarta en vez de
     * fallar.
     *
     * La cola guarda una referencia al modelo y lo vuelve a leer al ejecutar,
     * así que entre encolar y ejecutar cabe que alguien deshaga el seguimiento,
     * borre la lista o suelte la reserva. Sin esto el job muere **dentro del
     * worker**, donde el fallo no lo ve nadie hasta mirar `failed_jobs`.
     * Comprobado: pasaba de verdad.
     *
     * Descartarlo es lo correcto: no hay nada que anunciar.
     */
    public bool $deleteWhenMissingModels = true;

    public function __construct(private readonly WishlistAccess $acceso) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $quienPide = $this->acceso->user;

        return [
            // publicName() y no name: quien oculta su nombre tampoco lo filtra
            // por acá. Una notificación es texto que se guarda tal cual, así
            // que un name suelto quedaría escrito para siempre.
            'titulo' => $quienPide->publicName().' quiere ver tu lista',
            'detalle' => $this->acceso->wishlist->name,
            'url' => AppPath::requests(),
            'icono' => '🔑',
        ];
    }
}
