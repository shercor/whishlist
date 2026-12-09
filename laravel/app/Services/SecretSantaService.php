<?php

namespace App\Services;

use App\Enums\ParticipantStatus;
use App\Models\Group;
use App\Models\SecretSanta;
use App\Models\SecretSantaParticipant;
use App\Models\User;
use App\Models\Wishlist;
use App\Notifications\SecretSantaDrawn;
use App\Notifications\SecretSantaInvited;
use App\Notifications\SecretSantaReassigned;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Random\Randomizer;

/**
 * Organizar un amigo secreto, participar, sortearlo y salir.
 *
 * Lo que cambia a quién le toca a quién bloquea antes la fila del amigo secreto:
 * alguien que se suma mientras otro sortea quedaría adentro sin nadie a quien
 * regalarle, y dos que salen a la vez podrían dejar a alguien regalándose a sí
 * mismo.
 */
class SecretSantaService
{
    /**
     * Quien lo organiza participa de entrada; al resto del grupo se le pregunta.
     *
     * @param  array{name: string, budget?: int|null, exchange_date?: string|null}  $data
     */
    public function create(Group $group, User $organizer, array $data): SecretSanta
    {
        $santa = DB::transaction(function () use ($group, $organizer, $data) {
            $santa = SecretSanta::create([...$data, 'group_id' => $group->id, 'created_by_id' => $organizer->id]);

            foreach ($group->members()->accepted()->pluck('user_id') as $userId) {
                $santa->participants()->create([
                    'user_id' => $userId,
                    ...($userId === $organizer->id ? $this->accepted() : ['status' => ParticipantStatus::PENDING->label()]),
                ]);
            }

            return $santa;
        });

        foreach ($santa->participants()->pending()->with('user')->get() as $invitado) {
            $invitado->user->notify(new SecretSantaInvited($invitado));
        }

        return $santa;
    }

    /**
     * Participar, con invitación o sin ella: quien entró al grupo después de que
     * se organizara, o dijo que no y se arrepintió, también puede hasta el sorteo.
     */
    public function join(SecretSanta $santa, User $user): void
    {
        DB::transaction(function () use ($santa, $user) {
            $santa = $this->lock($santa);

            if ($santa->isDrawn()) {
                throw ValidationException::withMessages([
                    'secret_santa' => 'Ya se sorteó: no se puede sumar a nadie más.',
                ]);
            }

            $santa->participants()->updateOrCreate(['user_id' => $user->id], $this->accepted());
        });
    }

    /**
     * La lista que verá quien le regala. Sin lista, ve solo las públicas.
     */
    public function chooseWishlist(SecretSantaParticipant $participant, ?Wishlist $wishlist): void
    {
        $participant->update(['wishlist_id' => $wishlist?->id]);
    }

    /**
     * Una sola ronda: A le regala a B, B a C y el último al primero. Así nadie se
     * saca a sí mismo y, con tres o más, nadie le regala a quien le regala a él:
     * si no, los dos sabrían quién les regala. Quien no respondió queda fuera.
     */
    public function draw(SecretSanta $santa): void
    {
        $participantes = DB::transaction(function () use ($santa) {
            $santa = $this->lock($santa);

            if ($santa->isDrawn()) {
                throw ValidationException::withMessages(['secret_santa' => 'Ya se sorteó.']);
            }

            $participantes = $santa->participants()->accepted()->with('user')->get()->all();

            if (count($participantes) < 3) {
                throw ValidationException::withMessages([
                    'secret_santa' => 'Hacen falta al menos tres personas que participen.',
                ]);
            }

            // Randomizer usa por defecto el generador seguro del sistema.
            $participantes = (new Randomizer)->shuffleArray($participantes);

            $santa->participants()->pending()->delete();

            foreach ($participantes as $i => $participante) {
                $participante->update(['gives_to_id' => $participantes[($i + 1) % count($participantes)]->id]);
            }

            $santa->update(['drawn_at' => now()]);

            return $participantes;
        });

        foreach ($participantes as $participante) {
            $participante->user->notify(new SecretSantaDrawn($participante));
        }
    }

    /**
     * Salir, o decir que no participa. Después del sorteo, quien le regalaba a
     * esta persona pasa a regalarle a quien le tocaba a ella: cambia una sola
     * asignación y nadie más se entera de nada.
     */
    public function leave(SecretSantaParticipant $participant): void
    {
        $reasignado = DB::transaction(function () use ($participant) {
            $santa = $this->lock($participant->secretSanta);
            $participant = SecretSantaParticipant::findOrFail($participant->id);

            $quienLeRegalaba = $santa->isDrawn() ? $participant->giver()->first() : null;
            $leTocaba = $participant->gives_to_id;

            // Primero se suelta: dos filas no pueden apuntar a la misma persona.
            $participant->update(['gives_to_id' => null]);

            if ($quienLeRegalaba) {
                // Si quedaba solo uno, le tocaría regalarse a sí mismo.
                $quienLeRegalaba->update([
                    'gives_to_id' => $leTocaba === $quienLeRegalaba->id ? null : $leTocaba,
                ]);
            }

            $participant->delete();

            return $quienLeRegalaba;
        });

        $reasignado?->user->notify(new SecretSantaReassigned($reasignado));
    }

    /**
     * Quien sale de un grupo sale también de sus amigos secretos.
     */
    public function leaveGroup(Group $group, User $user): void
    {
        $filas = SecretSantaParticipant::query()
            ->where('user_id', $user->id)
            ->whereHas('secretSanta', fn ($query) => $query->where('group_id', $group->id))
            ->get();

        foreach ($filas as $fila) {
            $this->leave($fila);
        }
    }

    private function lock(SecretSanta $santa): SecretSanta
    {
        return SecretSanta::lockForUpdate()->findOrFail($santa->id);
    }

    /**
     * @return array<string, mixed>
     */
    private function accepted(): array
    {
        return ['status' => ParticipantStatus::ACCEPTED->label(), 'responded_at' => now()];
    }
}
