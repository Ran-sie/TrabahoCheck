<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/** Makes a user an admin (or back to a normal user): php artisan user:role you@example.com admin */
class SetUserRole extends Command
{
    protected $signature = 'user:role {email} {role : user or admin}';

    protected $description = 'Set the role of a user (user or admin)';

    public function handle(): int
    {
        $role = (string) $this->argument('role');
        if (! in_array($role, User::ROLES, true)) {
            $this->error('The role must be one of: '.implode(', ', User::ROLES));

            return self::FAILURE;
        }

        $user = User::where('email', $this->argument('email'))->first();
        if (! $user) {
            $this->error('No user has that email.');

            return self::FAILURE;
        }

        $user->forceFill(['role' => $role])->save();
        $this->info("{$user->email} is now {$role}.");

        return self::SUCCESS;
    }
}
