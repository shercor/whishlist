<?php

namespace Tests\Feature\Api;

use App\Enums\ItemPriority;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Services\LinkPreview\HostResolver;
use App\Services\LinkPreview\PageTransport;
use App\Services\LinkPreview\PageUnavailableException;
use App\Services\LinkPreview\SafePageFetcher;
use App\Services\LinkPreview\TransportResponse;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Pegar el link de una tienda y recibir el nombre, la foto y el precio.
 *
 * Las páginas imitan, recortadas, a tiendas reales: una con JSON-LD completo
 * (todojuegos.cl), una solo con Open Graph y el nombre de la tienda pegado al
 * título (tradeinn.com), una que responde 403 a los servidores (travel.cl) y
 * Falabella, que también responde 403 pero tiene su excepción.
 * El DNS y las tiendas son de mentira: cada dominio apunta adonde diga el
 * test, y cada link responde lo que diga `tienda()`. Que curl se conecte de
 * verdad a la dirección revisada lo prueba PageTransportTest.
 */
class ApiLinkPreviewTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, list<string>> */
    private array $dns = [];

    /** @var array<string, array{0: string, 1: int, 2: array<string, string>}> */
    private array $paginas = [];

    /** @var list<array{url: string, ip: string, headers: list<string>}> */
    private array $pedidos = [];

    protected function setUp(): void
    {
        parent::setUp();

        Sanctum::actingAs(User::factory()->create());

        $this->dns = [
            'www.todojuegos.cl' => ['152.231.64.52'],
            'www.tradeinn.com' => ['104.18.20.1'],
            'www.falabella.com' => ['23.45.67.89'],
            'media.falabella.com' => ['23.45.67.90'],
            'tienda.travel.cl' => ['23.45.67.91'],
            'tienda.cl' => ['200.1.2.3'],
        ];
        $this->app->instance(HostResolver::class, new class($this->dns) extends HostResolver
        {
            /** @param array<string, list<string>> $dns */
            public function __construct(private array &$dns) {}

            public function resolve(string $host): array
            {
                // Una dirección escrita tal cual se resuelve a sí misma, como en el de verdad.
                return filter_var($host, FILTER_VALIDATE_IP) !== false ? [$host] : $this->dns[$host] ?? [];
            }
        });

        $this->app->instance(PageTransport::class, new class($this->paginas, $this->pedidos) extends PageTransport
        {
            /**
             * @param  array<string, array{0: string, 1: int, 2: array<string, string>}>  $paginas
             * @param  list<array{url: string, ip: string, headers: list<string>}>  $pedidos
             */
            public function __construct(private array &$paginas, private array &$pedidos) {}

            public function get(string $url, string $host, int $port, string $ip, array $headers, int $maxBytes, callable $enough): TransportResponse
            {
                $this->pedidos[] = ['url' => $url, 'ip' => $ip, 'headers' => $headers];
                foreach ($this->paginas as $patron => [$cuerpo, $estado, $cabeceras]) {
                    if (Str::is(Str::start($patron, '*'), $url)) {
                        return new TransportResponse($estado, array_change_key_case($cabeceras), $cuerpo);
                    }
                }

                throw new PageUnavailableException("Ninguna página de prueba para {$url}.");
            }
        });
    }

    /**
     * Lo que responde cada link, como `Http::fake`: el patrón admite `*`.
     *
     * @param  array<string, array{0: string, 1?: int, 2?: array<string, string>}>  $paginas
     */
    private function tienda(array $paginas): void
    {
        foreach ($paginas as $patron => $pagina) {
            $this->paginas[$patron] = [$pagina[0], $pagina[1] ?? 200, $pagina[2] ?? []];
        }
    }

    /** @return list<string> */
    private function pedidas(): array
    {
        return array_column($this->pedidos, 'url');
    }

    private function vistaPrevia(string $url): TestResponse
    {
        return $this->postJson('/api/v1/link-previews', ['url' => $url]);
    }

    public function test_a_store_with_json_ld_gives_name_photo_and_price(): void
    {
        $this->tienda(['www.todojuegos.cl/*' => [<<<'HTML'
            <html><head>
            <title>Consola Nintendo Switch 2 (Preventa) - Consolas para NS2 - Nintendo Switch 2 (Chile)</title>
            <meta property="og:title" content="Consola Nintendo Switch 2  [Consola Switch 2]">
            <script type="application/ld+json">
            {"@context": "https://schema.org/", "@type": "Product",
             "name": "Consola Nintendo Switch 2  [Consola Switch 2]",
             "image": "https://www.todojuegos.cl/Productos/_mediaProd/32714/consola-switch2-1.jpg",
             "offers": {"@type": "Offer", "priceCurrency": "CLP", "price": "629900"}}
            </script>
            </head><body></body></html>
            HTML, 200, ['Content-Type' => 'text/html; charset=utf-8']]]);

        $this->vistaPrevia('https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/?srsltid=AY6E961mma3j')
            ->assertOk()
            ->assertExactJson(['data' => [
                'url' => 'https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/',
                'name' => 'Consola Nintendo Switch 2 [Consola Switch 2]',
                'image_url' => 'https://www.todojuegos.cl/Productos/_mediaProd/32714/consola-switch2-1.jpg',
                'price' => 629900,
                'currency' => 'CLP',
                'page_read' => true,
            ]]);

        // Se pidió el link limpio, a la dirección que se revisó y diciendo quién pide.
        $this->assertSame(['https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/'], $this->pedidas());
        $this->assertSame('152.231.64.52', $this->pedidos[0]['ip']);
        $this->assertContains('User-Agent: '.SafePageFetcher::USER_AGENT, $this->pedidos[0]['headers']);
    }

    public function test_open_graph_alone_gives_name_and_photo_without_the_store_name(): void
    {
        $this->tienda(['www.tradeinn.com/*' => [<<<'HTML'
            <html><head>
            <title>Nintendo Switch2 Destroy All Humans! 2-Reprobed Transparente| Techinn</title>
            <meta property="og:title" content="Nintendo Switch2 Destroy All Humans! 2-Reprobed Transparente| Techinn" />
            <meta property="og:image" content="/f/14351/143516867/nintendo-switch2-destroy-all-humans--2-reprobed.webp" />
            <script type="application/ld+json">{"@type": "Organization", "name": "Tradeinn"}</script>
            </head></html>
            HTML, 200, ['Content-Type' => 'text/html']]]);

        $this->vistaPrevia('https://www.tradeinn.com/techinn/es/nintendo-switch2-destroy-all-humans--2-reprobed/143516867/p?utm_source=google_products&country=cl')
            ->assertOk()
            ->assertJsonPath('data.url', 'https://www.tradeinn.com/techinn/es/nintendo-switch2-destroy-all-humans--2-reprobed/143516867/p?country=cl')
            // El guion de «2-Reprobed» es del nombre; la barra y lo que sigue, de la tienda.
            ->assertJsonPath('data.name', 'Nintendo Switch2 Destroy All Humans! 2-Reprobed Transparente')
            // La foto venía relativa.
            ->assertJsonPath('data.image_url', 'https://www.tradeinn.com/f/14351/143516867/nintendo-switch2-destroy-all-humans--2-reprobed.webp')
            ->assertJsonPath('data.price', null)
            ->assertJsonPath('data.page_read', true);
    }

    public function test_the_price_is_read_from_open_graph_or_microdata_written_in_any_way(): void
    {
        $this->tienda([
            'tienda.cl/og' => ['<meta property="og:title" content="Taza - Tienda"><meta property="product:price:amount" content="12.990"><meta property="product:price:currency" content="clp">'],
            'tienda.cl/micro' => ['<title>Lámpara</title><span itemprop="price" content="$ 34.990"></span><meta itemprop="priceCurrency" content="CLP">'],
            'tienda.cl/usd' => ['<script type="application/ld+json">{"@graph": [{"@type": "WebPage"}, {"@type": "http://schema.org/Product", "name": "Book", "offers": [{"@type": "Offer", "price": 30234.5, "priceCurrency": "USD"}]}]}</script>'],
        ]);

        $this->vistaPrevia('https://tienda.cl/og')
            ->assertJsonPath('data.name', 'Taza')
            ->assertJsonPath('data.price', 12990)
            ->assertJsonPath('data.currency', 'CLP');

        $this->vistaPrevia('https://tienda.cl/micro')
            ->assertJsonPath('data.name', 'Lámpara')
            ->assertJsonPath('data.price', 34990)
            ->assertJsonPath('data.currency', 'CLP');

        $this->vistaPrevia('https://tienda.cl/usd')
            ->assertJsonPath('data.name', 'Book')
            ->assertJsonPath('data.price', 30234.5)
            ->assertJsonPath('data.currency', 'USD');
    }

    /**
     * Un ProductGroup (el modelo, sin foto ni precio) y un Product por color, como
     * decathlon.cl: vale la variante del link pegado, no el grupo ni otro color.
     */
    public function test_with_one_product_per_variant_the_one_from_the_link_wins(): void
    {
        $this->dns['www.decathlon.cl'] = ['18.2.2.2'];
        $this->tienda(['www.decathlon.cl/*' => [<<<'HTML'
            <script type="application/ld+json">{"@context": "https://schema.org", "@graph": [
              {"@type": "ProductGroup", "@id": "#ItemGroup-352638", "name": "Bermudas Surf 100 Hendaia MW", "productGroupID": "352638"},
              {"@type": "Product", "isVariantOf": {"@id": "#ItemGroup-352638"}, "name": "Bermudas Surf 100 Hendaia MW Hombre Turquesa",
               "image": "https://contents.mediadecathlon.com/p2915294/turquesa.jpg",
               "offers": {"@type": "Offer", "url": "https://www.decathlon.cl/p/bermudas-turquesa/352638/c41m8871346", "price": 12990, "priceCurrency": "CLP"}},
              {"@type": "Product", "isVariantOf": {"@id": "#ItemGroup-352638"}, "name": "Bermudas Surf 100 Hendaia MW Hombre Azul Marino",
               "image": "https://contents.mediadecathlon.com/p2915292/azul.jpg",
               "offers": {"@type": "Offer", "url": "https://www.decathlon.cl/p/bermudas-azul-marino/352638/c195m8871345", "price": 9990, "priceCurrency": "CLP"}}
            ]}</script>
            HTML]]);

        $this->vistaPrevia('https://www.decathlon.cl/p/bermudas-azul-marino/352638/c195m8871345?utm_source=google&gclid=Cj0')
            ->assertOk()
            ->assertJsonPath('data.name', 'Bermudas Surf 100 Hendaia MW Hombre Azul Marino')
            ->assertJsonPath('data.image_url', 'https://contents.mediadecathlon.com/p2915292/azul.jpg')
            ->assertJsonPath('data.price', 9990);

        // Un link del modelo sin variante: la primera que tenga foto y precio.
        $this->vistaPrevia('https://www.decathlon.cl/p/bermudas/352638')
            ->assertJsonPath('data.image_url', 'https://contents.mediadecathlon.com/p2915294/turquesa.jpg');
    }

    public function test_a_store_that_does_not_let_servers_in_still_gives_the_name_from_the_link(): void
    {
        $this->tienda(['tienda.travel.cl/*' => ['Access Denied', 403]]);

        $this->vistaPrevia('https://tienda.travel.cl/accesorios-consolas/control-inal%C3%A1mbrico-dualsense-ps5-blanco/SKU150469?srsltid=AY6E9620sXyo')
            ->assertOk()
            ->assertExactJson(['data' => [
                'url' => 'https://tienda.travel.cl/accesorios-consolas/control-inal%C3%A1mbrico-dualsense-ps5-blanco/SKU150469',
                'name' => 'Control Inalámbrico Dualsense PS5 Blanco',
                'image_url' => null,
                'price' => null,
                'currency' => null,
                'page_read' => false,
            ]]);

        // Una vez y nada más: un 403 no se reintenta ni se disfraza.
        $this->assertCount(1, $this->pedidos);
    }

    /**
     * MercadoLibre no dice que no con un 403: redirige a una página de
     * verificación que responde 200 y se titula «Mercado Libre». Tomarla por el
     * producto ponía ese título como nombre del regalo.
     */
    public function test_a_redirect_to_a_robot_check_is_a_no_and_is_not_followed(): void
    {
        $this->dns += ['articulo.mercadolibre.cl' => ['18.1.1.1'], 'www.mercadolibre.cl' => ['18.1.1.2']];
        $this->tienda([
            'articulo.mercadolibre.cl/*' => ['', 302, ['Location' => 'https://www.mercadolibre.cl/gz/account-verification?go=https%3A%2F%2Farticulo.mercadolibre.cl']],
            'www.mercadolibre.cl/gz/account-verification*' => ['<title>Mercado Libre</title>'],
        ]);

        $this->vistaPrevia('https://articulo.mercadolibre.cl/MLC-1234567890-audifonos-sony-wh-1000xm5-_JM')
            ->assertOk()
            ->assertJsonPath('data.name', 'Audifonos Sony Wh 1000xm5')
            ->assertJsonPath('data.page_read', false);

        $this->assertSame(['https://articulo.mercadolibre.cl/MLC-1234567890-audifonos-sony-wh-1000xm5-_JM'], $this->pedidas());
    }

    public function test_a_page_titled_only_with_the_store_name_says_nothing_about_the_product(): void
    {
        $this->dns += ['www.mercadolibre.cl' => ['18.1.1.2']];
        $this->tienda([
            'www.mercadolibre.cl/*' => ['<title>Mercado Libre Chile</title>'],
            'tienda.cl/r/123' => ['', 301, ['Location' => '/aspiradora-robot-s8']],
            'tienda.cl/aspiradora-robot-s8' => ['<title>Aspiradora Robot S8 | Tienda</title>'],
            'tienda.cl/edicion' => ['<meta property="og:title" content="Taza Tienda edición limitada">'],
        ]);

        $this->vistaPrevia('https://www.mercadolibre.cl/consola-nintendo-switch-2/p/MLC48521324')
            ->assertJsonPath('data.name', 'Consola Nintendo Switch 2')
            ->assertJsonPath('data.page_read', false);

        // Que el nombre de la tienda aparezca en el título no lo descarta, ni
        // «robot» en la dirección la vuelve una verificación.
        $this->vistaPrevia('https://tienda.cl/r/123')
            ->assertJsonPath('data.name', 'Aspiradora Robot S8')
            ->assertJsonPath('data.page_read', true);
        $this->vistaPrevia('https://tienda.cl/edicion')->assertJsonPath('data.name', 'Taza Tienda edición limitada');
    }

    public function test_falabella_gives_the_photo_from_its_image_server_without_asking_for_the_page(): void
    {
        $this->tienda([
            'media.falabella.com/falabellaCL/158464184/*' => ['', 404],
            'media.falabella.com/falabellaCL/158464184_1/*' => ['', 404],
            'media.falabella.com/falabellaCL/158464184_01/*' => ['', 200, ['Content-Type' => 'image/webp']],
        ]);

        $this->vistaPrevia('https://www.falabella.com/falabella-cl/product/158464183/consola-nintendo-switch-2/158464184?kid=shopp478fc&gclid=Cj0KCQ')
            ->assertOk()
            ->assertExactJson(['data' => [
                'url' => 'https://www.falabella.com/falabella-cl/product/158464183/consola-nintendo-switch-2/158464184?kid=shopp478fc',
                'name' => 'Consola Nintendo Switch 2',
                'image_url' => 'https://media.falabella.com/falabellaCL/158464184_01/w=800,h=800,fit=pad',
                'price' => null,
                'currency' => null,
                'page_read' => false,
            ]]);

        // La página no se pide: Falabella ya dijo que no. Solo las fotos, a la
        // dirección revisada, hasta encontrar la que existe.
        $this->assertSame([
            'https://media.falabella.com/falabellaCL/158464184/w=800,h=800,fit=pad',
            'https://media.falabella.com/falabellaCL/158464184_1/w=800,h=800,fit=pad',
            'https://media.falabella.com/falabellaCL/158464184_01/w=800,h=800,fit=pad',
        ], $this->pedidas());
        $this->assertSame(['23.45.67.90'], array_unique(array_column($this->pedidos, 'ip')));
    }

    public function test_without_the_falabella_photo_there_is_still_the_name(): void
    {
        // Nada en el servidor de fotos: ni con la variante ni con el producto.
        $this->vistaPrevia('https://www.falabella.com/falabella-cl/product/16534954/toallitas-humedas-waterwipes/16534955')
            ->assertOk()
            ->assertJsonPath('data.name', 'Toallitas Humedas Waterwipes')
            ->assertJsonPath('data.image_url', null);

        $this->assertCount(6, $this->pedidos);
        $this->assertSame([], array_filter($this->pedidas(), fn ($url) => str_contains($url, 'www.falabella.com')));
    }

    /**
     * Solo una página de producto de Falabella en Chile tiene excepción: otra
     * página de Falabella, o un dominio que se le parece, va por lo genérico.
     */
    public function test_the_falabella_exception_only_takes_its_own_product_links(): void
    {
        $this->dns['falabella.com.estafa.cl'] = ['200.9.9.9'];
        $this->tienda([
            'www.falabella.com/falabella-cl/category/*' => ['<title>Consolas | Falabella</title>'],
            'falabella.com.estafa.cl/*' => ['<title>Otra cosa</title>'],
        ]);

        $this->vistaPrevia('https://www.falabella.com/falabella-cl/category/cat1640002/Consolas')
            ->assertJsonPath('data.name', 'Consolas')
            ->assertJsonPath('data.page_read', true);
        $this->vistaPrevia('https://falabella.com.estafa.cl/falabella-cl/product/1/algo/2')
            ->assertJsonPath('data.name', 'Otra cosa');

        $this->assertSame([], array_filter($this->pedidas(), fn ($url) => str_contains($url, 'media.falabella.com')));
    }

    public function test_the_same_link_twice_does_not_visit_the_store_twice(): void
    {
        $this->tienda(['tienda.cl/*' => ['<title>Taza</title>']]);

        $this->vistaPrevia('https://tienda.cl/taza?utm_source=x')->assertJsonPath('data.name', 'Taza');
        $this->vistaPrevia('https://tienda.cl/taza')->assertJsonPath('data.name', 'Taza');

        $this->assertCount(1, $this->pedidos);
    }

    public function test_redirects_are_followed_and_each_jump_is_checked(): void
    {
        $this->tienda([
            'tienda.cl/corto' => ['', 301, ['Location' => '/productos/taza-de-greca']],
            'tienda.cl/productos/taza-de-greca' => ['<title>Taza de greca | Tienda</title>'],
            'tienda.cl/trampa' => ['', 302, ['Location' => 'http://interna.local/admin']],
        ]);
        $this->dns['interna.local'] = ['10.0.0.7'];

        $this->vistaPrevia('https://tienda.cl/corto')->assertJsonPath('data.name', 'Taza de greca');

        $this->vistaPrevia('https://tienda.cl/trampa')->assertJsonValidationErrors('url');
        $this->assertNotContains('http://interna.local/admin', $this->pedidas());
    }

    /**
     * Si el servidor abriera cualquier link, serviría de puerta a la red interna:
     * la base de datos, los metadatos de la nube, el propio Laravel.
     */
    public function test_links_into_the_internal_network_are_refused_without_connecting(): void
    {
        $this->dns += [
            'db' => ['172.18.0.3'],
            'localhost' => ['127.0.0.1'],
            'mixto.com' => ['200.1.2.3', '10.0.0.1'],
        ];

        foreach ([
            'http://db/',
            'http://localhost/api/v1/me',
            'http://169.254.169.254/latest/meta-data/',
            'http://[::1]/',
            'https://mixto.com/producto',
            'https://tienda.cl:8080/producto',
            'https://usuario:clave@tienda.cl/producto',
        ] as $url) {
            $this->vistaPrevia($url)->assertUnprocessable()->assertJsonValidationErrors('url');
        }

        foreach (['ftp://tienda.cl/archivo', 'file:///etc/passwd', 'no es un link'] as $url) {
            $this->vistaPrevia($url)->assertJsonValidationErrors('url');
        }

        $this->assertSame([], $this->pedidos);
    }

    public function test_what_is_not_a_web_page_gives_only_the_name_from_the_link(): void
    {
        $this->tienda(['tienda.cl/*' => ['%PDF-1.7', 200, ['Content-Type' => 'application/pdf']]]);

        $this->vistaPrevia('https://tienda.cl/descargas/manual-de-la-cafetera')
            ->assertOk()
            ->assertJsonPath('data.name', 'Manual de la Cafetera')
            ->assertJsonPath('data.page_read', false);
    }

    public function test_it_needs_a_session(): void
    {
        $this->app['auth']->forgetGuards();

        $this->postJson('/api/v1/link-previews', ['url' => 'https://tienda.cl/taza'])
            ->assertUnauthorized();
    }

    public function test_the_store_photo_is_saved_with_the_gift(): void
    {
        $categoria = Category::factory()->create();

        $this->postJson('/api/v1/gifts', [
            'name' => 'Consola Nintendo Switch 2',
            'category_id' => $categoria->id,
            'url' => 'https://www.todojuegos.cl/Productos/NS2/Consola-Nintendo-Switch-2--Preventa-/',
            'image_url' => 'https://www.todojuegos.cl/Productos/_mediaProd/32714/consola-switch2-1.jpg',
            'reference_price' => 629900,
            'priority' => ItemPriority::HIGH->label(),
        ])
            ->assertCreated()
            ->assertJsonPath('data.product.image', 'https://www.todojuegos.cl/Productos/_mediaProd/32714/consola-switch2-1.jpg');

        $this->assertSame(
            'https://www.todojuegos.cl/Productos/_mediaProd/32714/consola-switch2-1.jpg',
            Product::query()->latest('id')->value('image_url'),
        );

        $this->postJson('/api/v1/gifts', [
            'name' => 'Algo',
            'category_id' => $categoria->id,
            'image_url' => 'javascript:alert(1)',
            'priority' => ItemPriority::HIGH->label(),
        ])->assertJsonValidationErrors('image_url');
    }
}
