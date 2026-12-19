<?php

use App\Http\Controllers\Api\V1\AccessRequestController;
use App\Http\Controllers\Api\V1\AvatarController;
use App\Http\Controllers\Api\V1\BirthdayController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\FollowController;
use App\Http\Controllers\Api\V1\GiftController;
use App\Http\Controllers\Api\V1\GoogleSignInController;
use App\Http\Controllers\Api\V1\GroupController;
use App\Http\Controllers\Api\V1\GroupLinkController;
use App\Http\Controllers\Api\V1\GroupMemberController;
use App\Http\Controllers\Api\V1\GroupMembershipController;
use App\Http\Controllers\Api\V1\LinkPreviewController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\ProductImageController;
use App\Http\Controllers\Api\V1\ProductLikeController;
use App\Http\Controllers\Api\V1\ProductPublicationController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\RegistrationController;
use App\Http\Controllers\Api\V1\ReservationController;
use App\Http\Controllers\Api\V1\SecretSantaController;
use App\Http\Controllers\Api\V1\SecretSantaParticipationController;
use App\Http\Controllers\Api\V1\TasteController;
use App\Http\Controllers\Api\V1\TokenController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Controllers\Api\V1\WishlistController;
use App\Http\Controllers\Api\V1\WishlistGiftController;
use Illuminate\Support\Facades\Route;

/*
|-----------------------------------------------------------------------------
| API v1
|-----------------------------------------------------------------------------
|
| Versionada desde el primer día: en cuanto haya una app publicada, cambiar la
| forma de una respuesta rompe las versiones viejas que la gente no actualiza.
| Con el prefijo puesto, v2 puede convivir con v1 en vez de sustituirla.
|
| Códigos: 201 al crear, 204 cuando no hay cuerpo que devolver, 409 cuando el
| recurso cambió de estado mientras hablábamos (perder la carrera por una
| reserva), 422 en validación, 403 sin permiso y 401 sin token.
|
*/

Route::prefix('v1')->name('api.v1.')->group(function () {
    // --- Entrar y salir ------------------------------------------------------
    // Crear un token es iniciar sesión; borrarlo, cerrarla.
    Route::post('tokens', [TokenController::class, 'store'])
        ->name('tokens.store')
        // El freno por correo e ip lo pone el controlador; este es el tope por
        // ip a secas, para que nadie use la API como ariete.
        ->middleware('throttle:10,1');

    // Registrarse es crear un usuario, y deja dentro con su token.
    Route::post('users', [RegistrationController::class, 'store'])
        ->name('users.store')
        ->middleware('throttle:10,1');

    // Entrar o crear la cuenta con Google: ir a Google, volver de Google y cambiar
    // el código de un solo uso por el token. Los dos primeros son navegaciones del
    // navegador, no llamadas de la app (GoogleSignInController).
    Route::middleware('throttle:10,1')->group(function () {
        Route::get('auth/google', [GoogleSignInController::class, 'redirect'])->name('auth.google.redirect');
        Route::get('auth/google/callback', [GoogleSignInController::class, 'callback'])->name('auth.google.callback');
        Route::post('auth/google/token', [GoogleSignInController::class, 'token'])->name('auth.google.token');
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::delete('tokens/current', [TokenController::class, 'destroy'])->name('tokens.destroy');
        Route::delete('tokens', [TokenController::class, 'destroyAll'])->name('tokens.destroy-all');

        // --- Mi perfil --------------------------------------------------------
        Route::get('me', [ProfileController::class, 'show'])->name('me.show');
        Route::patch('me', [ProfileController::class, 'update'])->name('me.update');

        // La foto va aparte del PATCH: es lo único de la API que viaja como
        // multipart y no como json, y quitarla necesita su propio verbo. PUT
        // porque reemplazarla es idempotente. Necesita PHP 8.4 para desarmar
        // el multipart fuera de POST; el porqué, en AvatarController.
        Route::put('me/avatar', [AvatarController::class, 'store'])->name('me.avatar.store');
        Route::delete('me/avatar', [AvatarController::class, 'destroy'])->name('me.avatar.destroy');

        // Mis gustos, para que acierten con mi regalo.
        Route::get('me/tastes', [TasteController::class, 'show'])->name('me.tastes.show');
        Route::put('me/tastes', [TasteController::class, 'update'])->name('me.tastes.update');

        // Los próximos cumpleaños de mi gente.
        Route::get('birthdays', [BirthdayController::class, 'index'])->name('birthdays.index');

        // --- Personas ---------------------------------------------------------
        Route::get('users', [UserController::class, 'index'])->name('users.index');
        Route::get('users/{user:username}', [UserController::class, 'show'])->name('users.show');

        // --- Mis listas y las que puedo abrir ---------------------------------
        // Listas públicas de otra gente: la pantalla «Descubrir».
        Route::get('discover', [WishlistController::class, 'discover'])->name('discover');
        Route::apiResource('wishlists', WishlistController::class)->names('wishlists');
        // Abrir una lista con su enlace secreto: conocer el token es el permiso.
        // Deja anotado el acceso, que es lo que la abre después sin sesión.
        Route::post('shared/{token}', [WishlistController::class, 'openByLink'])->name('shared.open');

        // --- Mis regalos ------------------------------------------------------
        // El regalo es de la persona: se crea una vez y se pone en las listas que
        // quiera, o en ninguna.
        Route::get('gifts', [GiftController::class, 'index'])->name('gifts.index');
        Route::post('gifts', [GiftController::class, 'store'])->name('gifts.store');
        Route::patch('gifts/{gift}', [GiftController::class, 'update'])->name('gifts.update');
        Route::delete('gifts/{gift}', [GiftController::class, 'destroy'])->name('gifts.destroy');

        // Pegar el link de una tienda y recibir el nombre, la foto y el precio
        // para completar el formulario. POST y no GET porque el servidor sale a
        // leer otra página, y para que el link no quede en los registros de
        // acceso. El tope es por persona: cada llamada es una visita a una tienda.
        Route::post('link-previews', [LinkPreviewController::class, 'store'])
            ->name('link-previews.store')
            ->middleware('throttle:20,1');

        // «Ya me llegó» como sub-recurso que se pone y se quita.
        Route::put('gifts/{gift}/receipt', [GiftController::class, 'markReceived'])->name('gifts.receipt.store');
        Route::delete('gifts/{gift}/receipt', [GiftController::class, 'unmarkReceived'])->name('gifts.receipt.destroy');

        // Los regalos de una lista, por página y aparte de la lista. PUT y DELETE
        // suman o sacan uno que ya existe, sin crearlo ni borrarlo.
        Route::get('wishlists/{wishlist}/gifts', [WishlistGiftController::class, 'index'])->name('wishlists.gifts.index');
        Route::put('wishlists/{wishlist}/gifts/{gift}', [WishlistGiftController::class, 'store'])->name('wishlists.gifts.store');
        Route::delete('wishlists/{wishlist}/gifts/{gift}', [WishlistGiftController::class, 'destroy'])->name('wishlists.gifts.destroy');

        // --- Reservas ---------------------------------------------------------
        Route::get('reservations', [ReservationController::class, 'index'])->name('reservations.index');
        Route::post('reservations', [ReservationController::class, 'store'])->name('reservations.store');
        Route::delete('reservations/{reservation}', [ReservationController::class, 'destroy'])->name('reservations.destroy');

        // --- Catálogo ---------------------------------------------------------
        Route::get('categories', [CategoryController::class, 'index'])->name('categories.index');
        Route::get('products', [ProductController::class, 'index'])->name('products.index');
        Route::get('products/{product}', [ProductController::class, 'show'])->name('products.show');
        // PUT porque votar es idempotente: apretarlo dos veces deja un voto.
        Route::put('products/{product}/like', [ProductLikeController::class, 'store'])->name('products.like.store');
        Route::delete('products/{product}/like', [ProductLikeController::class, 'destroy'])->name('products.like.destroy');
        // Retirar del catálogo una ficha propia. No hay POST hermano: publicar
        // se pide al crear el regalo, con `share_with_catalog`.
        Route::delete('products/{product}/publication', [ProductPublicationController::class, 'destroy'])->name('products.publication.destroy');
        // La foto de una ficha propia: PUT la pone o la cambia, DELETE la quita.
        // Igual que me/avatar, viaja en multipart.
        Route::put('products/{product}/image', [ProductImageController::class, 'store'])->name('products.image.store');
        Route::delete('products/{product}/image', [ProductImageController::class, 'destroy'])->name('products.image.destroy');

        // --- Seguidores -------------------------------------------------------
        Route::get('follows', [FollowController::class, 'index'])->name('follows.index');
        Route::post('users/{user:username}/follow', [FollowController::class, 'store'])->name('follows.store');
        Route::delete('users/{user:username}/follow', [FollowController::class, 'destroy'])->name('follows.destroy');
        Route::delete('users/{user:username}/follower', [FollowController::class, 'removeFollower'])->name('follows.remove');
        Route::patch('follows/{follow}', [FollowController::class, 'update'])->name('follows.update');

        // --- Grupos -----------------------------------------------------------
        // Quienes comparten un grupo ven sus listas públicas sin seguirse.
        Route::apiResource('groups', GroupController::class)->names('groups');
        Route::put('groups/{group}/link', [GroupController::class, 'renewLink'])->name('groups.link.renew');
        // Lo mío en un grupo: aceptar la invitación, rechazarla o salir.
        Route::put('groups/{group}/membership', [GroupMembershipController::class, 'update'])->name('groups.membership.accept');
        Route::delete('groups/{group}/membership', [GroupMembershipController::class, 'destroy'])->name('groups.membership.destroy');
        // Lo que un administrador hace con los demás.
        Route::post('groups/{group}/members', [GroupMemberController::class, 'store'])->name('groups.members.store');
        Route::patch('groups/{group}/members/{user:username}', [GroupMemberController::class, 'update'])->name('groups.members.update');
        Route::delete('groups/{group}/members/{user:username}', [GroupMemberController::class, 'destroy'])->name('groups.members.destroy');
        // El enlace para unirse: GET dice de qué grupo es y POST entra.
        Route::get('group-links/{token}', [GroupLinkController::class, 'show'])->name('group-links.show');
        Route::post('group-links/{token}', [GroupLinkController::class, 'store'])->name('group-links.join');

        // --- Amigo secreto -----------------------------------------------------
        // Se organiza dentro de un grupo; a quién le toca a quién lo sabe solo quien regala.
        Route::get('secret-santas', [SecretSantaController::class, 'mine'])->name('secret-santas.mine');
        Route::get('groups/{group}/secret-santas', [SecretSantaController::class, 'index'])->name('secret-santas.index');
        Route::post('groups/{group}/secret-santas', [SecretSantaController::class, 'store'])->name('secret-santas.store');
        Route::apiResource('secret-santas', SecretSantaController::class)->except(['index', 'store'])->names('secret-santas');
        Route::post('secret-santas/{secret_santa}/draw', [SecretSantaController::class, 'draw'])->name('secret-santas.draw');
        // Lo mío: participar (PUT), elegir mi lista (PATCH) o salir (DELETE).
        Route::put('secret-santas/{secret_santa}/participation', [SecretSantaParticipationController::class, 'update'])->name('secret-santas.participation.join');
        Route::patch('secret-santas/{secret_santa}/participation', [SecretSantaParticipationController::class, 'chooseWishlist'])->name('secret-santas.participation.wishlist');
        Route::delete('secret-santas/{secret_santa}/participation', [SecretSantaParticipationController::class, 'destroy'])->name('secret-santas.participation.destroy');

        // --- Acceso a listas privadas -----------------------------------------
        Route::get('access', [AccessRequestController::class, 'index'])->name('access.index');
        Route::post('wishlists/{wishlist}/access', [AccessRequestController::class, 'store'])->name('access.store');
        Route::patch('access/{access}', [AccessRequestController::class, 'update'])->name('access.update');
        Route::post('wishlists/{wishlist}/invitations', [AccessRequestController::class, 'invite'])->name('access.invite');
        Route::delete('wishlists/{wishlist}/access/{access}', [AccessRequestController::class, 'revoke'])->name('access.revoke');

        // --- Notificaciones ---------------------------------------------------
        Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
        Route::patch('notifications/{notification}', [NotificationController::class, 'update'])->name('notifications.update');
        Route::post('notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    });
});
