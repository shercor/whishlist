<?php

namespace App\Http\Requests;

/**
 * El texto de un buscador (`q`), igual en todos: el del catálogo, el de listas y el
 * de personas.
 *
 * No se guarda, pero igual llega a la base: sin un máximo, un texto enorme la
 * haría trabajar de más en cada búsqueda.
 */
final class SearchTerm
{
    public const MAX = 100;

    /**
     * @return array<string, array<int, string>>
     */
    public static function rules(): array
    {
        return ['q' => ['nullable', 'string', 'max:'.self::MAX]];
    }

    /**
     * @return array<string, string>
     */
    public static function attributes(): array
    {
        return ['q' => 'búsqueda'];
    }
}
