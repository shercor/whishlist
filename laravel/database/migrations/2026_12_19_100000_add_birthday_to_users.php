<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * El cumpleaños, si la persona quiere darlo: el día y el mes, sin el año.
 *
 * Sin año porque para regalar basta saber cuándo, y la edad es un dato que mucha
 * gente no quiere mostrar (ni hace falta pedirle a nadie). Dos columnas y no una
 * fecha: una fecha obliga a inventar un año, y así ordenar por «el próximo
 * cumpleaños» es ordenar por mes y día.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedTinyInteger('birthday_month')->nullable()->after('is_private');
            $table->unsignedTinyInteger('birthday_day')->nullable()->after('birthday_month');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['birthday_month', 'birthday_day']);
        });
    }
};
