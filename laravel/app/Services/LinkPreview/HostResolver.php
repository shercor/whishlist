<?php

namespace App\Services\LinkPreview;

/**
 * A qué direcciones apunta un nombre de dominio.
 *
 * Va aparte para poder reemplazarlo en los tests: el lector de páginas decide
 * si se conecta o no mirando estas direcciones, y un test no debe depender del
 * DNS de verdad.
 */
class HostResolver
{
    /**
     * @return list<string>
     */
    public function resolve(string $host): array
    {
        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            return [$host];
        }

        // gethostbynamel mira también /etc/hosts, que es donde vive «localhost».
        // dns_get_record suma las IPv6, que la otra no trae.
        $direcciones = gethostbynamel($host) ?: [];
        foreach (@dns_get_record($host, DNS_AAAA) ?: [] as $registro) {
            if (isset($registro['ipv6'])) {
                $direcciones[] = $registro['ipv6'];
            }
        }

        return array_values(array_unique($direcciones));
    }
}
