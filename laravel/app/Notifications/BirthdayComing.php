<?php

namespace App\Notifications;

use App\Models\User;
use App\Support\AppPath;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * A su gente, que se acerca el cumpleaños de alguien: una semana antes, para
 * alcanzar a comprarle algo, y el mismo día.
 */
class BirthdayComing extends Notification implements ShouldQueue
{
    use Queueable;

    public bool $deleteWhenMissingModels = true;

    public function __construct(
        private readonly User $birthdayPerson,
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
        $quien = $this->birthdayPerson->publicName();

        return [
            'titulo' => match ($this->days) {
                0 => "Hoy está de cumpleaños {$quien}",
                1 => "Mañana está de cumpleaños {$quien}",
                default => "{$quien} está de cumpleaños en {$this->days} días",
            },
            'detalle' => $this->days === 0
                ? 'Mándale un saludo, y si quieres regalarle algo, mira sus listas.'
                : 'Mira sus listas y sus gustos para acertar con el regalo.',
            'url' => AppPath::profile($this->birthdayPerson),
            'icono' => '🎈',
        ];
    }
}
