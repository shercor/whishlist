<?php

namespace Tests\Feature;

use App\Services\LinkPreview\PageTransport;
use App\Services\LinkPreview\ProductPageReader;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/**
 * curl de verdad contra un servidor de verdad (el de PHP, en esta máquina).
 *
 * Lo que se cuida es lo que una prueba con respuestas de mentira no ve: que la
 * conexión vaya a la dirección que se revisó y no a lo que diga el DNS, y que se
 * deje de leer apenas alcanza. Las dos cosas fallaban en silencio con el cliente
 * Http de Laravel en modo stream.
 */
class PageTransportTest extends TestCase
{
    private static ?Process $servidor = null;

    private static int $puerto;

    public static function setUpBeforeClass(): void
    {
        $router = sys_get_temp_dir().'/page-transport-router.php';
        file_put_contents($router, <<<'PHP'
            <?php
            $ruta = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
            if ($ruta === '/producto') {
                header('Content-Type: text/html; charset=utf-8');
                echo '<html><head><title>Taza | Tienda</title></head><body>';
                echo str_repeat('<div>relleno</div>', 2000);
                echo '<script type="application/ld+json">{"@type": "Product", "name": "Taza", "offers": {"price": "12990", "priceCurrency": "CLP"}}</script>';
                flush();
                // Una página lenta: lo que sigue no hace falta y no se espera.
                sleep(5);
                echo 'el final que nadie debería leer</body></html>';
            } elseif ($ruta === '/pesada') {
                header('Content-Type: text/html');
                echo str_repeat('x', 5 * 1024 * 1024);
            } elseif ($ruta === '/pdf') {
                header('Content-Type: application/pdf');
                echo str_repeat('%', 2 * 1024 * 1024);
            } else {
                echo 'host='.$_SERVER['HTTP_HOST'];
            }
            PHP);

        self::$puerto = random_int(20000, 40000);
        // Con varios procesos: la página lenta sigue durmiendo después de que curl la
        // suelta, y con uno solo la prueba siguiente tendría que esperarla.
        self::$servidor = new Process([PHP_BINARY, '-S', '127.0.0.1:'.self::$puerto, $router], env: ['PHP_CLI_SERVER_WORKERS' => '4']);
        self::$servidor->start();

        for ($intento = 0; $intento < 50 && ! @fsockopen('127.0.0.1', self::$puerto); $intento++) {
            usleep(100_000);
        }
    }

    public static function tearDownAfterClass(): void
    {
        self::$servidor?->stop(0);
    }

    private function pedir(string $ruta, int $maxBytes = 3 * 1024 * 1024, ?callable $enough = null): array
    {
        $inicio = microtime(true);
        // Un dominio que no existe: si curl preguntara al DNS, no llegaría a ninguna parte.
        $respuesta = (new PageTransport)->get(
            'http://tienda-que-no-existe.test:'.self::$puerto.$ruta,
            'tienda-que-no-existe.test',
            self::$puerto,
            '127.0.0.1',
            ['User-Agent: prueba'],
            $maxBytes,
            $enough ?? fn () => false,
        );

        return [$respuesta, microtime(true) - $inicio];
    }

    public function test_it_connects_to_the_checked_address_and_not_to_what_dns_says(): void
    {
        [$respuesta] = $this->pedir('/');

        $this->assertSame(200, $respuesta->status);
        // Llegó al servidor de prueba, y con el nombre del dominio intacto.
        $this->assertSame('host=tienda-que-no-existe.test:'.self::$puerto, $respuesta->body);
    }

    public function test_it_stops_reading_as_soon_as_the_product_arrived(): void
    {
        [$respuesta, $segundos] = $this->pedir('/producto', enough: ProductPageReader::productScriptArrived());

        $this->assertLessThan(3, $segundos, 'Esperó el final de una página lenta que no hacía falta.');
        $this->assertStringContainsString('"name": "Taza"', $respuesta->body);
        $this->assertStringNotContainsString('el final que nadie debería leer', $respuesta->body);

        $datos = app(ProductPageReader::class)->parse($respuesta->body, 'https://tienda.cl/taza');
        $this->assertSame(['name' => 'Taza', 'image' => null, 'price' => 12990.0, 'currency' => 'CLP'], $datos);
    }

    public function test_a_huge_page_is_cut_and_what_is_not_a_page_is_not_read(): void
    {
        [$pesada] = $this->pedir('/pesada', maxBytes: 100_000);
        $this->assertSame(100_000, strlen($pesada->body));

        [$pdf] = $this->pedir('/pdf');
        $this->assertSame('application/pdf', $pdf->header('Content-Type'));
        $this->assertLessThan(1024 * 1024, strlen($pdf->body));
    }
}
