<?php

namespace App\Support;

use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Models\User;
use Illuminate\Validation\Rule;

/**
 * Los gustos de alguien, para que quien le regala acierte: tallas, colores, si
 * prefiere cosas o experiencias, lo que le encanta, lo que mejor no, alergias o
 * dieta, tiendas y sus categorías favoritas del catálogo.
 *
 * Todo es opcional y se guarda entero de una vez (PUT /me/tastes). Lo ve quien
 * ve su perfil entero, como el cumpleaños.
 */
final class Tastes
{
    /** Tallas de polera o camisa: las de toda la vida, para elegir con un toque. */
    public const TOP_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

    /** Los colores que se pueden elegir. La app les pone nombre y muestra. */
    public const COLORS = [
        'negro', 'blanco', 'gris', 'beige', 'cafe', 'rojo', 'rosado', 'morado',
        'azul', 'celeste', 'verde', 'amarillo', 'naranjo', 'dorado', 'plateado',
    ];

    public const MAX_COLORS = 5;

    /** Qué prefiere recibir. */
    public const PREFERS = ['cosas', 'experiencias', 'ambas'];

    /** Los textos libres y su largo máximo. */
    public const TEXTS = ['loves' => 300, 'avoid' => 300, 'diet' => 150, 'stores' => 150];

    /** Las tallas que se escriben (pantalón, zapatos, anillo): «42», «38,5», «M». */
    public const WRITTEN_SIZES = ['bottom', 'shoes', 'ring'];

    /**
     * @return array<string, mixed>
     */
    public static function rules(): array
    {
        $reglas = [
            'sizes' => ['sometimes', 'nullable', 'array:top,bottom,shoes,ring'],
            'sizes.top' => ['nullable', Rule::in(self::TOP_SIZES)],
            'colors' => ['sometimes', 'nullable', 'array', 'max:'.self::MAX_COLORS],
            'colors.*' => ['string', 'distinct', Rule::in(self::COLORS)],
            'prefers' => ['sometimes', 'nullable', Rule::in(self::PREFERS)],
            'category_ids' => ['sometimes', 'nullable', 'array'],
            'category_ids.*' => ['integer', 'distinct', Rule::exists(Category::class, 'id')->where('active', true)],
        ];

        foreach (self::WRITTEN_SIZES as $talla) {
            $reglas["sizes.{$talla}"] = ['nullable', 'string', 'max:10'];
        }

        foreach (self::TEXTS as $campo => $largo) {
            $reglas[$campo] = ['sometimes', 'nullable', 'string', "max:{$largo}"];
        }

        return $reglas;
    }

    /**
     * @return array<string, string>
     */
    public static function messages(): array
    {
        return [
            'colors.max' => 'Elige hasta '.self::MAX_COLORS.' colores.',
            'sizes.*.max' => 'Una talla va en pocas letras: 42, 38,5 o M.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function attributes(): array
    {
        return [
            'sizes.top' => 'talla de polera',
            'sizes.bottom' => 'talla de pantalón',
            'sizes.shoes' => 'talla de zapatos',
            'sizes.ring' => 'talla de anillo',
            'loves' => 'lo que te encanta',
            'avoid' => 'lo que mejor no te regalen',
            'diet' => 'alergias o dieta',
            'stores' => 'tiendas favoritas',
            'category_ids.*' => 'categoría',
        ];
    }

    /**
     * Guarda los gustos validados, enteros: lo que no viene queda vacío.
     *
     * @param  array<string, mixed>  $datos
     */
    public static function save(User $user, array $datos): void
    {
        $limpio = fn (mixed $texto): ?string => is_string($texto) && trim($texto) !== '' ? trim($texto) : null;

        $tallas = ['top' => $datos['sizes']['top'] ?? null];
        foreach (self::WRITTEN_SIZES as $talla) {
            $tallas[$talla] = $limpio($datos['sizes'][$talla] ?? null);
        }

        $gustos = [
            'sizes' => $tallas,
            'colors' => array_values($datos['colors'] ?? []),
            'prefers' => $datos['prefers'] ?? null,
        ];
        foreach (array_keys(self::TEXTS) as $campo) {
            $gustos[$campo] = $limpio($datos[$campo] ?? null);
        }

        $user->forceFill(['tastes' => $gustos])->save();
        $user->favoriteCategories()->sync($datos['category_ids'] ?? []);
    }

    /**
     * Los gustos como viajan en json, con todas sus claves aunque estén vacías.
     *
     * @return array<string, mixed>
     */
    public static function of(User $user): array
    {
        $gustos = $user->tastes ?? [];
        $tallas = $gustos['sizes'] ?? [];

        return [
            'sizes' => [
                'top' => $tallas['top'] ?? null,
                'bottom' => $tallas['bottom'] ?? null,
                'shoes' => $tallas['shoes'] ?? null,
                'ring' => $tallas['ring'] ?? null,
            ],
            'colors' => $gustos['colors'] ?? [],
            'prefers' => $gustos['prefers'] ?? null,
            'loves' => $gustos['loves'] ?? null,
            'avoid' => $gustos['avoid'] ?? null,
            'diet' => $gustos['diet'] ?? null,
            'stores' => $gustos['stores'] ?? null,
            'categories' => CategoryResource::collection(
                $user->favoriteCategories()->active()->orderBy('name')->get()
            )->resolve(),
        ];
    }

    /**
     * Los gustos para su perfil: null si no llenó nada, para que no se vea una
     * tarjeta vacía.
     *
     * @return array<string, mixed>|null
     */
    public static function forProfile(User $user): ?array
    {
        $gustos = self::of($user);
        $algo = array_filter([
            ...array_values($gustos['sizes']),
            $gustos['colors'],
            $gustos['prefers'],
            ...array_map(fn (string $campo) => $gustos[$campo], array_keys(self::TEXTS)),
            $gustos['categories'],
        ]);

        return $algo === [] ? null : $gustos;
    }
}
