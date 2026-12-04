<?php

namespace App\Notifications;

use App\Models\GroupMember;
use App\Support\AppPath;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * A quien invitan a un grupo. Se responde en Solicitudes.
 */
class GroupInvited extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * Si la invitación se retiró antes de que corriera la cola, no hay nada que
     * avisar (el porqué completo, en FollowReceived).
     */
    public bool $deleteWhenMissingModels = true;

    public function __construct(private readonly GroupMember $member) {}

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
        $grupo = $this->member->group->name;
        $quien = $this->member->invitedBy?->publicName();

        return [
            'titulo' => $quien
                ? "{$quien} te invitó al grupo «{$grupo}»"
                : "Te invitaron al grupo «{$grupo}»",
            'detalle' => 'Si aceptas, sus integrantes verán tus listas públicas y tú las de ellos.',
            'url' => AppPath::requests(),
            'icono' => '👥',
        ];
    }
}
