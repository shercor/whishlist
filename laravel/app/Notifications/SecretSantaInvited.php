<?php

namespace App\Notifications;

use App\Models\SecretSantaParticipant;
use App\Support\AppPath;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * A quien está en el grupo cuando se organiza un amigo secreto: que diga si participa.
 */
class SecretSantaInvited extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * Si dijo que no antes de que corriera la cola, no hay nada que preguntar.
     */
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
        $quien = $santa->createdBy?->publicName();

        return [
            'titulo' => $quien
                ? "{$quien} organizó el amigo secreto «{$santa->name}»"
                : "Se organizó el amigo secreto «{$santa->name}»",
            'detalle' => "En «{$santa->group->name}». Toca para decir si participas.",
            'url' => AppPath::secretSanta($santa),
            'icono' => '🎁',
        ];
    }
}
