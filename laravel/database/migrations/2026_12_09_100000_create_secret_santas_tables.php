<?php

use App\Enums\ParticipantStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Amigos secretos dentro de un grupo: se sortea quién le regala a quién, y
     * solo lo sabe quien regala.
     */
    public function up(): void
    {
        Schema::create('secret_santas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 60);
            // En pesos chilenos, sin decimales.
            $table->unsignedInteger('budget')->nullable();
            $table->date('exchange_date')->nullable();
            // Sin valor mientras se suma gente; con valor, ya hay a quién regalarle.
            $table->timestamp('drawn_at')->nullable();
            // El recordatorio de unos días antes sale una sola vez.
            $table->timestamp('reminded_at')->nullable();
            $table->timestamps();
        });

        Schema::create('secret_santa_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('secret_santa_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status', 15)->default(ParticipantStatus::PENDING->label());
            // La lista que ve quien le regala, aunque sea privada.
            $table->foreignId('wishlist_id')->nullable()->constrained()->nullOnDelete();
            // A quién le regala. Es secreto: solo se le muestra a esta persona.
            $table->foreignId('gives_to_id')->nullable()->constrained('secret_santa_participants')->nullOnDelete();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            $table->unique(['secret_santa_id', 'user_id']);
            // Dos personas no pueden regalarle a la misma.
            $table->unique('gives_to_id');
            // «Por responder» y «mis amigos secretos».
            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('secret_santa_participants');
        Schema::dropIfExists('secret_santas');
    }
};
