<?php

namespace App\Services\LinkPreview;

/**
 * Lo que respondió el servidor de la tienda, tal cual.
 */
final readonly class TransportResponse
{
    /**
     * @param  array<string, string>  $headers  Por nombre en minúsculas.
     * @param  string  $body  Puede venir cortado: hasta donde hizo falta leer.
     */
    public function __construct(
        public int $status,
        public array $headers,
        public string $body,
    ) {}

    public function header(string $nombre): string
    {
        return $this->headers[strtolower($nombre)] ?? '';
    }
}
