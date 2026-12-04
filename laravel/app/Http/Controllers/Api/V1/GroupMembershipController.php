<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\GroupMember;
use App\Services\GroupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Mi lugar en un grupo: aceptar la invitación, rechazarla o salir.
 */
class GroupMembershipController extends Controller
{
    public function __construct(private readonly GroupService $groups) {}

    public function update(Request $request, Group $group): JsonResponse
    {
        $mia = $this->mine($request, $group);

        if (! $mia->isAccepted()) {
            $this->groups->accept($mia);
        }

        return response()->json(status: 204);
    }

    /**
     * Rechazar borra la invitación: si insisten, será una nueva.
     */
    public function destroy(Request $request, Group $group): JsonResponse
    {
        $this->groups->leave($this->mine($request, $group));

        return response()->json(status: 204);
    }

    private function mine(Request $request, Group $group): GroupMember
    {
        return $group->members()->where('user_id', $request->user()->id)->firstOrFail();
    }
}
