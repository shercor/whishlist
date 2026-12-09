<?php

namespace Database\Factories;

use App\Models\Group;
use App\Models\SecretSanta;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SecretSanta>
 */
class SecretSantaFactory extends Factory
{
    protected $model = SecretSanta::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'group_id' => Group::factory(),
            'created_by_id' => null,
            'name' => 'Navidad '.now()->year,
            'budget' => 20000,
            'exchange_date' => now()->addDays(20)->toDateString(),
            'drawn_at' => null,
        ];
    }
}
