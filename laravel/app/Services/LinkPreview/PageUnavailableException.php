<?php

namespace App\Services\LinkPreview;

use RuntimeException;

/**
 * La página no se pudo leer: la tienda no responde, no existe, no es una página
 * web o no deja entrar a un servidor (el 403 de los sistemas anti-bots). No es
 * un error para quien pegó el link: se sigue con lo que dice el link mismo.
 */
class PageUnavailableException extends RuntimeException {}
