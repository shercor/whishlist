<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * De qué cumpleaños ya se avisó a su gente, para no avisar dos veces: la fecha
 * del cumpleaños (con su año) del aviso de la semana antes y del aviso del día.
 * Con la fecha y no con un «ya avisé», el del año siguiente vuelve a avisarse solo.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->date('birthday_reminded_for')->nullable()->after('tastes');
            $table->date('birthday_celebrated_for')->nullable()->after('birthday_reminded_for');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['birthday_reminded_for', 'birthday_celebrated_for']);
        });
    }
};
