<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReservationResource;
use App\Models\Gift;
use App\Models\Reservation;
use App\Models\Wishlist;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Lo que voy a regalar.
 *
 * La reserva es un recurso con id propio y se suelta con
 * `DELETE /reservations/{id}`. Publicar ese id no cuenta nada de nadie: cada
 * respuesta va a una sola persona y solo contiene sus reservas.
 */
class ReservationController extends Controller
{
    public function __construct(private readonly ReservationService $reservations) {}

    /**
     * Lo que tengo reservado. `wishlist` es una lista que todavía puedo ver y
     * donde está el regalo; viene en null si ya no alcanzo ninguna y el barrido
     * aún no suelta la reserva.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $pagina = $request->user()->reservations()
            ->active()
            ->whereHas('gift')
            ->with(['gift.product.category', 'gift.user', 'gift.wishlists.user'])
            ->orderBy('expires_at')
            ->paginate(20);

        $respuesta = ReservationResource::collection($pagina);

        $respuesta->collection->each(fn (ReservationResource $recurso) => $recurso->through(
            $this->reservations->reachableWishlist($recurso->resource->setRelation('user', $request->user()))
        ));

        return $respuesta;
    }

    /**
     * Reservar. El regalo va en el cuerpo y no en la ruta: lo que se crea es una
     * reserva, y el regalo es uno de sus datos. La lista es desde donde se está
     * mirando, y la que da el permiso.
     */
    public function store(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'gift_id' => ['required', 'integer'],
            'wishlist_id' => ['required', 'integer'],
            'note' => ['nullable', 'string', 'max:300'],
        ], [], ['gift_id' => 'regalo', 'wishlist_id' => 'lista', 'note' => 'nota']);

        $gift = Gift::findOrFail($datos['gift_id']);
        $wishlist = Wishlist::findOrFail($datos['wishlist_id']);

        $this->authorize('create', [Reservation::class, $gift, $wishlist]);

        $reserva = $this->reservations->reserve($gift, $wishlist, $request->user(), $datos['note'] ?? null);

        // Otra persona reservó entre la comprobación y el insert. 409 y no 422:
        // lo que mandó el cliente era válido, es el estado del recurso el que
        // cambió mientras hablábamos.
        if ($reserva === null) {
            return response()->json([
                'message' => 'Alguien se te adelantó y ya lo reservó.',
            ], 409);
        }

        $reserva->load(['gift.product.category', 'gift.user']);

        return response()->json(
            ['data' => ReservationResource::make($reserva)->through($wishlist->load('user'))->resolve($request)],
            201
        );
    }

    public function destroy(Reservation $reservation): JsonResponse
    {
        $this->authorize('release', $reservation);

        $this->reservations->release($reservation);

        return response()->json(status: 204);
    }
}
