<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * «En todas mis listas»: el regalo está en todas las listas de su dueño, también
 * en las que cree después.
 *
 * Las filas de `gift_wishlist` siguen siendo las que mandan: con la marca, el
 * regalo tiene una fila en cada lista, y una lista nueva se las agrega al crearse.
 * Así reservar, contar y barrer reservas no cambian. Los regalos que ya existen
 * quedan sin la marca: los que estaban sin lista siguen siendo solo de su dueño.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('gifts', function (Blueprint $table) {
            $table->boolean('in_all_wishlists')->default(false)->after('priority');
        });
    }

    public function down(): void
    {
        Schema::table('gifts', function (Blueprint $table) {
            $table->dropColumn('in_all_wishlists');
        });
    }
};
