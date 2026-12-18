<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\GiftResource;
use App\Models\Gift;
use App\Models\Wishlist;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

/**
 * Los regalos que están en una lista: verlos, sumar uno que ya existe y sacarlo.
 */
class WishlistGiftController extends Controller
{
    /** Regalos por página si el cliente no dice otra cosa. */
    private const POR_PAGINA = 20;

    /**
     * Los regalos de una lista, por página y en el orden de la lista.
     *
     * Sirve al dueño y a quien regala: qué campos trae cada regalo lo decide
     * GiftResource, no este método. La lista que no se puede ver da un 403 seco;
     * quién es su dueño y si se le puede pedir lo dice `show`.
     */
    public function index(Request $request, Wishlist $wishlist): AnonymousResourceCollection
    {
        $this->authorize('view', $wishlist);

        $datos = $request->validate([
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ]);

        $regalos = $wishlist->orderedGifts()->with('product.category');

        if ($wishlist->user_id === $request->user()->id) {
            $regalos->with('wishlists');
        } else {
            // Los contadores de reserva se piden **solo** si quien mira no es el
            // dueño. No es una optimización: es que la consulta que los trae es
            // justamente la que el dueño no debe hacer.
            $regalos->withCount([
                'reservations as reserved_count' => fn ($query) => $query->whereNotNull('active_flag'),
                'reservations as mine_count' => fn ($query) => $query->whereNotNull('active_flag')
                    ->where('user_id', $request->user()->id),
            ]);
        }

        return GiftResource::collection(
            $regalos->paginate((int) ($datos['per_page'] ?? self::POR_PAGINA))->withQueryString()
        );
    }

    /**
     * Sumar a la lista un regalo que ya tengo. PUT porque hacerlo dos veces deja
     * lo mismo.
     */
    public function store(Wishlist $wishlist, Gift $gift): JsonResponse
    {
        $this->authorize('manageGift', [$wishlist, $gift]);

        $wishlist->addGift($gift);

        return response()->json(status: 204);
    }

    /**
     * Sacarlo de esta lista. El regalo sigue existiendo, en las demás o sin
     * ninguna. Si estaba en todas, deja de estarlo: las listas que se creen
     * después ya no lo traen.
     */
    public function destroy(Wishlist $wishlist, Gift $gift): JsonResponse
    {
        $this->authorize('manageGift', [$wishlist, $gift]);

        DB::transaction(function () use ($wishlist, $gift) {
            $wishlist->gifts()->detach($gift);
            $gift->update(['in_all_wishlists' => false]);
        });

        return response()->json(status: 204);
    }
}
