<?php

namespace App\Notifications;

use App\Models\SecretSantaParticipant;
use App\Support\AppPath;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * A quien regalaba a alguien que salió del amigo secreto: ahora le toca otra
 * persona, o ya nadie. Sin este aviso iría a comprarle a quien ya no participa.
 */
class SecretSantaReassigned extends Notification implements ShouldQueue
{
    use Queueable;

    public bool $deleteWhenMissingModels = true;

    public function __construct(private readonly SecretSantaParticipant $participant)
    {
        // Sacar a alguien de un grupo corre dentro de una transacción: el aviso
        // sale cuando ya quedó guardado a quién le toca ahora.
        $this->afterCommit();
    }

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
            'titulo' => "Cambió tu amigo secreto en «{$santa->name}»",
            'detalle' => $this->participant->gives_to_id
                ? 'La persona que te tocó ya no participa. Toca para ver a quién le regalas ahora.'
                : 'La persona que te tocó ya no participa, y no queda nadie más a quien regalarle.',
            'url' => AppPath::secretSanta($santa),
            'icono' => '🎁',
        ];
    }
}
