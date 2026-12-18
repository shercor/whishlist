<?php

namespace App\Services\LinkPreview;

/**
 * Lo que se supo de un producto a partir de su link. Todo puede faltar menos el
 * link: la persona completa lo demás en el formulario.
 */
final readonly class LinkPreview
{
    public function __construct(
        /** El link sin el rastreo publicitario: el que conviene guardar. */
        public string $url,
        public ?string $name,
        /** La foto de la tienda, en su propio servidor. */
        public ?string $imageUrl,
        public ?float $price,
        public ?string $currency,
        /** Si se leyó la página. En false, lo que hay salió solo del link. */
        public bool $pageRead,
    ) {}

    /**
     * @return array{url: string, name: ?string, image_url: ?string, price: int|float|null, currency: ?string, page_read: bool}
     */
    public function toArray(): array
    {
        return [
            'url' => $this->url,
            'name' => $this->name,
            'image_url' => $this->imageUrl,
            // 629900 y no 629900.0: casi todos los precios en pesos son enteros.
            'price' => $this->price !== null && floor($this->price) === $this->price ? (int) $this->price : $this->price,
            'currency' => $this->currency,
            'page_read' => $this->pageRead,
        ];
    }

    /**
     * @param  array{url: string, name: ?string, image_url: ?string, price: int|float|null, currency: ?string, page_read: bool}  $datos
     */
    public static function fromArray(array $datos): self
    {
        return new self(
            $datos['url'],
            $datos['name'],
            $datos['image_url'],
            $datos['price'] === null ? null : (float) $datos['price'],
            $datos['currency'],
            $datos['page_read'],
        );
    }
}
