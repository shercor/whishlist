<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\Tastes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Mis gustos, para que acierten con mi regalo. Se leen y se guardan enteros.
 */
class TasteController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json(['data' => Tastes::of($request->user())]);
    }

    public function update(Request $request): JsonResponse
    {
        $datos = $request->validate(Tastes::rules(), Tastes::messages(), Tastes::attributes());

        Tastes::save($request->user(), $datos);

        return response()->json(['data' => Tastes::of($request->user())]);
    }
}
