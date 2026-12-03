<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Los avisos guardaban la dirección de la web antigua (`http://.../gifts/5`) y
 * la app la traducía a la suya. Sin la web, se guarda la de la app y punto: esto
 * convierte los avisos que ya existen.
 */
return new class extends Migration
{
    /** Ruta de la web antigua → ruta de la app. */
    private const RUTAS = [
        '#^/gifts/(\d+)$#' => '/regalar/$1',
        '#^/wishlists/(\d+)/accesos$#' => '/listas/$1/acceso',
        '#^/wishlists/(\d+)$#' => '/listas/$1',
        '#^/reservations$#' => '/reservas',
        '#^/access$#' => '/avisos?ver=solicitudes',
        '#^/seguidores$#' => '/amigos?ver=te-siguen',
    ];

    public function up(): void
    {
        DB::table('notifications')->orderBy('id')->each(function (object $aviso) {
            $datos = json_decode($aviso->data, true);
            $ruta = rtrim((string) parse_url($datos['url'] ?? '', PHP_URL_PATH), '/');

            foreach (self::RUTAS as $antigua => $nueva) {
                if (preg_match($antigua, $ruta)) {
                    $ruta = preg_replace($antigua, $nueva, $ruta);
                    break;
                }
            }

            // Las que no están en la lista (`/u/ana`) son iguales en la app: basta
            // con quitarles el dominio. Una que ya es de la app queda como estaba.
            if ($ruta === '' || str_starts_with($datos['url'], '/')) {
                return;
            }

            DB::table('notifications')->where('id', $aviso->id)->update([
                'data' => json_encode([...$datos, 'url' => $ruta], JSON_UNESCAPED_UNICODE),
            ]);
        });
    }

    /** Las direcciones de la web antigua ya no llevan a ninguna parte. */
    public function down(): void {}
};
