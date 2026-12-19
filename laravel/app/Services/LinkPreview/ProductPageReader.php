<?php

namespace App\Services\LinkPreview;

use App\Services\LinkPreview\Stores\StoreAdapters;
use Closure;
use Dom\Element;
use Dom\HTMLDocument;
use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Throwable;
use ValueError;

/**
 * El nombre, la foto y el precio de un producto a partir de su link.
 *
 * No hay un lector por tienda: casi todas publican los datos del producto en
 * formatos estándar, porque Google Shopping, WhatsApp e Instagram los necesitan
 * para sus vistas previas. Se prueban en orden y gana lo primero que aparezca:
 *
 * 1. JSON-LD de schema.org (`<script type="application/ld+json">` con un
 *    Product): lo más completo, y casi siempre trae el precio.
 * 2. Open Graph (`og:title`, `og:image`, `product:price:amount`): lo tienen
 *    casi todos, a veces sin precio.
 * 3. Microdata (`itemprop="price"`), de las tiendas más antiguas.
 * 4. El `<title>` de la página y, si no se pudo leer, el nombre que trae el link.
 *
 * Si la tienda no deja leer su página (Falabella y MercadoLibre responden 403 a
 * un servidor), queda el nombre del link y la persona completa lo demás. Para
 * algunas tiendas grandes hay una excepción (Stores/) que consigue algo más por
 * otra puerta, como la foto desde su servidor de imágenes.
 */
class ProductPageReader
{
    /** Lo mismo pegado dos veces no vuelve a molestar a la tienda. */
    private const CACHE_HORAS = 6;

    public function __construct(
        private readonly SafePageFetcher $fetcher,
        private readonly StoreAdapters $tiendas,
    ) {}

    /**
     * @throws UnsafeUrlException si el link apunta a algo que no se debe abrir.
     */
    public function read(string $url): LinkPreview
    {
        $url = ProductLink::clean($url);

        $datos = Cache::remember(
            'link-preview:'.sha1($url),
            now()->addHours(self::CACHE_HORAS),
            fn () => $this->readUncached($url)->toArray(),
        );

        return LinkPreview::fromArray($datos);
    }

    private function readUncached(string $url): LinkPreview
    {
        $tienda = $this->tiendas->for($url);
        $datos = ['name' => null, 'image' => null, 'price' => null, 'currency' => null];
        $leida = false;

        if (! $tienda?->blocksPages()) {
            try {
                $pagina = $this->fetcher->fetch($url, self::productScriptArrived());
                $datos = $this->parse($pagina->html, $pagina->url, $pagina->charset);
                // Leída es que dijo algo del producto. Una página que respondió
                // pero no trae nada (una de verificación, la portada) no cuenta.
                $leida = array_filter($datos, fn ($valor) => $valor !== null) !== [];
            } catch (PageUnavailableException) {
                // Sin página: queda lo que diga la excepción de la tienda y el link.
            }
        }

        if ($tienda !== null) {
            try {
                // Solo llena lo que falta: si se pudo leer la página, manda ella.
                foreach ($tienda->facts($url) as $campo => $valor) {
                    $datos[$campo] ??= $valor;
                }
            } catch (Throwable $error) {
                // Una excepción rota no le cuesta nada a quien pegó el link, pero
                // queda en el registro para saber que hay que arreglarla.
                report($error);
            }
        }

        return new LinkPreview(
            url: $url,
            name: $datos['name'] ?? ProductLink::nameFromUrl($url),
            imageUrl: $datos['image'],
            price: $datos['price'],
            currency: $datos['price'] === null ? null : $datos['currency'],
            pageRead: $leida,
        );
    }

    /**
     * Para dejar de leer apenas llega el JSON-LD con el Product: es lo primero
     * que se busca, así que lo que venga después no cambia nada. En paris.cl
     * llega a los 840 KB de una página de 2 MB.
     *
     * Recuerda hasta dónde miró, para no revisar todo de nuevo con cada trozo.
     *
     * @return Closure(string): bool
     */
    public static function productScriptArrived(): Closure
    {
        $desde = 0;

        return function (string $html) use (&$desde): bool {
            while (($inicio = stripos($html, 'application/ld+json', $desde)) !== false) {
                $fin = stripos($html, '</script>', $inicio);
                if ($fin === false) {
                    // Todavía está llegando: con el próximo trozo se mira desde aquí.
                    return false;
                }
                $desde = $fin;
                if (preg_match('~"@type"\s*:\s*(?:\[[^\]]*)?"(?:https?://schema\.org/)?Product"~', substr($html, $inicio, $fin - $inicio))) {
                    return true;
                }
            }

            return false;
        };
    }

    /**
     * @return array{name: ?string, image: ?string, price: ?float, currency: ?string}
     */
    public function parse(string $html, string $pageUrl, ?string $charset = null): array
    {
        $documento = $this->document($html, $charset);
        $producto = $this->productFromJsonLd($documento, $pageUrl);
        $meta = $this->metaTags($documento);

        $nombre = self::text($producto['name'] ?? null);
        if ($nombre === null) {
            $titulo = $meta['og:title'] ?? $meta['twitter:title'] ?? $documento->querySelector('title')?->textContent;
            $nombre = self::cleanTitle(self::text($titulo), $meta['og:site_name'] ?? null, $pageUrl);
            // «Mercado Libre» a secas no es un producto: es la tienda hablando de
            // sí misma (su portada, su página de verificación). Mejor el link.
            if ($nombre !== null && self::isOnlySiteName($nombre, $meta['og:site_name'] ?? null, $pageUrl)) {
                $nombre = null;
            }
        }

        $imagen = $this->firstImage($producto['image'] ?? null)
            ?? $meta['og:image:secure_url'] ?? $meta['og:image'] ?? $meta['twitter:image'] ?? null;

        [$precio, $moneda] = $this->offerPrice($producto['offers'] ?? $producto['hasVariant'][0]['offers'] ?? null);
        if ($precio === null) {
            $precio = self::parsePrice($meta['product:price:amount'] ?? $meta['og:price:amount'] ?? $meta['price'] ?? null);
            $moneda = $meta['product:price:currency'] ?? $meta['og:price:currency'] ?? $meta['pricecurrency'] ?? null;
        }
        if ($precio === null) {
            [$precio, $moneda] = $this->microdataPrice($documento);
        }

        return [
            'name' => $nombre === null ? null : self::shorten($nombre),
            'image' => self::absolute($imagen, $pageUrl),
            'price' => $precio,
            'currency' => $precio === null ? null : self::currency($moneda),
        ];
    }

    private function document(string $html, ?string $charset): HTMLDocument
    {
        try {
            return HTMLDocument::createFromString($html, LIBXML_NOERROR, $charset);
        } catch (ValueError) {
            // Un charset que no existe: que el parser lo adivine.
            return HTMLDocument::createFromString($html, LIBXML_NOERROR);
        }
    }

    // --- JSON-LD ---------------------------------------------------------------

    /**
     * El producto de la página, o vacío.
     *
     * Muchas tiendas publican un ProductGroup (el modelo) y un Product por
     * variante (cada color o talla, con su foto, su precio y su link), como
     * decathlon.cl. El grupo casi nunca trae foto ni precio: se elige la variante
     * cuyo link es el que se pegó, o si no, la primera que tenga algo, y lo que
     * le falte se toma del grupo.
     *
     * @return array<string, mixed>
     */
    private function productFromJsonLd(HTMLDocument $documento, string $pageUrl): array
    {
        $productos = [];
        foreach ($documento->querySelectorAll('script[type="application/ld+json"]') as $script) {
            // Hay tiendas que dejan saltos de línea dentro de los textos, y eso
            // no es JSON válido. Como espacios, sí.
            $json = preg_replace('/[\x00-\x1F]+/', ' ', trim($script->textContent));
            try {
                $datos = json_decode($json, true, 64, JSON_THROW_ON_ERROR);
            } catch (Throwable) {
                continue;
            }
            if (is_array($datos)) {
                $this->collectProducts($datos, $productos);
            }
        }

        if ($productos === []) {
            return [];
        }

        $ruta = rtrim((string) parse_url($pageUrl, PHP_URL_PATH), '/');
        $tieneAlgo = fn (array $producto) => isset($producto['offers']) || isset($producto['image']);
        $elegido = collect($productos)->first(function (array $producto) use ($ruta) {
            $oferta = $producto['offers'] ?? [];
            $link = is_array($oferta) ? ($oferta['url'] ?? $oferta[0]['url'] ?? null) : null;
            $link ??= $producto['url'] ?? null;

            return is_string($link) && $ruta !== '' && rtrim((string) parse_url($link, PHP_URL_PATH), '/') === $ruta;
        }) ?? collect($productos)->first($tieneAlgo) ?? $productos[0];

        // Lo que le falte a la variante, del primero (casi siempre el grupo).
        return $elegido + $productos[0];
    }

    /**
     * Junta los productos de un JSON-LD, también dentro de @graph, del
     * mainEntity o de las variantes de un grupo, pero no los de una lista: en la
     * página de una categoría, esos no son el producto que se pegó.
     *
     * @param  array<mixed>  $nodo
     * @param  list<array<string, mixed>>  $productos
     */
    private function collectProducts(array $nodo, array &$productos, int $profundidad = 0): void
    {
        if ($profundidad > 6) {
            return;
        }

        $tipos = array_map(
            // «http://schema.org/Product» también es un Product.
            fn ($tipo) => is_string($tipo) ? preg_replace('~^.*[/#:]~', '', $tipo) : '',
            (array) ($nodo['@type'] ?? []),
        );
        if (array_intersect($tipos, ['Product', 'ProductGroup', 'IndividualProduct', 'ProductModel'])) {
            $productos[] = $nodo;
        }

        foreach ($nodo as $clave => $valor) {
            if ($clave !== 'itemListElement' && is_array($valor)) {
                $this->collectProducts($valor, $productos, $profundidad + 1);
            }
        }
    }

    /** La imagen puede venir como texto, como lista o como un ImageObject. */
    private function firstImage(mixed $imagen): ?string
    {
        if (is_string($imagen)) {
            return trim($imagen) ?: null;
        }
        if (! is_array($imagen)) {
            return null;
        }
        if (array_is_list($imagen)) {
            return $this->firstImage($imagen[0] ?? null);
        }

        return $this->firstImage($imagen['url'] ?? $imagen['contentUrl'] ?? null);
    }

    /**
     * Una oferta, una lista de ofertas o un AggregateOffer (desde lowPrice).
     *
     * @return array{0: ?float, 1: mixed}
     */
    private function offerPrice(mixed $oferta): array
    {
        if (! is_array($oferta)) {
            return [null, null];
        }
        if (array_is_list($oferta)) {
            foreach ($oferta as $una) {
                [$precio, $moneda] = $this->offerPrice($una);
                if ($precio !== null) {
                    return [$precio, $moneda];
                }
            }

            return [null, null];
        }

        $especificacion = $oferta['priceSpecification'] ?? [];
        if (is_array($especificacion) && array_is_list($especificacion)) {
            $especificacion = $especificacion[0] ?? [];
        }
        $especificacion = is_array($especificacion) ? $especificacion : [];

        $precio = self::parsePrice($oferta['price'] ?? $oferta['lowPrice'] ?? $especificacion['price'] ?? null);

        return [$precio, $oferta['priceCurrency'] ?? $especificacion['priceCurrency'] ?? null];
    }

    // --- Open Graph y microdata ------------------------------------------------

    /**
     * Las etiquetas meta por nombre, en minúsculas. Gana la primera de cada una.
     *
     * @return array<string, string>
     */
    private function metaTags(HTMLDocument $documento): array
    {
        $etiquetas = [];
        foreach ($documento->querySelectorAll('meta[content]') as $meta) {
            $clave = strtolower(trim($meta->getAttribute('property') ?? $meta->getAttribute('name') ?? $meta->getAttribute('itemprop') ?? ''));
            $valor = trim($meta->getAttribute('content') ?? '');
            if ($clave !== '' && $valor !== '' && ! isset($etiquetas[$clave])) {
                $etiquetas[$clave] = $valor;
            }
        }

        return $etiquetas;
    }

    /**
     * @return array{0: ?float, 1: ?string}
     */
    private function microdataPrice(HTMLDocument $documento): array
    {
        $valor = fn (?Element $elemento) => $elemento === null
            ? null
            : ($elemento->getAttribute('content') ?? $elemento->textContent);

        $precio = self::parsePrice($valor($documento->querySelector('[itemprop="price"]')));

        return [$precio, $precio === null ? null : $valor($documento->querySelector('[itemprop="priceCurrency"]'))];
    }

    // --- Limpieza --------------------------------------------------------------

    /**
     * Un precio escrito de cualquier forma: 629900, «629.900», «$ 629.900»,
     * «30234.00», «1.234,56». El punto o la coma son decimales solo si aparecen
     * una vez y con una o dos cifras detrás; si no, separan miles, como en Chile.
     */
    public static function parsePrice(mixed $valor): ?float
    {
        if (is_int($valor) || is_float($valor)) {
            $numero = (float) $valor;
        } elseif (is_string($valor)) {
            $limpio = preg_replace('/[^\d.,]/', '', $valor);
            $punto = strrpos($limpio, '.');
            $coma = strrpos($limpio, ',');

            if ($punto !== false && $coma !== false) {
                $decimal = $punto > $coma ? '.' : ',';
            } elseif ($punto !== false || $coma !== false) {
                $separador = $punto !== false ? '.' : ',';
                $decimal = substr_count($limpio, $separador) === 1
                    && preg_match('/['.$separador.']\d{1,2}$/', $limpio) ? $separador : null;
            } else {
                $decimal = null;
            }

            if ($decimal === null) {
                $limpio = str_replace(['.', ','], '', $limpio);
            } else {
                $limpio = str_replace($decimal === '.' ? ',' : '.', '', $limpio);
                $limpio = str_replace($decimal, '.', $limpio);
            }

            if (! is_numeric($limpio)) {
                return null;
            }
            $numero = (float) $limpio;
        } else {
            return null;
        }

        // El mismo tope que acepta el formulario.
        return $numero > 0 && $numero <= 99999999 ? round($numero, 2) : null;
    }

    /**
     * Quita el nombre de la tienda del final del título.
     *
     * «Producto | Tienda»: la barra casi nunca es parte del nombre de un
     * producto, así que se corta lo que venga detrás si es corto. «Producto -
     * Tienda»: el guion sí aparece en nombres (2-Reprobed), así que solo se corta
     * si lo de atrás se parece al nombre del sitio.
     */
    public static function cleanTitle(?string $titulo, ?string $sitio, string $pageUrl): ?string
    {
        if ($titulo === null) {
            return null;
        }

        for ($i = 0; $i < 2 && preg_match('/^(.{3,}?)\s*\|\s*([^|]{1,40})$/u', $titulo, $partes); $i++) {
            $titulo = $partes[1];
        }

        if (preg_match('/^(.{3,}?)\s+[-–—]\s+([^-–—]{1,60})$/u', $titulo, $partes)
            && self::looksLikeSite($partes[2], $sitio, $pageUrl)) {
            $titulo = $partes[1];
        }

        return self::text($titulo);
    }

    /**
     * Si el título es solo el nombre de la tienda, con su país como mucho:
     * «Mercado Libre», «Mercado Libre Chile». Que lo contenga no basta: «Taza
     * Todojuegos edición limitada» sí es un producto.
     */
    private static function isOnlySiteName(string $titulo, ?string $sitio, string $pageUrl): bool
    {
        $comparable = fn (?string $texto) => preg_replace('/[^a-z0-9]/', '', strtolower(Str::ascii((string) $texto)));
        $titulo = preg_replace('/(chile|cl)$/', '', $comparable($titulo));

        return $titulo !== '' && ($titulo === self::domainLabel($pageUrl) || $titulo === $comparable($sitio));
    }

    /** De www.todojuegos.cl, «todojuegos»: la etiqueta más larga sin contar el final. */
    private static function domainLabel(string $pageUrl): string
    {
        $etiquetas = explode('.', strtolower((string) parse_url($pageUrl, PHP_URL_HOST)));
        array_pop($etiquetas);

        $etiqueta = (string) collect($etiquetas)->reject(fn ($etiqueta) => $etiqueta === 'www')->sortByDesc(fn ($etiqueta) => strlen($etiqueta))->first();

        return preg_replace('/[^a-z0-9]/', '', $etiqueta);
    }

    private static function looksLikeSite(string $cola, ?string $sitio, string $pageUrl): bool
    {
        $comparable = fn (?string $texto) => preg_replace('/[^a-z0-9]/', '', strtolower((string) $texto));
        $cola = $comparable($cola);
        if ($cola === '') {
            return false;
        }

        $dominio = self::domainLabel($pageUrl);
        $sitio = $comparable($sitio);

        return ($dominio !== '' && str_contains($cola, $dominio))
            || ($sitio !== '' && (str_contains($cola, $sitio) || str_contains($sitio, $cola)));
    }

    /** Sin entidades, sin espacios de más, y null si queda vacío. */
    private static function text(mixed $texto): ?string
    {
        if (! is_string($texto)) {
            return null;
        }
        $texto = html_entity_decode($texto, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $texto = trim(preg_replace('/\s+/u', ' ', $texto));

        return $texto === '' ? null : $texto;
    }

    /** Los 200 caracteres que acepta el nombre, cortando en un espacio. */
    private static function shorten(string $nombre): string
    {
        if (mb_strlen($nombre) <= 200) {
            return $nombre;
        }
        $corto = mb_substr($nombre, 0, 200);
        $espacio = mb_strrpos($corto, ' ');

        return rtrim($espacio > 100 ? mb_substr($corto, 0, $espacio) : $corto, ' ,;:-');
    }

    /** Una dirección completa, http o https, que quepa en la columna. */
    private static function absolute(?string $direccion, string $pageUrl): ?string
    {
        if ($direccion === null || $direccion === '') {
            return null;
        }

        try {
            $completa = (string) UriResolver::resolve(new Uri($pageUrl), new Uri($direccion));
        } catch (Throwable) {
            return null;
        }

        $esquema = strtolower((string) parse_url($completa, PHP_URL_SCHEME));

        return in_array($esquema, ['http', 'https'], true) && strlen($completa) <= 2048 ? $completa : null;
    }

    private static function currency(mixed $moneda): ?string
    {
        $moneda = is_string($moneda) ? strtoupper(trim($moneda)) : '';

        return preg_match('/^[A-Z]{3}$/', $moneda) ? $moneda : null;
    }
}
