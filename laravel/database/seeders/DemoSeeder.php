<?php

namespace Database\Seeders;

use App\Enums\AccessRequestStatus;
use App\Enums\ItemPriority;
use App\Enums\ReservationStatus;
use App\Enums\WishlistVisibility;
use App\Models\Category;
use App\Models\Gift;
use App\Models\Group;
use App\Models\Product;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistAccess;
use App\Services\GroupService;
use App\Services\SecretSantaService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DemoSeeder extends Seeder
{
    /**
     * Datos de ejemplo para desarrollo. Arma un escenario que cubre los casos
     * que hacen interesante el dominio: las dos visibilidades, una
     * solicitud de acceso en cada estado, un producto privado, un regalo ya
     * recibido, uno en dos listas, uno sin lista, uno que se reservó, se soltó
     * y se volvió a reservar, y un grupo con alguien que no ha respondido y un
     * amigo secreto sin sortear.
     */
    public function run(): void
    {
        $ana = $this->user('Ana Rojas', 'ana@whishlist.test');
        $bruno = $this->user('Bruno Díaz', 'bruno@whishlist.test');
        $camila = $this->user('Camila Soto', 'camila@whishlist.test');
        $diego = $this->user('Diego Fuentes', 'diego@whishlist.test');

        // --- Listas de Ana -------------------------------------------------

        $cumple = $this->wishlist($ana, 'Mi cumpleaños 2026', WishlistVisibility::PUBLIC, [
            'description' => 'Cumplo el 20 de septiembre. Cualquier cosa de acá me hace feliz.',
            'event_date' => '2026-09-20',
        ]);

        $navidad = $this->wishlist($ana, 'Navidad en familia', WishlistVisibility::PRIVATE, [
            'description' => 'Para el amigo secreto de este año.',
            'event_date' => '2026-12-24',
        ]);

        $casa = $this->wishlist($ana, 'Cosas para la casa', WishlistVisibility::PRIVATE, [
            'description' => 'Mi lista personal, no la ando compartiendo.',
        ]);

        // --- Listas de otros ----------------------------------------------

        $brunoList = $this->wishlist($bruno, 'Lo que ando buscando', WishlistVisibility::PUBLIC);
        $this->wishlist($camila, 'Regalos de matrimonio', WishlistVisibility::PRIVATE, [
            'event_date' => '2026-11-08',
        ]);

        // --- Regalos -------------------------------------------------------

        $pikachu = $this->giftIn($cumple, 'Peluche Pikachu 30 cm', ItemPriority::HIGH, [
            'notes' => 'El oficial, no la copia. Ojalá el de 30 cm.',
        ]);

        // El mismo regalo en dos listas: si alguien lo reserva desde una, aparece
        // reservado en las dos.
        $navidad->addGift($pikachu);

        $audifonos = $this->giftIn($cumple, 'Audífonos Sony WH-1000XM5', ItemPriority::HIGH, [
            'notes' => 'Negros si se puede.',
        ]);

        $catan = $this->giftIn($cumple, 'Catan', ItemPriority::MEDIUM, [
            'notes' => 'La edición base basta, después vemos las expansiones.',
        ]);

        // Regalo que Ana ya recibió: deja de ofrecerse a los demás.
        $this->giftIn($cumple, 'Café de especialidad 1 kg', ItemPriority::LOW, [
            'received_at' => now()->subDays(3),
        ]);

        // Estos dos quedan libres a propósito: son los que vería disponibles
        // alguien que entra a regalarle algo a Ana.
        $this->giftIn($cumple, 'Dune', ItemPriority::MEDIUM);
        $this->giftIn($cumple, 'Vinilo OK Computer - Radiohead', ItemPriority::LOW, [
            'notes' => 'Si es la reedición de 180 g, mejor.',
        ]);

        $this->giftIn($navidad, 'Dixit', ItemPriority::MEDIUM);
        $this->giftIn($navidad, 'Set de acuarelas 24 colores', ItemPriority::LOW);

        $this->giftIn($casa, 'Set de cuchillos japoneses', ItemPriority::MEDIUM);
        $this->giftIn($casa, 'Cafetera italiana Bialetti 6 tazas', ItemPriority::HIGH);

        $this->giftIn($brunoList, 'Nintendo Switch OLED', ItemPriority::HIGH);
        $this->giftIn($brunoList, 'Zapatillas Nike Pegasus 41', ItemPriority::MEDIUM);

        // Producto privado: Ana lo escribió a mano, no está en el catálogo y
        // nadie más lo encuentra buscando.
        $taza = $this->privateProduct($ana, 'Taza de greca de la feria de Valparaíso', 'hogar',
            'Esa azul con blanco que vimos en el paseo. No sé la marca.');
        $this->giftIn($casa, $taza->name, ItemPriority::LOW);

        // Guardado para decidir después: sin lista, solo lo ve Ana.
        $this->gift($ana, 'Nintendo Switch OLED', ItemPriority::LOW);

        // --- Solicitudes de acceso a la lista privada de Ana ----------------

        $this->access($casa, $bruno, AccessRequestStatus::APPROVED, 'Soy Bruno, tu primo.');
        $this->access($casa, $camila, AccessRequestStatus::PENDING, '¿Me dejas ver? Quiero regalarte algo.');
        $this->access($casa, $diego, AccessRequestStatus::REJECTED, 'Hola, ábreme.');

        // --- Reservas -------------------------------------------------------

        // Bruno tiene tomados los audífonos. Ana no debe enterarse.
        $this->reservation($audifonos, $bruno, ReservationStatus::ACTIVE, [
            'expires_at' => now()->addDays(14),
            'note' => 'Lo compro el fin de semana.',
        ]);

        // Camila había reservado el Catan y lo soltó...
        $this->reservation($catan, $camila, ReservationStatus::CANCELLED, [
            'released_at' => now()->subDay(),
            'note' => 'Al final me decidí por otra cosa.',
        ]);

        // ...y por eso Diego pudo reservarlo después. Que ambas filas convivan
        // es justo lo que valida el índice único parcial.
        $this->reservation($catan, $diego, ReservationStatus::ACTIVE, [
            'expires_at' => now()->addDays(7),
        ]);

        // Reserva vencida: queda activa pero con el plazo pasado, para probar
        // el job que las libera.
        $this->reservation($pikachu, $camila, ReservationStatus::ACTIVE, [
            'expires_at' => now()->subDays(2),
        ]);

        // --- Grupo ----------------------------------------------------------

        // Ana lo administra, Bruno y Camila ya están, y Diego no ha respondido.
        if (! Group::where('name', 'Familia Rojas')->exists()) {
            $grupos = app(GroupService::class);
            $familia = $grupos->create($ana, 'Familia Rojas');
            $grupos->join($familia, $bruno);
            $grupos->join($familia, $camila);
            $grupos->invite($familia, $diego, $ana);
        }

        // --- Amigo secreto --------------------------------------------------

        // En Familia Rojas y sin sortear: Ana lo organizó y Bruno ya participa.
        // Camila no ha respondido; cuando acepte son tres y se puede sortear.
        $familia = Group::where('name', 'Familia Rojas')->first();
        if ($familia && ! $familia->secretSantas()->exists()) {
            $santa = app(SecretSantaService::class)->create($familia, $ana, [
                'name' => 'Navidad en familia',
                'budget' => 20000,
                'exchange_date' => now()->addDays(15)->toDateString(),
            ]);
            app(SecretSantaService::class)->join($santa, $bruno);
        }

        $this->report();
    }

    private function user(string $name, string $email): User
    {
        return User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                // El usuario sale del correo de demo (ana@whishlist.test →
                // @ana), que es justo lo que uno teclearía para buscarlos.
                'username' => Str::before($email, '@'),
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
            ]
        );
    }

    private function wishlist(User $user, string $name, WishlistVisibility $visibility, array $extra = []): Wishlist
    {
        return Wishlist::updateOrCreate(
            ['user_id' => $user->id, 'name' => $name],
            array_merge([
                'visibility' => $visibility->label(),
                // Toda lista no pública lleva enlace.
                'share_token' => $visibility->needsShareToken() ? Str::random(32) : null,
            ], $extra)
        );
    }

    private function gift(User $user, string $productName, ItemPriority $priority, array $extra = []): Gift
    {
        $product = Product::where('name', $productName)->firstOrFail();

        return Gift::updateOrCreate(
            ['user_id' => $user->id, 'product_id' => $product->id],
            array_merge(['priority' => $priority->label()], $extra)
        );
    }

    private function giftIn(Wishlist $wishlist, string $productName, ItemPriority $priority, array $extra = []): Gift
    {
        $gift = $this->gift($wishlist->user, $productName, $priority, $extra);
        $wishlist->addGift($gift);

        return $gift;
    }

    private function privateProduct(User $user, string $name, string $categorySlug, string $description): Product
    {
        $category = Category::where('slug', $categorySlug)->firstOrFail();

        return Product::updateOrCreate(
            ['name' => $name, 'category_id' => $category->id],
            [
                'description' => $description,
                'created_by_user_id' => $user->id,
                'is_public' => false,
                'currency' => 'CLP',
            ]
        );
    }

    private function access(Wishlist $wishlist, User $user, AccessRequestStatus $status, ?string $message = null): WishlistAccess
    {
        return WishlistAccess::updateOrCreate(
            ['wishlist_id' => $wishlist->id, 'user_id' => $user->id],
            [
                'status' => $status->label(),
                'message' => $message,
                'responded_at' => $status->isAwaitingResponse() ? null : now(),
            ]
        );
    }

    private function reservation(Gift $gift, User $user, ReservationStatus $status, array $extra = []): Reservation
    {
        return Reservation::updateOrCreate(
            ['gift_id' => $gift->id, 'user_id' => $user->id],
            array_merge([
                'wishlist_id' => $gift->wishlists()->value('wishlists.id'),
                'status' => $status->label(),
                // active_flag en 1 mientras bloquea el regalo, NULL cuando no.
                // El índice único se apoya en que los NULL no colisionan.
                'active_flag' => $status->blocksItem() ? 1 : null,
            ], $extra)
        );
    }

    private function report(): void
    {
        $this->command->info('Demo lista:');
        $this->command->line('  usuarios .......... '.User::count());
        $this->command->line('  wishlists ......... '.Wishlist::count());
        $this->command->line('  regalos ........... '.Gift::count());
        $this->command->line('  solicitudes ....... '.WishlistAccess::count());
        $this->command->line('  reservas activas .. '.Reservation::active()->count());
        $this->command->line('  contraseña de todos: password');
    }
}
