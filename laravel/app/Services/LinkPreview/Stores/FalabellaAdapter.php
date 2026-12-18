<?php

namespace App\Services\LinkPreview\Stores;

use App\Services\LinkPreview\SafePageFetcher;

/**
 * Falabella: sus páginas responden 403 a los servidores (Akamai), pero sus fotos
 * están en un servidor aparte, abierto, porque las usan los navegadores, Google
 * Shopping, WhatsApp y sus propios correos. Y la dirección de la foto se arma con
 * el número que trae el link:
 *
 *   falabella.com/falabella-cl/product/158464183/consola-nintendo-switch-2/158464184
 *   → media.falabella.com/falabellaCL/158464184/w=800,h=800,fit=pad
 *
 * Esa forma no está documentada: si un día cambia, la foto deja de llegar y nada
 * más. El precio no se puede saber así; solo está en la página.
 */
class FalabellaAdapter implements StoreAdapter
{
    /**
     * Cómo nombra Falabella la primera foto. El número solo sirvió con todos los
     * productos probados; con _1 o _01, solo con algunos, y quedan por si acaso.
     */
    private const SUFIJOS = ['', '_1', '_01'];

    public function __construct(private readonly SafePageFetcher $fetcher) {}

    public function matches(string $url): bool
    {
        return preg_match('~^https?://(www\.)?falabella\.com/falabella-cl/product/\d+~i', $url) === 1;
    }

    public function blocksPages(): bool
    {
        return true;
    }

    public function facts(string $url): array
    {
        // /product/{producto}/{nombre}/{variante}: la foto va con el número de la
        // variante, y si el link no lo trae, con el del producto.
        preg_match('~/product/(\d+)(?:/[^/]+/(\d+))?~', (string) parse_url($url, PHP_URL_PATH), $numeros);
        $candidatos = array_unique(array_filter([$numeros[2] ?? null, $numeros[1] ?? null]));

        foreach ($candidatos as $numero) {
            foreach (self::SUFIJOS as $sufijo) {
                $foto = "https://media.falabella.com/falabellaCL/{$numero}{$sufijo}/w=800,h=800,fit=pad";
                if ($this->fetcher->isImage($foto)) {
                    return ['image' => $foto];
                }
            }
        }

        return [];
    }
}
