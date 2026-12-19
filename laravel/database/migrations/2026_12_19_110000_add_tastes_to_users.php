<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sus gustos, para que quien le regala acierte: tallas, colores, si prefiere
 * cosas o experiencias, lo que le encanta y lo que mejor no, y sus categorías
 * favoritas del catálogo.
 *
 * Todo lo suelto va en un json: se lee y se guarda entero, junto, y nunca se
 * busca por dentro. Las categorías van en su tabla porque apuntan a las del
 * catálogo, y si una se borra se va sola de los gustos de todos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('tastes')->nullable()->after('birthday_day');
        });

        Schema::create('category_user', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->primary(['user_id', 'category_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('category_user');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('tastes');
        });
    }
};
