<?php

namespace App\Services\LinkPreview;

use RuntimeException;

/**
 * El link apunta a algo que el servidor no debe abrir: una dirección de la red
 * interna, otro protocolo u otro puerto. Es un error de quien lo pegó (422), no
 * una tienda caída.
 */
class UnsafeUrlException extends RuntimeException {}
