<?php

namespace App\Services\LinkPreview\Stores;

/**
 * La excepción de una tienda: lo que se puede saber de su producto sin leer su
 * página, para las que no dejan leerla.
 *
 * Una excepción solo completa lo que la lectura genérica no encontró, y si se
 * rompe (la tienda cambió algo), no pasa nada: el formulario queda como sin ella.
 */
interface StoreAdapter
{
    /** Si el link es de esta tienda. */
    public function matches(string $url): bool;

    /**
     * Si la tienda no deja leer sus páginas a un servidor. Entonces ni se le
     * pide: ya dijo que no, y preguntarle con cada link sería insistir.
     */
    public function blocksPages(): bool;

    /**
     * @return array{name?: string, image?: string, price?: float, currency?: string}
     */
    public function facts(string $url): array;
}
