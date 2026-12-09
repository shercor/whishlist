<?php

namespace App\Notifications;

use App\Models\SecretSantaParticipant;
use App\Support\AppPath;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * A cada participante, unos días antes del intercambio.
 */
class SecretSantaReminder extends Notification implements ShouldQueue
{
    use Queueable;

    public bool $deleteWhenMissingModels = true;

    public function __construct(
        private readonly SecretSantaParticipant $participant,
        private readonly int $days,
    ) {}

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
            'titulo' => match ($this->days) {
                0 => "Hoy es el amigo secreto «{$santa->name}»",
                1 => "Mañana es el amigo secreto «{$santa->name}»",
                default => "Faltan {$this->days} días para el amigo secreto «{$santa->name}»",
            },
            'detalle' => 'Toca para ver a quién le regalas y sus listas.',
            'url' => AppPath::secretSanta($santa),
            'icono' => '🎁',
        ];
    }
}
