<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\LinkPreview\ProductPageReader;
use App\Services\LinkPreview\UnsafeUrlException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Pegar el link de una tienda y que el formulario se complete solo.
 *
 * El servidor lee la página una vez, porque la persona la pegó: es una vista
 * previa, como la de WhatsApp, no un robot recorriendo la tienda. No guarda
 * nada; el regalo se crea después con POST /gifts.
 */
class LinkPreviewController extends Controller
{
    public function store(Request $request, ProductPageReader $lector): JsonResponse
    {
        $datos = $request->validate(
            ['url' => ['required', 'string', 'max:2048', 'url:http,https']],
            attributes: ['url' => 'link'],
        );

        try {
            $vista = $lector->read($datos['url']);
        } catch (UnsafeUrlException) {
            throw ValidationException::withMessages([
                'url' => 'Ese link no es de una tienda en internet.',
            ]);
        }

        // 200 y no 201: no se creó nada.
        return response()->json(['data' => $vista->toArray()]);
    }
}
