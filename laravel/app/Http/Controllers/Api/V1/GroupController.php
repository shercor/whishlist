<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\GroupResource;
use App\Http\Resources\UserResource;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Services\GroupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Los grupos. Estar en uno deja ver las listas públicas de sus integrantes; esa
 * regla no vive acá, sino en `User::profileIsVisibleTo()`. Sus listas se piden a
 * `GET /discover?group=`.
 */
class GroupController extends Controller
{
    public function __construct(private readonly GroupService $groups) {}

    /**
     * Mis grupos y las invitaciones que esperan mi respuesta. De un grupo al que
     * todavía no entro solo se dice cómo se llama, cuántos son y quién me invitó.
     */
    public function index(Request $request): JsonResponse
    {
        $yo = $request->user();

        $grupos = Group::query()
            ->whereIn('id', $yo->groupMemberships()->accepted()->select('group_id'))
            ->withMembersCount()
            ->orderBy('name')
            ->get();

        $invitaciones = $yo->groupMemberships()->pending()
            ->with(['invitedBy', 'group' => fn ($query) => $query->withMembersCount()])
            ->latest()
            ->get();

        return response()->json([
            'data' => [
                'groups' => GroupResource::collection($grupos)->resolve($request),
                'invitations' => $invitaciones->map(fn (GroupMember $invitacion) => [
                    'group' => $invitacion->group->only(['id', 'name', 'members_count']),
                    'invited_by' => $invitacion->invitedBy
                        ? UserResource::make($invitacion->invitedBy)->resolve($request)
                        : null,
                ]),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $group = $this->groups->create($request->user(), $this->validatedName($request));

        return $this->respond($request, $group, 201);
    }

    public function show(Request $request, Group $group): JsonResponse
    {
        $this->authorize('view', $group);

        return $this->respond($request, $group);
    }

    public function update(Request $request, Group $group): JsonResponse
    {
        $this->authorize('administer', $group);

        $group->update(['name' => $this->validatedName($request)]);

        return $this->respond($request, $group);
    }

    public function destroy(Group $group): JsonResponse
    {
        $this->authorize('administer', $group);

        $group->delete();

        return response()->json(status: 204);
    }

    /**
     * Cambiar el enlace para unirse: el anterior deja de servir.
     */
    public function renewLink(Request $request, Group $group): JsonResponse
    {
        $this->authorize('administer', $group);

        $this->groups->renewLink($group);

        return $this->respond($request, $group);
    }

    private function validatedName(Request $request): string
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:60'],
        ], [], ['name' => 'nombre'])['name'];
    }

    /**
     * El grupo con su gente, los administradores primero. A quién se invitó y no
     * ha respondido lo ve solo quien administra: todavía no es parte del grupo.
     */
    private function respond(Request $request, Group $group, int $status = 200): JsonResponse
    {
        $administra = $group->isAdministeredBy($request->user());

        $completo = Group::withMembersCount()
            ->with(['members' => fn ($query) => $query
                ->when(! $administra, fn ($query) => $query->accepted())
                ->with('user')
                ->orderByDesc('is_admin')
                ->orderBy(User::select('username')->whereColumn('users.id', 'group_members.user_id'))])
            ->findOrFail($group->id);

        return response()->json(['data' => GroupResource::make($completo)->resolve($request)], $status);
    }
}
