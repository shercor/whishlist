<?php

namespace App\Services\LinkPreview;

use Closure;
use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;

/**
 * Descarga una página que pegó una persona, sin dejar que el link se use para
 * mirar hacia adentro.
 *
 * El peligro tiene nombre, SSRF: si el servidor abre cualquier dirección que le
 * pasen, alguien pega http://db:3306, http://169.254.169.254 (los metadatos del
 * proveedor de la nube) o http://localhost/... y usa al servidor como puerta a
 * la red interna. Por eso:
 *
 * - Solo http y https, solo los puertos 80 y 443, y nada de usuario:clave@.
 * - **Todas** las direcciones del dominio tienen que ser públicas. Basta una
 *   interna para rechazarlo.
 * - La conexión va a la dirección que se revisó (CURLOPT_RESOLVE, en
 *   PageTransport), no a lo que el DNS conteste un instante después: si no, un
 *   dominio que primero responde una dirección pública y después 127.0.0.1 se
 *   salta la revisión (el truco se llama DNS rebinding).
 * - Las redirecciones se siguen a mano, revisando cada salto: una página
 *   pública puede redirigir a una interna.
 * - Tiempo y tamaño acotados, para que una página lenta o enorme no deje
 *   colgado a un proceso de PHP. Lo que llegó antes del corte, sirve.
 *
 * No se disfraza de navegador ni insiste si la tienda dice que no: un 403 es la
 * tienda pidiendo que no entren bots, y se respeta.
 */
class SafePageFetcher
{
    /** Los datos del producto van al principio; una página de producto pesa bastante menos. */
    public const MAX_BYTES = 3 * 1024 * 1024;

    public const MAX_REDIRECTS = 4;

    /**
     * Las páginas a las que una tienda manda a quien cree un robot. Como tramo
     * entero de la ruta: «/aspiradora-robot/» es un producto, no una trampa.
     */
    private const VERIFICACION = '~/(?:[a-z-]*verification|captcha|challenge|access-denied)(?:/|$)~i';

    /** Dice qué es y para qué viene, en vez de hacerse pasar por Chrome. */
    public const USER_AGENT = 'Mozilla/5.0 (compatible; WishlistLinkPreview/1.0; +vista previa de un link que pegó una persona)';

    public function __construct(
        private readonly HostResolver $resolver,
        private readonly PageTransport $transport,
    ) {}

    /**
     * @param  (Closure(string): bool)|null  $enough  Dice, con lo que llegó, si ya
     *                                                no hace falta seguir leyendo.
     *
     * @throws UnsafeUrlException si el link apunta a algo que no se debe abrir.
     * @throws PageUnavailableException si la página no se pudo leer.
     */
    public function fetch(string $url, ?Closure $enough = null): FetchedPage
    {
        for ($saltos = 0; ; $saltos++) {
            [$host, $puerto, $direccion] = $this->checked($url);

            $respuesta = $this->transport->get($url, $host, $puerto, $direccion, [
                'User-Agent: '.self::USER_AGENT,
                'Accept: text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
                'Accept-Language: es-CL,es;q=0.9,en;q=0.5',
            ], self::MAX_BYTES, $enough ?? fn () => false);

            if ($respuesta->status >= 300 && $respuesta->status < 400) {
                $destino = $respuesta->header('Location');
                if ($destino === '' || $saltos >= self::MAX_REDIRECTS) {
                    throw new PageUnavailableException('La página redirige demasiadas veces.');
                }
                $url = (string) UriResolver::resolve(new Uri($url), new Uri($destino));

                // Una redirección a «demuestra que no eres un robot» es un no, dicho
                // con un 200 al final. MercadoLibre lo hace así. Ni se pide.
                if (preg_match(self::VERIFICACION, (string) parse_url($url, PHP_URL_PATH))) {
                    throw new PageUnavailableException('La tienda pide verificar que no es un robot.');
                }

                continue;
            }

            if ($respuesta->status < 200 || $respuesta->status >= 300) {
                throw new PageUnavailableException("La tienda respondió {$respuesta->status}.");
            }

            $tipo = strtolower($respuesta->header('Content-Type'));
            if ($tipo !== '' && ! str_contains($tipo, 'html')) {
                throw new PageUnavailableException('El link no es una página web.');
            }

            return new FetchedPage($url, $respuesta->body, $this->charset($tipo));
        }
    }

    /**
     * Si en esa dirección hay una imagen. Pasa por las mismas revisiones que una
     * página y no la descarga: con la respuesta del servidor basta.
     */
    public function isImage(string $url): bool
    {
        try {
            [$host, $puerto, $direccion] = $this->checked($url);
            $respuesta = $this->transport->get($url, $host, $puerto, $direccion, [
                'User-Agent: '.self::USER_AGENT,
                'Accept: image/*',
            ], self::MAX_BYTES, fn () => true);
        } catch (UnsafeUrlException|PageUnavailableException) {
            return false;
        }

        return $respuesta->status === 200 && str_starts_with(strtolower($respuesta->header('Content-Type')), 'image/');
    }

    /**
     * Una dirección pública de verdad: ni la red interna, ni la máquina misma, ni
     * los rangos reservados. Una IPv4 escrita como IPv6 (::ffff:127.0.0.1) se
     * revisa como la IPv4 que es.
     */
    public static function isPublic(string $direccion): bool
    {
        if (preg_match('/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i', $direccion, $partes)) {
            $direccion = $partes[1];
        }

        return filter_var($direccion, FILTER_VALIDATE_IP, FILTER_FLAG_GLOBAL_RANGE) !== false;
    }

    /**
     * @return array{0: string, 1: int, 2: string} El host, el puerto y la dirección revisada.
     */
    private function checked(string $url): array
    {
        $partes = parse_url($url);
        $esquema = strtolower($partes['scheme'] ?? '');

        if (! in_array($esquema, ['http', 'https'], true) || empty($partes['host'])) {
            throw new UnsafeUrlException('Solo se leen links http o https.');
        }
        if (isset($partes['user']) || isset($partes['pass'])) {
            throw new UnsafeUrlException('El link trae usuario y clave.');
        }

        $puerto = $partes['port'] ?? ($esquema === 'https' ? 443 : 80);
        // Una tienda está en el 80 o el 443. Otro puerto en una dirección
        // pública suele ser un panel de administración, no un producto.
        if (! in_array($puerto, [80, 443], true)) {
            throw new UnsafeUrlException('El link usa un puerto que no es de una página web.');
        }

        $host = strtolower(trim($partes['host'], '[]'));
        $direcciones = $this->resolver->resolve($host);
        if ($direcciones === []) {
            throw new PageUnavailableException('El dominio no existe.');
        }
        foreach ($direcciones as $direccion) {
            if (! self::isPublic($direccion)) {
                throw new UnsafeUrlException('El link apunta a una dirección interna.');
            }
        }

        return [$host, $puerto, $direcciones[0]];
    }

    private function charset(string $tipo): ?string
    {
        return preg_match('/charset=["\']?([\w-]+)/', $tipo, $partes) ? $partes[1] : null;
    }
}
