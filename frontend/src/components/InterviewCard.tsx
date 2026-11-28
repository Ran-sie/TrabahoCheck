import { useState, type FormEvent } from 'react'
import { fetchInterviewFeedback, fetchInterviewQuestions, type InterviewProblem } from '../lib/auth-api'
import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import type { AnswerLevel, InterviewFeedback, InterviewQuestion } from '../lib/types'
import type { View } from './Header'
import Icon, { IconBadge } from './Icon'

const COLORS: Record<AnswerLevel, { color: string; tint: string }> = {
  strong: { color: 'var(--ok)', tint: 'var(--ok-tint)' },
  okay: { color: 'var(--warn)', tint: 'var(--warn-tint)' },
  weak: { color: 'var(--danger)', tint: 'var(--danger-tint)' },
}

const MAX_ANSWER = 2000

const BUTTON =
  'h-11 w-fit cursor-pointer rounded-[10px] border border-line-strong bg-card px-5 text-sm font-semibold hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50'
const PRIMARY =
  'h-11 w-fit cursor-pointer rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50'

const levelOf = (score: number): AnswerLevel => (score >= 7 ? 'strong' : score >= 4 ? 'okay' : 'weak')

interface Props {
  /** The id of the finished check; the server reads the job post from it. */
  reviewId: string
  onNavigate: (view: View) => void
}

/** Practice interview: AI questions for this job, then a score and tips for each typed answer. */
export default function InterviewCard({ reviewId, onNavigate }: Props) {
  const { lang, t } = useLang()
  const { status } = useAuth()
  const [questions, setQuestions] = useState<InterviewQuestion[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [index, setIndex] = useState(0)
  const [draft, setDraft] = useState('')
  const [showTip, setShowTip] = useState(false)
  const [checking, setChecking] = useState(false)
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const [problem, setProblem] = useState<InterviewProblem | null>(null)

  function problemText(code: InterviewProblem): string {
    if (code === 'expired') return t.ivExpired
    if (code === 'limit') return t.ivLimit
    if (code === 'network') return t.errNetwork
    if (code === 'login') return t.ivLoginHint
    return t.ivUnavailable
  }

  async function start() {
    setLoading(true)
    setProblem(null)
    const result = await fetchInterviewQuestions(reviewId)
    setLoading(false)
    if (!result.ok) {
      setProblem(result.code)
      return
    }
    setQuestions(result.data)
    setIndex(0)
    setScores([])
    setDraft('')
    setFeedback(null)
    setShowTip(false)
    setDone(false)
  }

  async function check(e: FormEvent) {
    e.preventDefault()
    if (!questions || draft.trim() === '' || checking) return
    setChecking(true)
    setProblem(null)
    const result = await fetchInterviewFeedback(reviewId, questions[index].question.en, draft.trim())
    setChecking(false)
    if (!result.ok) {
      setProblem(result.code)
      return
    }
    setFeedback(result.data)
    // Keep the best try for each question.
    setScores((old) => {
      const next = [...old]
      next[index] = Math.max(next[index] ?? 0, result.data.score)
      return next
    })
  }

  function next() {
    setFeedback(null)
    setDraft('')
    setShowTip(false)
    setProblem(null)
    if (questions && index + 1 < questions.length) setIndex(index + 1)
    else setDone(true)
  }

  function retry() {
    setFeedback(null)
    setProblem(null)
  }

  let body
  if (status !== 'in') {
    body = (
      <>
        <p className="text-sm leading-normal text-soft">{t.ivLoginHint}</p>
        <button type="button" onClick={() => onNavigate('login')} className={BUTTON}>
          {t.login}
        </button>
      </>
    )
  } else if (!questions) {
    body = (
      <>
        <p className="text-sm leading-normal text-soft">{t.ivText}</p>
        {loading ? (
          <p role="status" className="animate-pulse text-sm text-muted">
            {t.ivLoading}
          </p>
        ) : (
          problem !== 'expired' && (
            <button type="button" onClick={start} className={PRIMARY.replace('w-fit', 'w-full')}>
              {t.ivStart}
            </button>
          )
        )}
      </>
    )
  } else if (done) {
    const average = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0
    const level = levelOf(average)
    const { color } = COLORS[level]
    body = (
      <>
        <div className="flex flex-col gap-1">
          <div className="text-sm font-semibold">{t.ivDoneTitle}</div>
          <div className="text-3xl leading-none font-bold tracking-tight" style={{ color }}>
            {t.ivAverage(average.toFixed(1))}
          </div>
        </div>
        <p className="text-sm leading-normal text-soft">{t.ivDoneText[level]}</p>
        <ol className="flex flex-col gap-2">
          {questions.map((q, i) => {
            const score = scores[i] ?? 0
            const c = COLORS[levelOf(score)]
            return (
              <li key={i} className="flex items-start justify-between gap-3 rounded-[10px] border border-line px-3 py-2 text-sm">
                <span className="text-soft">
                  {i + 1}. {q.question[lang]}
                </span>
                <span className="flex-none rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: c.tint, color: c.color }}>
                  {score}/10
                </span>
              </li>
            )
          })}
        </ol>
        <button type="button" onClick={start} disabled={loading} className={BUTTON}>
          {loading ? t.ivLoading : t.ivRestart}
        </button>
      </>
    )
  } else {
    const q = questions[index]
    const last = index + 1 === questions.length
    body = (
      <>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-muted">
            <span>{t.ivProgress(index + 1, questions.length)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-track">
            <div className="h-full rounded-full bg-brand" style={{ width: `${((index + (feedback ? 1 : 0)) / questions.length) * 100}%` }} />
          </div>
        </div>

        <p className="text-base leading-normal font-semibold text-ink">{q.question[lang]}</p>

        {q.tip[lang] && !feedback && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              aria-expanded={showTip}
              onClick={() => setShowTip((v) => !v)}
              className="w-fit cursor-pointer text-sm font-semibold text-brand hover:underline"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon name="lightbulb" size={16} />
                {showTip ? t.ivHideTip : t.ivShowTip}
              </span>
            </button>
            {showTip && <p className="rounded-[10px] bg-page px-3 py-2 text-sm leading-normal text-soft">{q.tip[lang]}</p>}
          </div>
        )}

        {!feedback ? (
          <form onSubmit={check} className="flex flex-col gap-3">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={5}
              maxLength={MAX_ANSWER}
              disabled={checking}
              placeholder={t.ivPlaceholder}
              aria-label={t.ivYourAnswer}
              className="w-full resize-y rounded-[10px] border border-line-strong bg-card px-3 py-2.5 text-sm leading-normal"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={checking || draft.trim() === ''} className={PRIMARY}>
                {t.ivSubmit}
              </button>
              {checking && (
                <span role="status" className="animate-pulse text-sm text-muted">
                  {t.ivChecking}
                </span>
              )}
              <span className="ml-auto text-xs text-muted">
                {draft.length}/{MAX_ANSWER}
              </span>
            </div>
          </form>
        ) : (
          <Feedback feedback={feedback} answer={draft} />
        )}

        {feedback && (
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={next} className={PRIMARY}>
              {last ? t.ivFinish : t.ivNext}
            </button>
            <button type="button" onClick={retry} className={BUTTON}>
              {t.ivRetry}
            </button>
          </div>
        )}
      </>
    )
  }

  return (
    <section aria-labelledby="interview" className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-card p-5">
      <div className="flex items-center gap-2.5">
        <IconBadge name="mic" size={36} />
        <h2 id="interview" className="text-base font-bold">
          {t.ivTitle}
        </h2>
      </div>
      {body}
      {problem && (
        <p role="alert" className="rounded-[10px] bg-warn-tint px-3 py-2 text-sm text-warn">
          {problemText(problem)}
        </p>
      )}
      {questions && status === 'in' && <p className="text-xs text-muted">{t.ivNote}</p>}
    </section>
  )
}

function Feedback({ feedback, answer }: { feedback: InterviewFeedback; answer: string }) {
  const { lang, t } = useLang()
  const { color } = COLORS[feedback.level]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="text-xs font-semibold text-muted">{t.ivYourAnswer}</div>
        <p className="rounded-[10px] bg-page px-3 py-2 text-sm leading-normal whitespace-pre-wrap text-soft">{answer}</p>
      </div>

      <div className="flex flex-wrap items-baseline gap-3">
        <div className="text-3xl leading-none font-bold tracking-tight" style={{ color }}>
          {feedback.score}/10
        </div>
        <div className="text-base font-semibold" style={{ color }}>
          {t.ivLevel[feedback.level]}
        </div>
      </div>

      {feedback.good.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="text-sm font-semibold">{t.ivGood}</div>
          <ul className="flex flex-col gap-1 rounded-[10px] bg-ok-tint px-4 py-3 text-sm text-ok">
            {feedback.good.map((p) => (
              <li key={p.en}>✓ {p[lang]}</li>
            ))}
          </ul>
        </div>
      )}

      {feedback.improve.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="text-sm font-semibold">{t.ivImprove}</div>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-normal text-soft">
            {feedback.improve.map((p) => (
              <li key={p.en}>{p[lang]}</li>
            ))}
          </ul>
        </div>
      )}

      {feedback.sample && (
        <div className="flex flex-col gap-1 rounded-[10px] border border-line p-3">
          <div className="text-sm font-semibold">{t.ivSample}</div>
          <p className="text-sm leading-normal whitespace-pre-wrap text-soft">{feedback.sample}</p>
        </div>
      )}
    </div>
  )
}
