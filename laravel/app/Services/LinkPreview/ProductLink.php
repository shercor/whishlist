<?php

namespace App\Services\LinkPreview;

/**
 * Lo que se saca del link mismo, sin abrir la página.
 *
 * Sirve siempre, también con las tiendas que no dejan leer su página: muchas
 * escriben el nombre del producto en la dirección
 * (/product/16534954/consola-nintendo-switch-2/...).
 */
final class ProductLink
{
    /**
     * Parámetros que solo cuentan de dónde vino la visita: el anuncio de Google,
     * el de Facebook, la campaña. No se guardan: ensucian el link y comparten el
     * rastro publicitario de quien lo pegó.
     */
    private const RASTREO = [
        'gclid', 'gclsrc', 'gbraid', 'wbraid', 'dclid', 'srsltid', 'fbclid', 'msclkid',
        'yclid', 'ttclid', 'twclid', 'igshid', 'mc_cid', 'mc_eid', '_ga', '_gl', 's_kwcid', 'ef_id',
    ];

    private const PREFIJOS_RASTREO = ['utm_', 'gad_'];

    /** Palabras que van en minúscula al poner mayúsculas a un nombre, salvo al inicio. */
    private const MENORES = [
        'a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'la', 'las', 'los', 'o', 'para', 'por',
        'sin', 'u', 'y', 'and', 'for', 'of', 'the', 'with',
    ];

    /**
     * El link sin los parámetros de rastreo.
     *
     * Quita solo los conocidos y deja el resto tal como venía: hay parámetros que
     * sí importan, como country=cl (el precio en pesos) o el que elige la variante.
     */
    public static function clean(string $url): string
    {
        $url = trim($url);
        $consulta = parse_url($url, PHP_URL_QUERY);
        if (! is_string($consulta) || $consulta === '') {
            return $url;
        }

        $quedan = array_filter(explode('&', $consulta), function (string $par) {
            $clave = strtolower(urldecode(explode('=', $par, 2)[0]));
            if ($clave === '' || in_array($clave, self::RASTREO, true)) {
                return false;
            }
            foreach (self::PREFIJOS_RASTREO as $prefijo) {
                if (str_starts_with($clave, $prefijo)) {
                    return false;
                }
            }

            return true;
        });

        $inicio = strpos($url, '?');
        $fin = strpos($url, '#', $inicio);
        $fragmento = $fin === false ? '' : substr($url, $fin);

        return substr($url, 0, $inicio).($quedan ? '?'.implode('&', $quedan) : '').$fragmento;
    }

    /**
     * El nombre del producto según la dirección, o null si no lo trae.
     *
     * Toma el tramo de la ruta con más letras que tenga al menos dos palabras:
     * los ids (16534954), los países (falabella-cl) y las categorías cortas
     * pierden contra el nombre del producto. Es una pista para cuando no se puede
     * leer la página, no la última palabra: la persona lo corrige en el formulario.
     */
    public static function nameFromUrl(string $url): ?string
    {
        $ruta = parse_url($url, PHP_URL_PATH);
        if (! is_string($ruta)) {
            return null;
        }

        $mejor = null;
        $masLetras = 0;
        foreach (explode('/', $ruta) as $tramo) {
            $tramo = rawurldecode($tramo);
            $tramo = preg_replace('/\.(html?|php|aspx?|jsp)$/i', '', $tramo);
            // MercadoLibre pega su código al nombre y le cuelga un _JM al final:
            // /MLC-1234567890-audifonos-sony-_JM.
            $tramo = preg_replace(['/^[A-Z]{3}-?\d{5,}-/', '/[-_]+JM$/'], '', $tramo);

            $palabras = preg_split('/[-_+\s]+/u', $tramo, -1, PREG_SPLIT_NO_EMPTY) ?: [];
            // El código de producto pegado al principio o al final del nombre
            // (paris.cl/nintendo-switch-2-...-bundle-142730999.html) no es parte de él.
            while ($palabras && preg_match('/^\d{6,}$/', end($palabras))) {
                array_pop($palabras);
            }
            while ($palabras && preg_match('/^\d{6,}$/', $palabras[0])) {
                array_shift($palabras);
            }
            $conLetras = array_filter($palabras, fn (string $palabra) => preg_match('/\p{L}{2,}/u', $palabra) === 1);
            if (count($conLetras) < 2) {
                continue;
            }

            $letras = mb_strlen(preg_replace('/\P{L}/u', '', $tramo));
            if ($letras > $masLetras) {
                $masLetras = $letras;
                $mejor = $palabras;
            }
        }

        if ($mejor === null) {
            return null;
        }

        $nombre = trim(implode(' ', $mejor), ' -_.,;:');

        // Un slug en minúsculas se lee mejor con mayúsculas. Si la tienda ya las
        // puso (Consola-Nintendo-Switch-2), se respetan.
        if (mb_strtolower($nombre) === $nombre) {
            $nombre = self::titleCase($nombre);
        }

        return mb_substr($nombre, 0, 200);
    }

    private static function titleCase(string $texto): string
    {
        $palabras = explode(' ', $texto);

        return implode(' ', array_map(
            fn (string $palabra, int $i) => match (true) {
                $i > 0 && in_array($palabra, self::MENORES, true) => $palabra,
                // Los modelos cortos con letras y números van en mayúsculas: PS5, 4K, X3.
                mb_strlen($palabra) <= 4 && preg_match('/\d/', $palabra) && preg_match('/\p{L}/u', $palabra) => mb_strtoupper($palabra),
                default => mb_strtoupper(mb_substr($palabra, 0, 1)).mb_substr($palabra, 1),
            },
            $palabras,
            array_keys($palabras),
        ));
    }
}
