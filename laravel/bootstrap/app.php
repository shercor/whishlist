<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        // Laravel es solo la API: sus rutas ya nacen bajo /api, y el prefijo de
        // versión lo pone routes/api.php. Las pantallas son la app Angular.
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // A propósito **sin** `statefulApi()`. Ese middleware habilita sesión
        // por cookies para el propio frontend, y acá la app lleva su token en
        // cada petición. Con los dos, una misma petición podría entrar por token
        // o por cookie, y razonar sobre quién tiene acceso —y sobre CSRF—
        // costaría el doble sin que nadie lo aproveche.

        // Sin sesión no hay página de entrada adonde mandar a nadie: se responde
        // 401. Sin esto Laravel busca una ruta `login` que no existe y responde
        // 500 a quien pide sin `Accept: application/json`.
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Todo lo que responde Laravel es json, también los errores.
        $exceptions->shouldRenderJsonWhen(fn () => true);
    })->create();
