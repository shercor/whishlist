<?php

namespace Database\Factories;

use App\Enums\ParticipantStatus;
use App\Models\SecretSanta;
use App\Models\SecretSantaParticipant;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SecretSantaParticipant>
 */
class SecretSantaParticipantFactory extends Factory
{
    protected $model = SecretSantaParticipant::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'secret_santa_id' => SecretSanta::factory(),
            'user_id' => User::factory(),
            // Sin responder por defecto: que un test diga explícitamente que participa.
            'status' => ParticipantStatus::PENDING->label(),
        ];
    }

    public function accepted(): static
    {
        return $this->state(fn () => ['status' => ParticipantStatus::ACCEPTED->label(), 'responded_at' => now()]);
    }
}
