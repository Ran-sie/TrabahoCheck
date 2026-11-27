<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserRoleTest extends TestCase
{
    use RefreshDatabase;

    private function register(array $over = [])
    {
        return $this->postJson('/api/register', array_merge([
            'name' => 'Juan', 'email' => 'juan@example.com', 'password' => 'secret-pass-1',
        ], $over));
    }

    public function test_new_users_are_normal_users(): void
    {
        $this->register()->assertCreated()->assertJsonPath('user.role', 'user');

        $this->assertFalse(User::first()->isAdmin());
    }

    public function test_nobody_can_make_themselves_admin_from_the_forms(): void
    {
        $token = $this->register(['role' => 'admin'])->json('token');
        $this->assertSame('user', User::first()->role);

        $this->putJson('/api/me', ['name' => 'Juan', 'email' => 'juan@example.com', 'role' => 'admin'], ['Authorization' => "Bearer {$token}"])
            ->assertOk();
        $this->assertSame('user', User::first()->fresh()->role);
    }

    public function test_the_owner_can_set_a_role_with_a_command(): void
    {
        $this->register();

        $this->artisan('user:role', ['email' => 'juan@example.com', 'role' => 'admin'])->assertSuccessful();
        $this->assertTrue(User::first()->fresh()->isAdmin());

        $this->artisan('user:role', ['email' => 'juan@example.com', 'role' => 'boss'])->assertFailed();
        $this->artisan('user:role', ['email' => 'nobody@example.com', 'role' => 'admin'])->assertFailed();
    }
}
