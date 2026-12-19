<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Los próximos cumpleaños de tu gente (a quienes sigues y la gente de tus
 * grupos), para Regalar: quién está de cumpleaños pronto y cuándo.
 */
class BirthdayController extends Controller
{
    /** Cuántos días hacia adelante: dos meses dan tiempo de sobra para pensar un regalo. */
    public const DAYS_AHEAD = 60;

    /** Más que esto no cabe en la franja de Regalar, y no ayuda a decidir. */
    public const LIMIT = 20;

    public function index(Request $request): JsonResponse
    {
        $hoy = today();

        $cumpleanos = User::query()
            ->whereIn('id', $request->user()->circleIds())
            ->birthdayWithin($hoy, self::DAYS_AHEAD)
            ->get()
            ->map(fn (User $persona) => ['user' => $persona, 'date' => $persona->nextBirthday($hoy)])
            ->sortBy([
                fn (array $a, array $b) => $a['date'] <=> $b['date'],
                fn (array $a, array $b) => $a['user']->username <=> $b['user']->username,
            ])
            ->take(self::LIMIT)
            ->values();

        return response()->json([
            'data' => $cumpleanos->map(fn (array $item) => [
                'user' => UserResource::make($item['user'])->resolve($request),
                'birthday' => $item['user']->birthday(),
                // La fecha del próximo, con su año: la app cuenta los días según su propio hoy.
                'date' => $item['date']->toDateString(),
            ]),
        ]);
    }
}
