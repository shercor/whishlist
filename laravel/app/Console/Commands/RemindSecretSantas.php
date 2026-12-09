<?php

namespace App\Console\Commands;

use App\Models\SecretSanta;
use App\Notifications\SecretSantaReminder;
use Illuminate\Console\Command;

/**
 * Recuerda a los participantes de un amigo secreto ya sorteado que el
 * intercambio se acerca, una sola vez.
 */
class RemindSecretSantas extends Command
{
    /** Con cuántos días de anticipación: los justos para comprar algo. */
    public const DAYS_BEFORE = 3;

    protected $signature = 'secret-santas:remind';

    protected $description = 'Avisa a los participantes que se acerca el intercambio del amigo secreto';

    public function handle(): int
    {
        $santas = SecretSanta::query()
            ->whereNotNull('drawn_at')
            ->whereNull('reminded_at')
            // Hasta el día del intercambio: si el comando no corrió un día, avisa al siguiente.
            ->whereBetween('exchange_date', [today(), today()->addDays(self::DAYS_BEFORE)])
            ->with('participants.user')
            ->get();

        $avisos = 0;

        foreach ($santas as $santa) {
            $faltan = (int) today()->diffInDays($santa->exchange_date);

            foreach ($santa->participants as $participante) {
                if ($participante->gives_to_id) {
                    $participante->user->notify(new SecretSantaReminder($participante, $faltan));
                    $avisos++;
                }
            }

            $santa->update(['reminded_at' => now()]);
        }

        $this->info($avisos === 0 ? 'No había amigos secretos por recordar.' : "Avisos enviados: {$avisos}.");

        return self::SUCCESS;
    }
}
