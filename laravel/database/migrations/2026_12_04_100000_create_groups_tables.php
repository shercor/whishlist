<?php

use App\Enums\GroupMemberStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Grupos de personas que ven las listas públicas de las demás sin tener que
     * seguirse una por una.
     */
    public function up(): void
    {
        Schema::create('groups', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60);
            // El enlace para unirse: conocerlo es el permiso.
            $table->string('invite_token', 32)->unique();
            $table->timestamps();
        });

        Schema::create('group_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Sin valor si creó el grupo o entró con el enlace.
            $table->foreignId('invited_by_id')->nullable()->constrained('users')->nullOnDelete();

            // Una invitación no abre nada hasta que la persona acepta.
            $table->string('status', 15)->default(GroupMemberStatus::PENDING->label());
            $table->boolean('is_admin')->default(false);
            $table->timestamp('responded_at')->nullable();

            $table->timestamps();

            $table->unique(['group_id', 'user_id']);
            // «Mis grupos» y «mis invitaciones».
            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('group_members');
        Schema::dropIfExists('groups');
    }
};
