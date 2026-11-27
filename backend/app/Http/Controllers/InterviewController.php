<?php

namespace App\Http\Controllers;

use App\Services\InterviewCoach;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * Practice interview for a checked job. The job post is read from the same
 * short-lived cache entry as the AI review; answers are never stored.
 */
class InterviewController extends Controller
{
    /** Interview questions for the job, each with a tip. */
    public function questions(Request $request, InterviewCoach $coach): JsonResponse
    {
        $data = $request->validate(['id' => ['required', 'string', 'size:32', 'alpha_num']]);

        $saved = Cache::get('review:'.$data['id']);
        if (! is_array($saved)) {
            return $this->expired();
        }

        $questions = $coach->questions((string) $saved['text'], $request->user());

        return $questions === null ? $this->unavailable() : response()->json(['questions' => $questions]);
    }

    /** A score, good points, fixes and a better sample answer for one typed answer. */
    public function feedback(Request $request, InterviewCoach $coach): JsonResponse
    {
        $data = $request->validate([
            'id' => ['required', 'string', 'size:32', 'alpha_num'],
            'question' => ['required', 'string', 'max:'.InterviewCoach::MAX_QUESTION_CHARS],
            'answer' => ['required', 'string', 'max:'.InterviewCoach::MAX_ANSWER_CHARS],
        ]);

        $saved = Cache::get('review:'.$data['id']);
        if (! is_array($saved)) {
            return $this->expired();
        }

        $feedback = $coach->feedback((string) $saved['text'], $request->user(), $data['question'], $data['answer']);

        return $feedback === null ? $this->unavailable() : response()->json($feedback);
    }

    private function expired(): JsonResponse
    {
        return response()->json(['message' => 'This check has expired.', 'code' => 'expired'], 404);
    }

    private function unavailable(): JsonResponse
    {
        return response()->json(['message' => 'The practice interview is not available right now.', 'code' => 'unavailable'], 503);
    }
}
