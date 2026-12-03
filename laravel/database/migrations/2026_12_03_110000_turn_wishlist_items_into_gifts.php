<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * El regalo pasa a ser de la persona y no de una lista.
 *
 * Antes cada fila de `wishlist_items` pertenecía a una sola lista. Ahora el
 * regalo tiene dueño (`gifts.user_id`) y puede estar en varias de sus listas, o
 * en ninguna: eso lo dice `gift_wishlist`. Los regalos que existen conservan su
 * id, su lista y sus reservas.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::rename('wishlist_items', 'gifts');

        // Primero se puede dejar vacío, para llenarlo con el dueño de la lista.
        Schema::table('gifts', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('id');
        });

        DB::statement('update gifts join wishlists on wishlists.id = gifts.wishlist_id set gifts.user_id = wishlists.user_id');

        Schema::create('gift_wishlist', function (Blueprint $table) {
            $table->foreignId('wishlist_id')->constrained()->cascadeOnDelete();
            $table->foreignId('gift_id')->constrained()->cascadeOnDelete();

            // El orden dentro de esa lista. El mismo regalo puede ir primero en
            // una y último en otra.
            $table->unsignedInteger('position')->default(0);

            // Un regalo está o no está en una lista: pedir dos tazas es tener dos
            // regalos, no el mismo dos veces.
            $table->primary(['wishlist_id', 'gift_id']);
            $table->index(['wishlist_id', 'position']);
        });

        DB::statement('insert into gift_wishlist (wishlist_id, gift_id, position) select wishlist_id, id, position from gifts');

        Schema::table('reservations', function (Blueprint $table) {
            // Desde qué lista se reservó, para mostrarla en «Voy a regalar». No es
            // de quién es la reserva: si el regalo sale de esa lista pero sigue en
            // otra que la persona puede ver, la reserva sigue en pie.
            $table->foreignId('wishlist_id')->nullable()->after('wishlist_item_id')
                ->constrained()->nullOnDelete();

            // La llave foránea se apoya en el índice único: va primero.
            $table->dropForeign('reservations_wishlist_item_id_foreign');
            $table->dropUnique('reservations_one_active_per_item');
        });

        DB::statement('update reservations join gifts on gifts.id = reservations.wishlist_item_id set reservations.wishlist_id = gifts.wishlist_id');

        Schema::table('reservations', function (Blueprint $table) {
            $table->renameColumn('wishlist_item_id', 'gift_id');
        });

        Schema::table('reservations', function (Blueprint $table) {
            $table->foreign('gift_id')->references('id')->on('gifts')->cascadeOnDelete();
            // El mismo truco de antes: `active_flag` es 1 en la reserva viva y NULL
            // en las terminadas, y dos NULL no chocan en un índice único.
            $table->unique(['gift_id', 'active_flag'], 'reservations_one_active_per_gift');
        });

        // Las llaves y los índices conservan el nombre de la tabla vieja.
        Schema::table('gifts', function (Blueprint $table) {
            $table->dropForeign('wishlist_items_wishlist_id_foreign');
            $table->dropForeign('wishlist_items_product_id_foreign');
            $table->dropIndex('wishlist_items_wishlist_id_received_at_index');
            $table->dropIndex('wishlist_items_wishlist_id_position_index');
            $table->dropIndex('wishlist_items_product_id_index');
            $table->dropColumn(['wishlist_id', 'position']);
        });

        Schema::table('gifts', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable(false)->change();
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $table->foreign('product_id')->references('id')->on('products')->cascadeOnDelete();
            $table->index(['user_id', 'received_at']);
        });
    }

    /**
     * No se puede deshacer sin perder datos: un regalo sin lista, o que está en
     * varias, no cabe en el modelo anterior.
     */
    public function down(): void
    {
        throw new RuntimeException('Esta migración no se deshace. Para volver atrás, restaura un respaldo de la base.');
    }
};
