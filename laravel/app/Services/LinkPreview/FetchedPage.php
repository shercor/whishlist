<?php

namespace App\Services\LinkPreview;

/**
 * Una página ya descargada.
 */
final readonly class FetchedPage
{
    /**
     * @param  string  $url  Donde terminó, después de las redirecciones: las
     *                       direcciones relativas de la página se resuelven contra esta.
     * @param  string|null  $charset  El que dijo el servidor, si dijo alguno.
     */
    public function __construct(
        public string $url,
        public string $html,
        public ?string $charset = null,
    ) {}
}
