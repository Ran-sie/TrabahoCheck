<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    /** Registers a user and returns [user, auth headers]. */
    private function account(string $email, string $role = 'user'): array
    {
        $token = $this->postJson('/api/register', [
            'name' => ucfirst(strtok($email, '@')), 'email' => $email, 'password' => 'secret-pass-1',
        ])->json('token');
        $user = User::where('email', $email)->first();
        $user->forceFill(['role' => $role])->save();

        return [$user, ['Authorization' => "Bearer {$token}"]];
    }

    public function test_only_admins_can_use_the_admin_api(): void
    {
        [$juan] = $this->account('juan@example.com');
        [, $user] = $this->account('maria@example.com');

        $this->getJson('/api/admin/stats')->assertUnauthorized();
        $this->getJson('/api/admin/stats', $user)->assertForbidden();
        $this->getJson('/api/admin/users', $user)->assertForbidden();
        $this->putJson("/api/admin/users/{$juan->id}/role", ['role' => 'admin'], $user)->assertForbidden();
        $this->deleteJson("/api/admin/users/{$juan->id}", [], $user)->assertForbidden();

        $this->assertSame('user', $juan->fresh()->role);
        $this->assertNotNull($juan->fresh());
    }

    public function test_an_admin_sees_stats_and_users(): void
    {
        [, $admin] = $this->account('owner@example.com', 'admin');
        $this->account('juan@example.com');

        $this->getJson('/api/admin/stats', $admin)
            ->assertOk()
            ->assertJsonPath('users', 2)
            ->assertJsonPath('new_this_week', 2)
            ->assertJsonPath('admins', 1);

        $this->getJson('/api/admin/users', $admin)
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonStructure(['users' => [['id', 'name', 'email', 'role', 'has_resume', 'joined']]])
            ->assertJsonMissingPath('users.0.password');

        $this->getJson('/api/admin/users?search=JUAN', $admin)
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('users.0.email', 'juan@example.com');
    }

    public function test_an_admin_can_filter_and_sort_users(): void
    {
        [, $admin] = $this->account('owner@example.com', 'admin');
        [$juan] = $this->account('juan@example.com');
        $this->account('ana@example.com');
        $juan->forceFill(['resume_path' => 'resumes/juan.pdf'])->save();

        $this->getJson('/api/admin/users?role=admin', $admin)->assertJsonPath('total', 1)->assertJsonPath('users.0.email', 'owner@example.com');
        $this->getJson('/api/admin/users?role=user', $admin)->assertJsonPath('total', 2);
        $this->getJson('/api/admin/users?resume=yes', $admin)->assertJsonPath('total', 1)->assertJsonPath('users.0.email', 'juan@example.com');
        $this->getJson('/api/admin/users?resume=no', $admin)->assertJsonPath('total', 2);
        $this->getJson('/api/admin/users?sort=name', $admin)->assertJsonPath('users.0.name', 'Ana');
        $this->getJson('/api/admin/users?sort=oldest', $admin)->assertJsonPath('users.0.email', 'owner@example.com');
        $this->getJson('/api/admin/users?role=boss', $admin)->assertUnprocessable();
    }

    public function test_an_admin_can_change_a_role_but_not_their_own(): void
    {
        [$owner, $admin] = $this->account('owner@example.com', 'admin');
        [$juan] = $this->account('juan@example.com');

        $this->putJson("/api/admin/users/{$juan->id}/role", ['role' => 'admin'], $admin)->assertOk();
        $this->assertTrue($juan->fresh()->isAdmin());

        $this->putJson("/api/admin/users/{$juan->id}/role", ['role' => 'boss'], $admin)->assertUnprocessable();
        $this->putJson("/api/admin/users/{$owner->id}/role", ['role' => 'user'], $admin)->assertUnprocessable();
        $this->assertTrue($owner->fresh()->isAdmin());
    }

    public function test_an_admin_can_delete_an_account_with_its_resume_and_logins(): void
    {
        Storage::fake();
        [$owner, $admin] = $this->account('owner@example.com', 'admin');
        [$juan, $juanAuth] = $this->account('juan@example.com');
        Storage::put('resumes/juan.pdf', 'pdf');
        $juan->forceFill(['resume_path' => 'resumes/juan.pdf'])->save();

        $this->deleteJson("/api/admin/users/{$juan->id}", [], $admin)->assertOk();

        $this->assertNull(User::find($juan->id));
        Storage::assertMissing('resumes/juan.pdf');
        $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $juan->id]);

        // The admin cannot delete themselves from here.
        $this->deleteJson("/api/admin/users/{$owner->id}", [], $admin)->assertUnprocessable();
        $this->assertNotNull($owner->fresh());
    }
}
