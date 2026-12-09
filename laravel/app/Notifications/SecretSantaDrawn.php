<?php

namespace App\Notifications;

use App\Models\SecretSantaParticipant;
use App\Support\AppPath;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * A cada participante, cuando se sortea.
 *
 * No nombra a quién le toca: la lista de avisos se ve de reojo, y en la pantalla
 * del amigo secreto se muestra solo cuando la persona la abre.
 */
class SecretSantaDrawn extends Notification implements ShouldQueue
{
    use Queueable;

    public bool $deleteWhenMissingModels = true;

    public function __construct(private readonly SecretSantaParticipant $participant) {}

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
        $santa = $this->participant->secretSanta;

        return [
            'titulo' => "Ya se sorteó el amigo secreto «{$santa->name}»",
            'detalle' => 'Toca para ver a quién le regalas.',
            'url' => AppPath::secretSanta($santa),
            'icono' => '🎁',
        ];
    }
}
