<?php

namespace Tests\Unit;

use App\Services\LinkPreview\ProductLink;
use App\Services\LinkPreview\SafePageFetcher;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Lo que se saca del link sin abrir la página, y qué direcciones se dejan abrir.
 * Los links son de tiendas reales, tal como los copia la gente.
 */
class ProductLinkTest extends TestCase
{
    public function test_tracking_parameters_go_away_and_the_rest_stays(): void
    {
        $this->assertSame(
            'https://www.falabella.com/falabella-cl/product/158464183/consola-nintendo-switch-2/158464184?kid=shopp478fc',
            ProductLink::clean('https://www.falabella.com/falabella-cl/product/158464183/consola-nintendo-switch-2/158464184?kid=shopp478fc&gclsrc=aw.ds&gad_source=1&gad_campaignid=24289483352&gbraid=0AAAAADnr5ni&gclid=Cj0KCQiArY7Z'),
        );

        // country=cl es lo que deja el precio en pesos, e id_producte elige la variante.
        $this->assertSame(
            'https://www.tradeinn.com/techinn/es/nintendo-switch2-destroy-all-humans--2-reprobed/143516867/p?id_producte=153415350&country=cl',
            ProductLink::clean('https://www.tradeinn.com/techinn/es/nintendo-switch2-destroy-all-humans--2-reprobed/143516867/p?utm_source=google_products&utm_medium=merchant&id_producte=153415350&country=cl&srsltid=AY6E961s'),
        );

        $this->assertSame(
            'https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/',
            ProductLink::clean('  https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/?srsltid=AY6E961mma3j  '),
        );

        $this->assertSame('https://tienda.cl/p?talla=M#fotos', ProductLink::clean('https://tienda.cl/p?fbclid=x&talla=M#fotos'));
        $this->assertSame('https://tienda.cl/p', ProductLink::clean('https://tienda.cl/p'));
    }

    #[DataProvider('nombres')]
    public function test_the_product_name_comes_from_the_link(string $url, ?string $nombre): void
    {
        $this->assertSame($nombre, ProductLink::nameFromUrl($url));
    }

    /**
     * @return array<string, array{string, ?string}>
     */
    public static function nombres(): array
    {
        return [
            'falabella' => ['https://www.falabella.com/falabella-cl/product/158464183/consola-nintendo-switch-2/158464184', 'Consola Nintendo Switch 2'],
            'con palabras chicas' => ['https://www.falabella.com/falabella-cl/product/1/funda-de-silicona-para-iphone-16/2', 'Funda de Silicona para Iphone 16'],
            'mayúsculas de la tienda' => ['https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/', 'Consola Nintendo Switch 2 Preventa'],
            'tradeinn' => ['https://www.tradeinn.com/techinn/es/nintendo-switch2-destroy-all-humans--2-reprobed/143516867/p', 'Nintendo Switch2 Destroy All Humans 2 Reprobed'],
            'mercadolibre' => ['https://articulo.mercadolibre.cl/MLC-1234567890-audifonos-sony-wh-1000xm5-_JM', 'Audifonos Sony Wh 1000xm5'],
            'con el código al final' => ['https://www.paris.cl/nintendo-switch-2-mario-kart-world-bundle-142730999.html', 'Nintendo Switch 2 Mario Kart World Bundle'],
            'con tildes y un modelo' => ['https://tienda.travel.cl/accesorios-consolas/control-inal%C3%A1mbrico-dualsense-ps5-blanco/SKU150469', 'Control Inalámbrico Dualsense PS5 Blanco'],
            'con extensión' => ['https://tienda.cl/productos/taza-de-greca.html', 'Taza de Greca'],
            'espacios codificados' => ['https://www.falabella.com/falabella-cl/product/80043413/Perfume%20Hombre%20Sauvage/80043416', 'Perfume Hombre Sauvage'],
            'sin nombre' => ['https://www.amazon.com/dp/B0D12345', null],
            'búsqueda de google' => ['https://www.google.com/search?q=nintendo+switch+2', null],
        ];
    }

    #[DataProvider('direcciones')]
    public function test_only_public_addresses_can_be_opened(string $direccion, bool $publica): void
    {
        $this->assertSame($publica, SafePageFetcher::isPublic($direccion), $direccion);
    }

    /**
     * @return array<string, array{string, bool}>
     */
    public static function direcciones(): array
    {
        return [
            'la máquina misma' => ['127.0.0.1', false],
            'red interna 10' => ['10.0.0.5', false],
            'red interna 172 (docker)' => ['172.18.0.3', false],
            'red interna 192' => ['192.168.1.1', false],
            'metadatos de la nube' => ['169.254.169.254', false],
            'cero' => ['0.0.0.0', false],
            'red compartida del proveedor' => ['100.64.0.1', false],
            'ipv6 local' => ['::1', false],
            'ipv6 interna' => ['fd00::1', false],
            'ipv6 de enlace' => ['fe80::1', false],
            'ipv4 disfrazada de ipv6' => ['::ffff:127.0.0.1', false],
            'pública' => ['152.231.64.52', true],
            'pública ipv6' => ['2001:4860:4860::8888', true],
        ];
    }
}
