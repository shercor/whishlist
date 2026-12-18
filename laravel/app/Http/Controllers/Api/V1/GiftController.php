<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ReservationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreGiftRequest;
use App\Http\Requests\UpdateGiftRequest;
use App\Http\Resources\GiftResource;
use App\Models\Gift;
use App\Services\UserProductCreator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

/**
 * Mis regalos: lo que quiero que me regalen, esté o no en alguna lista.
 *
 * Todo acá es del dueño. Los demás ven un regalo a través de una lista: eso es
 * WishlistGiftController.
 */
class GiftController extends Controller
{
    /**
     * Lo último que agregué va primero, y al final lo que ya me llegó.
     *
     * Con `without_wishlist`, solo los que no están en esa lista y todavía no
     * llegan: son los que tiene sentido ofrecer para sumarle. También van los que
     * están en todas mis listas, aunque ya estén en ella: así, al armar una lista
     * nueva, se ven y se pueden sacar.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $datos = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
            'without_wishlist' => ['sometimes', 'integer'],
        ]);

        $regalos = $request->user()->gifts()
            ->with(['product.category', 'wishlists'])
            ->when($datos['without_wishlist'] ?? null, fn ($query, $lista) => $query
                ->whereNull('received_at')
                ->where(fn ($query) => $query
                    ->where('in_all_wishlists', true)
                    ->orWhereDoesntHave('wishlists', fn ($query) => $query->whereKey($lista))))
            ->orderByRaw('received_at is not null')
            ->latest('id');

        return GiftResource::collection(
            $regalos->paginate((int) ($datos['per_page'] ?? 20))->withQueryString()
        );
    }

    public function store(StoreGiftRequest $request, UserProductCreator $productos): JsonResponse
    {
        // Todo o nada: sin la transacción, un fallo a mitad de camino dejaría el
        // regalo creado en algunas de las listas elegidas.
        $gift = DB::transaction(function () use ($request, $productos) {
            $product = $request->chosenProduct() ?? $productos->create(
                $request->safe()->only(['category_id', 'name', 'description', 'url', 'image_url', 'reference_price']),
                $request->file('image'),
                $request->user(),
                $request->boolean('share_with_catalog'),
            );

            $gift = $request->user()->gifts()->create([
                'product_id' => $product->id,
                'alias' => $request->input('alias'),
                'notes' => $request->input('notes'),
                'priority' => $request->priority()->label(),
            ]);

            $request->placeInWishlists($gift);

            return $gift;
        });

        return response()->json(['data' => $this->paraSuDuenio($gift, $request)], 201);
    }

    /**
     * Cambia lo que viene y deja el resto como está. Con `wishlist_ids`, el regalo
     * queda en esas listas y en ninguna otra; con `in_all_wishlists`, en todas.
     */
    public function update(UpdateGiftRequest $request, Gift $gift): JsonResponse
    {
        $this->authorize('update', $gift);

        DB::transaction(function () use ($request, $gift) {
            $gift->update($request->safe()->only(['alias', 'notes', 'priority']));

            $request->placeInWishlists($gift);
        });

        return response()->json(['data' => $this->paraSuDuenio($gift, $request)]);
    }

    /**
     * Borra el regalo de todas sus listas. Para sacarlo de una sola está
     * `DELETE /wishlists/{id}/gifts/{id}`.
     */
    public function destroy(Gift $gift): JsonResponse
    {
        $this->authorize('delete', $gift);

        $gift->delete();

        return response()->json(status: 204);
    }

    /**
     * «Ya me llegó» como sub-recurso y no como un campo del regalo.
     *
     * PUT lo marca recibido y DELETE lo desmarca, que es lo que un cliente
     * espera de algo que se pone y se quita. Un PATCH del regalo con
     * `received_at` obligaría a exponer una fecha que en realidad nadie elige,
     * y a confiar en que el cliente mande la de hoy.
     */
    public function markReceived(Request $request, Gift $gift): JsonResponse
    {
        $this->authorize('markReceived', $gift);

        $gift->update(['received_at' => now()]);

        // El regalo llegó: la reserva cumplió y se cierra.
        $gift->releaseActiveReservation(ReservationStatus::FULFILLED);

        return response()->json(['data' => $this->paraSuDuenio($gift, $request)]);
    }

    public function unmarkReceived(Request $request, Gift $gift): JsonResponse
    {
        $this->authorize('markReceived', $gift);

        $gift->update(['received_at' => null]);

        return response()->json(['data' => $this->paraSuDuenio($gift, $request)]);
    }

    /**
     * El regalo como lo ve su dueño: con sus listas y sin nada de reservas.
     *
     * @return array<string, mixed>
     */
    private function paraSuDuenio(Gift $gift, Request $request): array
    {
        return GiftResource::make($gift->fresh(['product.category', 'wishlists']))->resolve($request);
    }
}
