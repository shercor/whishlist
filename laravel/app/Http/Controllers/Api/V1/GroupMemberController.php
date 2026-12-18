<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\GroupMemberResource;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Services\GroupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Lo que un administrador hace con la gente de su grupo.
 */
class GroupMemberController extends Controller
{
    public function __construct(private readonly GroupService $groups) {}

    /**
     * Invitar por usuario, siga o no a quien invita: la persona decide si entra.
     */
    public function store(Request $request, Group $group): JsonResponse
    {
        $this->authorize('administer', $group);

        $datos = $request->validate([
            'username' => ['required', 'string', 'max:30'],
        ], [], ['username' => 'persona']);

        $invitado = User::where('username', $datos['username'])->first();

        if ($invitado === null) {
            throw ValidationException::withMessages(['username' => 'Nadie usa ese usuario.']);
        }

        $member = $this->groups->invite($group, $invitado, $request->user());

        return response()->json(
            ['data' => GroupMemberResource::make($member->load('user'))->resolve($request)],
            201
        );
    }

    /**
     * Nombrar administrador a alguien, o dejar de serlo.
     */
    public function update(Request $request, Group $group, User $user): JsonResponse
    {
        $this->authorize('administer', $group);

        $datos = $request->validate(['is_admin' => ['required', 'boolean']]);

        $member = $this->memberOf($group, $user);
        $this->groups->setAdmin($member, (bool) $datos['is_admin']);

        return response()->json(['data' => GroupMemberResource::make($member->load('user'))->resolve($request)]);
    }

    /**
     * Sacar a alguien, o retirar su invitación.
     */
    public function destroy(Group $group, User $user): JsonResponse
    {
        $this->authorize('administer', $group);

        $this->groups->expel($this->memberOf($group, $user));

        return response()->json(status: 204);
    }

    private function memberOf(Group $group, User $user): GroupMember
    {
        return $group->members()->where('user_id', $user->id)->firstOrFail();
    }
}
