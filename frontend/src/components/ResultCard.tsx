import { useState } from 'react'
import { useLang } from '../lib/lang-context'
import type { CheckResult, RiskLevel, Severity } from '../lib/types'
import { useAiReview } from '../lib/use-ai-review'
import AiOpinion from './AiOpinion'
import Drawer from './Drawer'
import type { View } from './Header'
import Icon, { IconBadge, type IconName } from './Icon'
import InterviewCard from './InterviewCard'
import JobChat from './JobChat'
import JobFitCard from './JobFitCard'
import NextSteps from './NextSteps'

const COLORS: Record<RiskLevel, { color: string; tint: string; icon: IconName }> = {
  high: { color: 'var(--danger)', tint: 'var(--danger-tint)', icon: 'warning' },
  medium: { color: 'var(--warn)', tint: 'var(--warn-tint)', icon: 'warning' },
  low: { color: 'var(--ok)', tint: 'var(--ok-tint)', icon: 'check' },
}

const SEVERITY: Record<Severity, { color: string; tint: string }> = {
  high: { color: 'var(--danger)', tint: 'var(--danger-tint)' },
  medium: { color: 'var(--warn)', tint: 'var(--warn-tint)' },
  low: { color: 'var(--soft)', tint: 'var(--subtle)' },
}

type Tool = 'fit' | 'interview' | 'chat'

const CARD = 'flex flex-col gap-3 rounded-2xl border border-line-soft bg-card p-5 sm:p-6'
const BUTTON =
  'h-11 cursor-pointer rounded-[10px] border border-line-strong bg-card px-5 text-sm font-semibold hover:bg-subtle'

/** Circle around the score: the coloured part is the risk. */
const RING = 2 * Math.PI * 72

interface Props {
  result: CheckResult
  onReset: () => void
  onNavigate: (view: View) => void
}

export default function ResultCard({ result, onReset, onNavigate }: Props) {
  const { lang, t } = useLang()
  const [copied, setCopied] = useState(false)
  const [warned, setWarned] = useState(false)
  const [tool, setTool] = useState<Tool | null>(null)

  // The AI leads when it answers. If it is off or fails, the rule result stands in.
  const ai = useAiReview(result.review_id)
  const loading = ai.status === 'loading'
  const score = ai.review ? ai.review.final.score : result.score
  const level = ai.review ? ai.review.final.level : result.level
  const s = COLORS[level]
  const label = t.risk[level]
  const firstDomain = result.company[0]
  const reviewId = result.review_id

  // The job tools open in a side panel. Fit and interview are hidden for likely scams.
  const tools: { id: Tool; icon: IconName; title: string; text: string; button: string; primary: boolean }[] = [
    ...(ai.review && level !== 'high'
      ? [{ id: 'fit' as const, icon: 'briefcase' as const, title: t.fitTitle, text: t.fitText, button: t.fitOpen, primary: true }]
      : []),
    ...(level !== 'high'
      ? [{ id: 'interview' as const, icon: 'mic' as const, title: t.ivTitle, text: t.ivShort, button: t.ivOpen, primary: false }]
      : []),
    { id: 'chat', icon: 'chat', title: t.chatTitle, text: t.chatShort, button: t.chatOpen, primary: level === 'high' },
  ]

  /** Leaving the page from inside a panel closes the panel first. */
  function go(view: View) {
    setTool(null)
    onNavigate(view)
  }

  async function copyResult() {
    const lines = [
      t.copyHeader(score, label),
      ...result.flags.map((f) => {
        const title = lang === 'tl' ? f.tl.title : f.title
        return `- ${title}${f.evidence ? ` ("${f.evidence}")` : ''}`
      }),
      t.copyFooter,
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard can be blocked; nothing else to do.
    }
  }

  async function copyWarning() {
    const lines = [
      t.warnHeader(score),
      ...result.flags.slice(0, 3).map((f) => `- ${lang === 'tl' ? f.tl.title : f.title}`),
      t.warnFooter,
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setWarned(true)
      setTimeout(() => setWarned(false), 2000)
    } catch {
      // Clipboard can be blocked; nothing else to do.
    }
  }

  return (
    <section aria-live="polite" aria-labelledby="result-title" className="fade-up mt-8 flex flex-col gap-6">
      <div
        className="flex flex-col items-start gap-6 rounded-[20px] border bg-card p-6 sm:flex-row sm:items-center sm:gap-8 sm:p-8"
        style={{ borderColor: loading ? 'var(--line-soft)' : s.tint }}
      >
        <div className="relative h-[168px] w-[168px] flex-none self-center sm:self-auto">
          <svg width="168" height="168" viewBox="0 0 168 168" aria-hidden="true" className={loading ? 'animate-pulse' : undefined}>
            <circle cx="84" cy="84" r="72" fill="none" stroke="var(--track)" strokeWidth="16" />
            {!loading && (
              <circle
                cx="84"
                cy="84"
                r="72"
                fill="none"
                stroke={s.color}
                strokeWidth="16"
                strokeLinecap="round"
                className="ring-draw"
                strokeDasharray={`${(Math.max(score, 1) / 100) * RING} ${RING}`}
                transform="rotate(-90 84 84)"
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-[44px] leading-none font-extrabold tracking-[-0.04em]" style={{ color: loading ? 'var(--muted)' : s.color }}>
              {loading ? '…' : `${score}%`}
            </div>
            <div className="mt-1 text-xs font-semibold text-muted">{t.riskWord}</div>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          {loading ? (
            <>
              <div className="text-sm font-semibold text-muted">{t.result}</div>
              <p role="status" className="animate-pulse text-base text-muted">
                {t.aiLoading}
              </p>
            </>
          ) : (
            <>
              <div
                className="flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold"
                style={{ background: s.tint, color: s.color }}
              >
                <Icon name={s.icon} size={16} strokeWidth={2.5} />
                {t.levelShort[level]}
              </div>
              <h2 id="result-title" className="text-2xl leading-tight font-extrabold tracking-tight sm:text-[30px]">
                {t.verdictTitle[level]}
              </h2>
              <p className="text-base leading-relaxed text-soft">
                {t.verdict[level]} {ai.review && <span className="text-muted">{t.mainByAi}</span>}
              </p>
              <ul className="flex flex-wrap gap-2 text-[13px] font-semibold">
                <li
                  className="rounded-[10px] px-3 py-2"
                  style={
                    result.flags.length === 0
                      ? { background: 'var(--ok-tint)', color: 'var(--ok)' }
                      : { background: SEVERITY[result.flags[0].severity].tint, color: SEVERITY[result.flags[0].severity].color }
                  }
                >
                  {t.factFlags(result.flags.length)}
                </li>
                {result.positives.length > 0 && <li className="rounded-[10px] bg-ok-tint px-3 py-2 text-ok">{t.factGood(result.positives.length)}</li>}
                {firstDomain && (
                  <li className="rounded-[10px] bg-subtle px-3 py-2 text-soft">
                    {firstDomain.domain}: {t.companyAge(firstDomain.age_days, firstDomain.exists)}
                  </li>
                )}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          {ai.review && <AiOpinion review={ai.review} />}

          <div className={CARD}>
            <h2 className="text-lg font-bold">{t.flagsTitle(result.flags.length)}</h2>
            {result.flags.length === 0 && <p className="text-sm text-soft">{t.noFlags}</p>}
            {result.flags.map((flag) => {
              const sev = SEVERITY[flag.severity]
              const title = lang === 'tl' ? flag.tl.title : flag.title
              const detail = lang === 'tl' ? flag.tl.detail : flag.detail
              return (
                <div key={flag.title} className="flex gap-3.5 rounded-xl p-4" style={{ background: sev.tint }}>
                  <span className="mt-0.5 flex-none" style={{ color: sev.color }}>
                    <Icon name="warning" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-[15px] font-bold">{title}</div>
                      <span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold" style={{ color: sev.color }}>
                        {t.severity[flag.severity]}
                      </span>
                    </div>
                    <div className="text-sm leading-normal text-soft">{detail}</div>
                    {flag.evidence && (
                      <div className="text-[13px] text-muted">
                        {t.weSaw} <span className="font-semibold break-words text-ink">“{flag.evidence}”</span>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <NextSteps level={level} />

          {(result.positives.length > 0 || result.company.length > 0) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {result.positives.length > 0 && (
                <div className={CARD}>
                  <h2 className="text-base font-bold">{t.goodSigns}</h2>
                  <ul className="flex flex-col gap-1.5 text-sm text-ok">
                    {result.positives.map((p) => (
                      <li key={p.en} className="flex gap-2">
                        <Icon name="check" size={18} strokeWidth={2.5} className="mt-px flex-none" />
                        {p[lang]}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {result.company.length > 0 && (
                <div className={CARD}>
                  <h2 className="text-base font-bold">{t.companyTitle}</h2>
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {result.company.map((c) => (
                      <li key={c.domain} className="flex flex-wrap justify-between gap-x-3">
                        <span className="font-semibold break-all">{c.domain}</span>
                        <span className="text-soft">{t.companyAge(c.age_days, c.exists)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[13px] text-muted">{t.companyHint}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={onReset} className={BUTTON}>
              {t.checkAnother}
            </button>
            <button type="button" onClick={copyResult} className={BUTTON}>
              {copied ? t.copied : t.copyResult}
            </button>
            {level !== 'low' && (
              <button type="button" onClick={copyWarning} className={BUTTON}>
                {warned ? t.copied : t.copyWarning}
              </button>
            )}
          </div>
          <p className="text-[13px] leading-normal text-muted">{t.disclaimer}</p>
        </div>

        {reviewId && (
          <aside aria-label={t.toolsTitle} className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 lg:sticky lg:top-24">
            <p className="text-[13px] font-bold tracking-[0.08em] text-muted uppercase">{t.toolsTitle}</p>
            {tools.map((x) => (
              <div key={x.id} className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-card p-4">
                <div className="flex items-start gap-3">
                  <IconBadge name={x.icon} size={40} />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <h3 className="text-[15px] font-bold">{x.title}</h3>
                    <p className="text-[13px] leading-snug text-soft">{x.text}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTool(x.id)}
                  aria-haspopup="dialog"
                  className={`flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] text-sm font-semibold ${
                    x.primary ? 'bg-brand text-white hover:bg-brand-hover' : 'border border-line-strong bg-card hover:bg-subtle'
                  }`}
                >
                  {x.button}
                  <Icon name="arrow" size={16} />
                </button>
              </div>
            ))}
          </aside>
        )}
      </div>

      {reviewId &&
        tools.map((x) => (
          <Drawer key={x.id} open={tool === x.id} title={x.title} icon={x.icon} closeLabel={t.closePanel} onClose={() => setTool(null)}>
            {x.id === 'fit' && <JobFitCard reviewId={reviewId} onNavigate={go} />}
            {x.id === 'interview' && <InterviewCard reviewId={reviewId} onNavigate={go} />}
            {x.id === 'chat' && <JobChat reviewId={reviewId} onNavigate={go} />}
          </Drawer>
        ))}
    </section>
  )
}
