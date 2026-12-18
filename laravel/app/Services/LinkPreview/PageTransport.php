<?php

namespace App\Services\LinkPreview;

use CurlHandle;

/**
 * Un GET a una dirección que SafePageFetcher ya revisó, con curl a mano.
 *
 * A mano y no con el cliente Http de Laravel por dos cosas que ese cliente no
 * garantiza:
 *
 * - **Conectarse a la IP revisada** (CURLOPT_RESOLVE). Con el cliente Http,
 *   pedir la respuesta en `stream` hace que Guzzle cambie curl por los streams
 *   de PHP e ignore en silencio las opciones de curl: la revisión de la IP
 *   quedaba sin efecto. Aquí es curl siempre.
 * - **Dejar de leer cuando ya alcanza**, y quedarse con lo que llegó si se
 *   acaba el tiempo. Hay páginas de producto de 2 MB que tardan 9 segundos
 *   (paris.cl), y lo que sirve llega mucho antes.
 */
class PageTransport
{
    public const CONNECT_TIMEOUT = 3;

    /** Hasta aquí se espera; lo que haya llegado para entonces, sirve. */
    public const TIMEOUT = 10;

    /**
     * @param  list<string>  $headers  Como «Nombre: valor».
     * @param  callable(string): bool  $enough  Dice, con lo que llegó, si ya no hace falta seguir leyendo.
     *
     * @throws PageUnavailableException si no se pudo conectar o no llegó nada.
     */
    public function get(string $url, string $host, int $port, string $ip, array $headers, int $maxBytes, callable $enough): TransportResponse
    {
        $estado = 0;
        $cabeceras = [];
        $cuerpo = '';
        $cortado = false;

        $curl = curl_init($url);
        curl_setopt_array($curl, [
            // curl pide la IPv6 entre corchetes.
            CURLOPT_RESOLVE => ["{$host}:{$port}:".(str_contains($ip, ':') ? "[{$ip}]" : $ip)],
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => self::CONNECT_TIMEOUT,
            CURLOPT_TIMEOUT => self::TIMEOUT,
            // Vacío: acepta gzip, brotli y demás, y curl lo entrega descomprimido.
            CURLOPT_ENCODING => '',
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_HEADERFUNCTION => function (CurlHandle $curl, string $linea) use (&$estado, &$cabeceras) {
                // Una línea de estado nueva (después de un 100 Continue) empieza de cero.
                if (preg_match('~^HTTP/\S+\s+(\d{3})~', $linea, $partes)) {
                    $estado = (int) $partes[1];
                    $cabeceras = [];
                } elseif (str_contains($linea, ':')) {
                    [$nombre, $valor] = explode(':', $linea, 2);
                    $cabeceras[strtolower(trim($nombre))] = trim($valor);
                }

                return strlen($linea);
            },
            CURLOPT_WRITEFUNCTION => function (CurlHandle $curl, string $trozo) use (&$cuerpo, &$cortado, &$cabeceras, $maxBytes, $enough) {
                $cuerpo .= $trozo;
                // Lo que no es una página no se lee: un PDF de 50 MB no tiene nada que sirva.
                $tipo = strtolower($cabeceras['content-type'] ?? '');
                if (($tipo !== '' && ! str_contains($tipo, 'html')) || strlen($cuerpo) >= $maxBytes || $enough($cuerpo)) {
                    $cortado = true;

                    // Devolver otro número que el recibido es como curl se entera de que pare.
                    return -1;
                }

                return strlen($trozo);
            },
        ]);

        curl_exec($curl);
        $error = curl_errno($curl);

        // Parar a propósito no es un error, y que se acabe el tiempo con media
        // página tampoco: lo que importa va al principio.
        $aMedias = $error === CURLE_OPERATION_TIMEDOUT && $estado !== 0 && $cuerpo !== '';
        if ($error !== 0 && ! $cortado && ! $aMedias) {
            throw new PageUnavailableException('No se pudo conectar con la tienda: '.curl_strerror($error));
        }

        return new TransportResponse($estado, $cabeceras, substr($cuerpo, 0, $maxBytes));
    }
}
