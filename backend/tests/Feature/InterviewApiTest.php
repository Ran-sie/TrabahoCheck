<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class InterviewApiTest extends TestCase
{
    use RefreshDatabase;

    private const ID = 'abcdefghijklmnopqrstuvwxyz012345';

    private function aiOn(): void
    {
        config(['services.ai.key' => 'test', 'services.ai.base_url' => 'https://ai.test/v1', 'services.ai.model' => 'm']);
    }

    private function login(): array
    {
        $token = $this->postJson('/api/register', [
            'name' => 'Juan', 'email' => 'juan@example.com', 'password' => 'secret-pass-1',
        ])->json('token');

        return ['Authorization' => "Bearer {$token}"];
    }

    private function savedCheck(): void
    {
        Cache::put('review:'.self::ID, ['text' => 'Hiring a virtual assistant. Must know Google Sheets.', 'score' => 5, 'critical' => false, 'flags' => []], now()->addHour());
    }

    private function fakeAi(array $body): void
    {
        Http::fake(['ai.test/*' => Http::response(['choices' => [['message' => ['content' => json_encode($body)]]]])]);
    }

    private function answer(string $text = 'I used Google Sheets daily to track 200 orders.'): array
    {
        return ['id' => self::ID, 'question' => 'How do you use Google Sheets?', 'answer' => $text];
    }

    public function test_it_requires_login(): void
    {
        $this->postJson('/api/interview/questions', ['id' => self::ID])->assertUnauthorized();
        $this->postJson('/api/interview/feedback', $this->answer())->assertUnauthorized();
    }

    public function test_it_writes_questions_for_the_job(): void
    {
        $this->aiOn();
        $this->savedCheck();
        $this->fakeAi(['questions' => array_fill(0, 7, [
            'en' => 'Tell me about yourself.', 'tl' => 'Ikuwento mo ang sarili mo.',
            'tip_en' => 'Keep it short.', 'tip_tl' => 'Gawing maikli.',
        ])]);

        $this->postJson('/api/interview/questions', ['id' => self::ID], $this->login())
            ->assertOk()
            ->assertJsonCount(5, 'questions')
            ->assertJsonPath('questions.0.question.tl', 'Ikuwento mo ang sarili mo.')
            ->assertJsonPath('questions.0.tip.en', 'Keep it short.');

        Http::assertSent(fn ($request) => str_contains($request['messages'][1]['content'], 'Google Sheets'));
    }

    public function test_it_scores_an_answer(): void
    {
        $this->aiOn();
        $this->savedCheck();
        $this->fakeAi([
            'score' => 8,
            'good' => [['en' => 'Specific number.', 'tl' => 'May numero.']],
            'improve' => [['en' => 'Say the result.', 'tl' => 'Sabihin ang resulta.']],
            'sample' => '<b>I tracked</b> 200 orders a day.',
        ]);

        $this->postJson('/api/interview/feedback', $this->answer(), $this->login())
            ->assertOk()
            ->assertJsonPath('score', 8)
            ->assertJsonPath('level', 'strong')
            ->assertJsonPath('good.0.en', 'Specific number.')
            ->assertJsonPath('improve.0.tl', 'Sabihin ang resulta.')
            ->assertJsonPath('sample', 'I tracked 200 orders a day.');

        // The answer is sent to the model inside its own tag.
        Http::assertSent(fn ($request) => str_contains($request['messages'][1]['content'], "<answer>\nI used Google Sheets daily"));
    }

    public function test_the_score_is_kept_between_0_and_10(): void
    {
        $this->aiOn();
        $this->savedCheck();
        $this->fakeAi(['score' => 55, 'good' => [], 'improve' => [], 'sample' => '']);

        $this->postJson('/api/interview/feedback', $this->answer(), $this->login())->assertOk()->assertJsonPath('score', 10);
    }

    public function test_it_rejects_bad_input(): void
    {
        $headers = $this->login();
        $this->savedCheck();

        $this->postJson('/api/interview/questions', ['id' => 'short'], $headers)->assertUnprocessable();
        $this->postJson('/api/interview/feedback', $this->answer(''), $headers)->assertUnprocessable();
        $this->postJson('/api/interview/feedback', $this->answer(str_repeat('a', 2001)), $headers)->assertUnprocessable();
    }

    public function test_it_says_when_the_check_has_expired(): void
    {
        $headers = $this->login();

        $this->postJson('/api/interview/questions', ['id' => self::ID], $headers)->assertNotFound()->assertJsonPath('code', 'expired');
        $this->postJson('/api/interview/feedback', $this->answer(), $headers)->assertNotFound()->assertJsonPath('code', 'expired');
    }

    public function test_it_says_when_the_ai_is_off_or_unusable(): void
    {
        $headers = $this->login();
        $this->savedCheck();

        $this->postJson('/api/interview/questions', ['id' => self::ID], $headers)->assertStatus(503)->assertJsonPath('code', 'unavailable');

        $this->aiOn();
        $this->fakeAi(['nothing' => true]);
        $this->postJson('/api/interview/feedback', $this->answer(), $headers)->assertStatus(503);
    }
}
