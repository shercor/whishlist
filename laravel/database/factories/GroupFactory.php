<?php

namespace Database\Factories;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Group>
 */
class GroupFactory extends Factory
{
    protected $model = Group::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => 'Familia '.fake()->lastName(),
            'invite_token' => Str::random(32),
        ];
    }

    /**
     * Con estas personas adentro, ya aceptadas.
     */
    public function withMembers(User ...$users): static
    {
        return $this->afterCreating(function (Group $group) use ($users) {
            foreach ($users as $user) {
                GroupMember::factory()->accepted()->create(['group_id' => $group->id, 'user_id' => $user->id]);
            }
        });
    }

    public function withAdmin(User $user): static
    {
        return $this->afterCreating(fn (Group $group) => GroupMember::factory()->accepted()->create([
            'group_id' => $group->id,
            'user_id' => $user->id,
            'is_admin' => true,
        ]));
    }
}
