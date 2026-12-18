<?php

namespace App\Services\LinkPreview\Stores;

use Illuminate\Contracts\Container\Container;

/**
 * Las tiendas con excepción. Se suman según lo que la gente pegue de verdad:
 * una tienda grande que no deja leer su página y que tenga otra puerta abierta
 * (un servidor de fotos público, una API oficial).
 *
 * Para sumar una: su clase aquí, y sus pruebas en ApiLinkPreviewTest.
 */
class StoreAdapters
{
    /** @var list<class-string<StoreAdapter>> */
    private const TIENDAS = [
        FalabellaAdapter::class,
    ];

    public function __construct(private readonly Container $app) {}

    public function for(string $url): ?StoreAdapter
    {
        foreach (self::TIENDAS as $clase) {
            $tienda = $this->app->make($clase);
            if ($tienda->matches($url)) {
                return $tienda;
            }
        }

        return null;
    }
}
