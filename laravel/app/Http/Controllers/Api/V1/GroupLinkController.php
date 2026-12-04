<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Services\GroupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * El enlace para unirse a un grupo. Mirarlo no une a nadie: al entrar, el grupo
 * pasa a ver tus listas públicas, y eso se decide sabiendo de qué grupo se trata.
 */
class GroupLinkController extends Controller
{
    public function show(Request $request, string $token): JsonResponse
    {
        $group = Group::withMembersCount()->where('invite_token', $token)->firstOrFail();

        return response()->json([
            'data' => [
                ...$group->only(['id', 'name', 'members_count']),
                'is_member' => $group->hasMember($request->user()),
            ],
        ]);
    }

    public function store(Request $request, string $token, GroupService $groups): JsonResponse
    {
        $group = Group::where('invite_token', $token)->firstOrFail();

        $groups->join($group, $request->user());

        return response()->json(['data' => $group->only(['id', 'name'])]);
    }
}
