import { useEffect, useRef, useState, type FormEvent } from 'react'
import { sendChat, type ChatMessage } from '../lib/auth-api'
import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import type { View } from './Header'
import Icon, { IconBadge } from './Icon'

const MAX_CHARS = 1000

interface Props {
  /** The id of the finished check; the server reads the job post from it. */
  reviewId: string
  onNavigate: (view: View) => void
}

/** "Ask about this job": a chat with the AI under the result of a check. */
export default function JobChat({ reviewId, onNavigate }: Props) {
  const { lang, t } = useLang()
  const { status } = useAuth()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  // Keep the newest message in view inside the chat box (not the whole page).
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
  }, [messages, sending, error])

  async function ask(text: string) {
    const question = text.trim().slice(0, MAX_CHARS)
    if (question === '' || sending || expired) return
    const next: ChatMessage[] = [...messages, { role: 'user', content: question }]
    setMessages(next)
    setDraft('')
    setError(null)
    setSending(true)

    const result = await sendChat(next, reviewId, lang)
    setSending(false)
    if (result.ok) {
      setMessages([...next, { role: 'assistant', content: result.reply }])
      return
    }
    // Put the question back so the user can send it again.
    setMessages(messages)
    setDraft(question)
    if (result.code === 'expired') setExpired(true)
    else if (result.code === 'login') setError(t.chatLoginHint)
    else if (result.code === 'limit') setError(t.chatErrLimit)
    else if (result.code === 'network') setError(t.errNetwork)
    else setError(t.chatErr)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void ask(draft)
  }

  let body
  if (status !== 'in') {
    body = (
      <>
        <p className="text-sm leading-normal text-soft">{t.chatLoginHint}</p>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="h-11 w-full cursor-pointer rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          {t.login}
        </button>
      </>
    )
  } else {
    body = (
      <>
        {messages.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-normal text-soft">{t.chatIntro}</p>
            <div className="flex flex-wrap gap-2">
              {t.chatSuggest.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={sending || expired}
                  onClick={() => void ask(s)}
                  className="cursor-pointer rounded-full border border-line-strong bg-card px-3 py-1.5 text-left text-[13px] hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div ref={listRef} className="flex max-h-[420px] flex-col gap-3 overflow-y-auto rounded-[10px] bg-page p-3" aria-live="polite">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm leading-normal whitespace-pre-wrap ${
                  m.role === 'user' ? 'self-end rounded-br-sm bg-brand text-white' : 'self-start rounded-bl-sm border border-line bg-card text-ink'
                }`}
              >
                {m.content}
              </div>
            ))}
            {sending && (
              <p role="status" className="animate-pulse self-start text-sm text-muted">
                {t.chatThinking}
              </p>
            )}
          </div>
        )}

        {messages.length === 0 && sending && (
          <p role="status" className="animate-pulse text-sm text-muted">
            {t.chatThinking}
          </p>
        )}

        {(error || expired) && (
          <p role="alert" className="rounded-[10px] bg-warn-tint px-3 py-2 text-sm text-warn">
            {expired ? t.chatExpired : error}
          </p>
        )}

        {!expired && (
          <form onSubmit={submit} className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void ask(draft)
                }
              }}
              rows={1}
              maxLength={MAX_CHARS}
              placeholder={t.chatPlaceholder}
              aria-label={t.chatPlaceholder}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-[10px] border border-line-strong bg-card px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              aria-label={t.chatSend}
              title={t.chatSend}
              disabled={sending || draft.trim() === ''}
              className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-[10px] bg-brand text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="send" size={18} />
            </button>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">{t.chatNote}</p>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([])
                setError(null)
              }}
              className="cursor-pointer text-sm font-semibold text-soft hover:text-ink"
            >
              {t.chatClear}
            </button>
          )}
        </div>
      </>
    )
  }

  return (
    <section aria-labelledby="job-chat" className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-card p-5">
      <div className="flex items-center gap-2.5">
        <IconBadge name="chat" size={36} />
        <h2 id="job-chat" className="text-base font-bold">
          {t.chatTitle}
        </h2>
      </div>
      {body}
    </section>
  )
}
