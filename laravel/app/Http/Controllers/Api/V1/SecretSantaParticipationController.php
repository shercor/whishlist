<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\SecretSanta;
use App\Models\SecretSantaParticipant;
use App\Models\Wishlist;
use App\Services\SecretSantaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Lo mío en un amigo secreto: participar, elegir la lista que verá quien me
 * regale y salir.
 */
class SecretSantaParticipationController extends Controller
{
    public function __construct(private readonly SecretSantaService $santas) {}

    /**
     * Participar. Si ya participaba, no cambia nada.
     */
    public function update(Request $request, SecretSanta $secretSanta): JsonResponse
    {
        $this->authorize('participate', $secretSanta);

        $this->santas->join($secretSanta, $request->user());

        return response()->json(status: 204);
    }

    /**
     * Elegir la lista que verá quien me regale, o ninguna. Tiene que ser mía.
     */
    public function chooseWishlist(Request $request, SecretSanta $secretSanta): JsonResponse
    {
        $mia = $this->mine($request, $secretSanta);

        $datos = $request->validate(['wishlist_id' => ['present', 'nullable', 'integer']], [], ['wishlist_id' => 'lista']);

        $lista = null;
        if ($datos['wishlist_id'] !== null) {
            $lista = Wishlist::where('user_id', $request->user()->id)->find($datos['wishlist_id']);

            if (! $lista) {
                throw ValidationException::withMessages(['wishlist_id' => 'Esa lista no es tuya.']);
            }
        }

        $this->santas->chooseWishlist($mia, $lista);

        return response()->json(status: 204);
    }

    /**
     * No participar, o salir. Después del sorteo, a quien me regalaba le toca la
     * persona que me tocaba a mí.
     */
    public function destroy(Request $request, SecretSanta $secretSanta): JsonResponse
    {
        $this->santas->leave($this->mine($request, $secretSanta));

        return response()->json(status: 204);
    }

    private function mine(Request $request, SecretSanta $secretSanta): SecretSantaParticipant
    {
        $this->authorize('view', $secretSanta);

        return $secretSanta->participants()->where('user_id', $request->user()->id)->firstOrFail();
    }
}
