<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * The owner's admin page: a few numbers, the list of accounts, and ways to
 * remove an account or change its role. Every route here is behind the
 * "admin" middleware. Profiles and resumes are not shown, only what is needed
 * to manage accounts.
 */
class AdminController extends Controller
{
    private const PER_PAGE = 20;

    public function stats(): JsonResponse
    {
        return response()->json([
            'users' => User::count(),
            'new_this_week' => User::where('created_at', '>=', now()->subWeek())->count(),
            'with_resume' => User::whereNotNull('resume_path')->count(),
            'admins' => User::where('role', 'admin')->count(),
        ]);
    }

    public function users(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
            'role' => ['nullable', Rule::in(User::ROLES)],
            'resume' => ['nullable', Rule::in(['yes', 'no'])],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'name'])],
        ]);

        $query = User::query();
        if (filled($data['search'] ?? null)) {
            $term = '%'.mb_strtolower($data['search']).'%';
            $query->where(fn ($q) => $q->whereRaw('lower(name) like ?', [$term])->orWhereRaw('lower(email) like ?', [$term]));
        }
        if (filled($data['role'] ?? null)) {
            $query->where('role', $data['role']);
        }
        if (filled($data['resume'] ?? null)) {
            $data['resume'] === 'yes' ? $query->whereNotNull('resume_path') : $query->whereNull('resume_path');
        }

        match ($data['sort'] ?? 'newest') {
            'oldest' => $query->orderBy('created_at')->orderBy('id'),
            'name' => $query->orderByRaw('lower(name)')->orderBy('id'),
            default => $query->orderByDesc('created_at')->orderByDesc('id'),
        };

        $page = $query->paginate(self::PER_PAGE, ['id', 'name', 'email', 'role', 'resume_path', 'created_at']);

        return response()->json([
            'users' => collect($page->items())->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'has_resume' => $user->resume_path !== null,
                'joined' => $user->created_at?->toIso8601String(),
            ]),
            'page' => $page->currentPage(),
            'last_page' => $page->lastPage(),
            'total' => $page->total(),
        ]);
    }

    public function updateRole(Request $request, User $user): JsonResponse
    {
        $data = $request->validate(['role' => ['required', Rule::in(User::ROLES)]]);

        // Stops the owner from locking themselves out by mistake.
        if ($user->is($request->user())) {
            return response()->json(['message' => 'You cannot change your own role.', 'code' => 'self'], 422);
        }

        $user->forceFill(['role' => $data['role']])->save();

        return response()->json(['ok' => true, 'role' => $user->role]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->is($request->user())) {
            return response()->json(['message' => 'You cannot delete your own account here.', 'code' => 'self'], 422);
        }

        if ($user->resume_path) {
            Storage::delete($user->resume_path);
        }
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['ok' => true]);
    }
}
