<?php

namespace App\Services;

use App\Enums\GroupMemberStatus;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Notifications\GroupInvited;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Entrar, salir y administrar un grupo.
 *
 * Sostiene una regla que la base no puede: un grupo con gente tiene siempre al
 * menos un administrador. Por eso lo que quita uno bloquea antes la fila del
 * grupo: dos administradores que salen a la vez verían cada uno al otro, y el
 * grupo quedaría sin nadie que lo maneje.
 */
class GroupService
{
    public function __construct(private readonly SecretSantaService $secretSantas) {}

    /**
     * Quien lo crea parte como su único administrador.
     */
    public function create(User $creator, string $name): Group
    {
        return DB::transaction(function () use ($creator, $name) {
            $group = Group::create(['name' => $name, 'invite_token' => $this->newToken()]);

            $group->members()->create([
                'user_id' => $creator->id,
                'is_admin' => true,
                ...$this->accepted(),
            ]);

            return $group;
        });
    }

    /**
     * Invitar a alguien que ya está, o que ya fue invitado, no cambia nada ni le
     * avisa otra vez.
     */
    public function invite(Group $group, User $guest, User $by): GroupMember
    {
        $member = $group->members()->firstOrCreate(
            ['user_id' => $guest->id],
            ['invited_by_id' => $by->id, 'status' => GroupMemberStatus::PENDING->label(), 'is_admin' => false]
        );

        if ($member->wasRecentlyCreated) {
            $guest->notify(new GroupInvited($member));
        }

        return $member;
    }

    /**
     * Entrar con el enlace. A quien ya está no le cambia nada, y a quien tenía una
     * invitación sin responder se la da por aceptada.
     */
    public function join(Group $group, User $user): void
    {
        $member = $group->members()->firstOrCreate(
            ['user_id' => $user->id],
            ['is_admin' => false, ...$this->accepted()]
        );

        if (! $member->isAccepted()) {
            $this->accept($member);
        }
    }

    public function accept(GroupMember $member): void
    {
        $member->update($this->accepted());
    }

    public function setAdmin(GroupMember $member, bool $isAdmin): void
    {
        if (! $member->isAccepted()) {
            throw ValidationException::withMessages([
                'is_admin' => 'Todavía no acepta la invitación.',
            ]);
        }

        DB::transaction(function () use ($member, $isAdmin) {
            $this->lock($member->group);

            if (! $isAdmin && $this->isLastAdmin($member)) {
                $this->failForLackOfAdmin();
            }

            $member->update(['is_admin' => $isAdmin]);
        });
    }

    /**
     * Salir del grupo, o rechazar la invitación. Si era la última persona, el
     * grupo se borra con ella.
     */
    public function leave(GroupMember $member): void
    {
        $eliminado = DB::transaction(function () use ($member) {
            $group = $this->lock($member->group);

            if ($this->isLastAdmin($member)) {
                if ($group->members()->accepted()->whereKeyNot($member->id)->exists()) {
                    $this->failForLackOfAdmin();
                }

                $group->delete();

                return true;
            }

            $member->delete();

            return false;
        });

        // Fuera de la transacción del grupo: si no se pudo salir, sigue participando.
        // Si el grupo se eliminó, sus amigos secretos se fueron con él.
        if (! $eliminado && $member->isAccepted()) {
            $this->secretSantas->leaveGroup($member->group, $member->user);
        }
    }

    /**
     * Un administrador saca a alguien, o retira su invitación. A quien ya estaba
     * adentro se le cambia además el enlace: si no, volvería a entrar con el que
     * ya conoce.
     */
    public function expel(GroupMember $member): void
    {
        DB::transaction(function () use ($member) {
            $this->leave($member);

            if ($member->isAccepted()) {
                $this->renewLink($member->group);
            }
        });
    }

    /**
     * El enlace anterior deja de servir. Quien ya entró con él se queda.
     */
    public function renewLink(Group $group): void
    {
        $group->update(['invite_token' => $this->newToken()]);
    }

    private function lock(Group $group): Group
    {
        return Group::lockForUpdate()->findOrFail($group->id);
    }

    /**
     * Se pregunta con el grupo ya bloqueado y mirando la base, no el modelo.
     */
    private function isLastAdmin(GroupMember $member): bool
    {
        $admins = GroupMember::admins()->where('group_id', $member->group_id)->lockForUpdate()->pluck('id');

        return $admins->all() === [$member->id];
    }

    private function failForLackOfAdmin(): never
    {
        throw ValidationException::withMessages([
            'group' => 'El grupo se quedaría sin administrador. Nombra a otro primero.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function accepted(): array
    {
        return ['status' => GroupMemberStatus::ACCEPTED->label(), 'responded_at' => now()];
    }

    private function newToken(): string
    {
        return Str::random(32);
    }
}
