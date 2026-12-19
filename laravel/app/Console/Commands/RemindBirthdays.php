<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Notifications\BirthdayComing;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Notification;

/**
 * Avisa a la gente de alguien (quienes lo siguen y sus grupos) que se acerca su
 * cumpleaños: una vez en la semana antes y otra el mismo día.
 */
class RemindBirthdays extends Command
{
    /** Con cuántos días de anticipación: los justos para comprar algo y que llegue. */
    public const DAYS_BEFORE = 7;

    protected $signature = 'birthdays:remind';

    protected $description = 'Avisa que se acerca el cumpleaños de alguien a quienes lo siguen y a sus grupos';

    public function handle(): int
    {
        $hoy = today();
        $avisos = 0;

        $cumpleaneros = User::query()->birthdayWithin($hoy, self::DAYS_BEFORE)->get();

        foreach ($cumpleaneros as $persona) {
            $fecha = $persona->nextBirthday($hoy);
            $faltan = (int) $hoy->diffInDays($fecha);
            $esHoy = $faltan === 0;

            // Si el aviso de la semana no alcanzó a salir (lo dio hace poco, o el comando
            // no corrió), el del día basta: dos avisos el mismo día serían de más.
            $yaAvisado = $esHoy
                ? $persona->birthday_celebrated_for?->isSameDay($fecha)
                : $persona->birthday_reminded_for?->isSameDay($fecha);

            if ($yaAvisado) {
                continue;
            }

            $gente = User::query()->whereIn('id', $persona->audienceIds())->get();
            Notification::send($gente, new BirthdayComing($persona, $faltan));
            $avisos += $gente->count();

            $persona->forceFill([
                'birthday_reminded_for' => $fecha,
                'birthday_celebrated_for' => $esHoy ? $fecha : $persona->birthday_celebrated_for,
            ])->save();
        }

        $this->info($avisos === 0 ? 'No había cumpleaños por avisar.' : "Avisos enviados: {$avisos}.");

        return self::SUCCESS;
    }
}
