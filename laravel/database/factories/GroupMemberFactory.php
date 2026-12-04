<?php

namespace Database\Factories;

use App\Enums\GroupMemberStatus;
use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GroupMember>
 */
class GroupMemberFactory extends Factory
{
    protected $model = GroupMember::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'group_id' => Group::factory(),
            'user_id' => User::factory(),
            'invited_by_id' => User::factory(),
            // Invitado por defecto: que un test tenga que decir explícitamente
            // que aceptó para que el grupo abra algo.
            'status' => GroupMemberStatus::PENDING->label(),
            'is_admin' => false,
            'responded_at' => null,
        ];
    }

    public function accepted(): static
    {
        return $this->state(fn () => [
            'status' => GroupMemberStatus::ACCEPTED->label(),
            'responded_at' => now(),
        ]);
    }
}
