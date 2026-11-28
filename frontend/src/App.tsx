import { useEffect, useRef, useState } from 'react'
import AdminPage from './components/AdminPage'
import AuthForm from './components/AuthForm'
import CheckForm, { type InputMode } from './components/CheckForm'
import Footer from './components/Footer'
import Header, { type View } from './components/Header'
import Icon from './components/Icon'
import Info from './components/Info'
import ProfilePage from './components/ProfilePage'
import ResultCard from './components/ResultCard'
import { checkJob, CheckError } from './lib/api'
import { useAuth } from './lib/auth-context'
import { useLang } from './lib/lang-context'
import { useTheme } from './lib/theme'
import type { CheckResult } from './lib/types'

/**
 * The browser extension opens the app as `/#text=<job text>` so the post it
 * read from the page is checked right away. A hash is never sent to a server.
 */
function readTextFromHash(): string {
  const match = window.location.hash.match(/^#text=([\s\S]*)$/)
  if (!match) return ''
  try {
    return decodeURIComponent(match[1]).trim()
  } catch {
    return ''
  }
}

export default function App() {
  const { lang, t } = useLang()
  const { dark, toggle } = useTheme()
  const { status, user } = useAuth()
  const [view, setView] = useState<View>('check')
  const [sharedText] = useState(readTextFromHash)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<InputMode>(sharedText !== '' ? 'text' : 'link')
  const [formKey, setFormKey] = useState(0)
  const resultRef = useRef<HTMLDivElement>(null)
  const autoChecked = useRef(false)

  async function handleCheck(input: { url?: string; text?: string }) {
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      setResult(await checkJob(input, lang))
      // Wait for the card to render, then bring it into view (helps on phones).
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (e) {
      if (e instanceof CheckError && e.needsText) setMode('text')
      if (e instanceof CheckError && e.code === 'network') setError(t.errNetwork)
      else if (e instanceof CheckError && e.code !== 'generic') setError(e.message)
      else setError(t.errGeneric)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (sharedText === '' || autoChecked.current) return
    autoChecked.current = true
    history.replaceState(null, '', window.location.pathname)
    void handleCheck({ text: sharedText })
    // Runs once on load, using the language chosen at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleReset() {
    setResult(null)
    setError(null)
    setMode('link')
    setFormKey((k) => k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // The profile is for logged-in people only; anyone else is sent to log in.
  // The admin page is for admins only; the server also refuses everyone else.
  const shown: View =
    (view === 'profile' || view === 'admin') && status === 'out'
      ? 'login'
      : view === 'admin' && status === 'in' && user?.role !== 'admin'
        ? 'check'
        : view

  function navigate(next: View) {
    setView(next)
    window.scrollTo({ top: 0 })
  }

  /** Opens the checker and scrolls to one of its sections ("how", "scams", "features"). */
  function goToSection(id: string) {
    setView('check')
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="sticky top-0 z-20 border-b border-line-soft bg-card/95 px-4 backdrop-blur sm:px-6">
        <div className="mx-auto max-w-280">
          <Header view={shown} dark={dark} onToggleTheme={toggle} onNavigate={navigate} onSection={goToSection} />
        </div>
      </div>

      <main className="flex-1">
        {shown === 'login' || shown === 'register' ? (
          <div className="px-4 py-10 sm:px-6 sm:py-14">
            <AuthForm
              key={shown}
              mode={shown}
              onSwitch={() => navigate(shown === 'login' ? 'register' : 'login')}
              onDone={() => navigate('profile')}
            />
          </div>
        ) : shown === 'profile' && status === 'in' ? (
          <div className="mx-auto max-w-280 px-4 pt-8 pb-16 sm:px-6">
            <ProfilePage onSessionEnded={() => navigate('login')} />
          </div>
        ) : shown === 'admin' && status === 'in' ? (
          <div className="mx-auto max-w-280 px-4 pt-8 pb-16 sm:px-6">
            <AdminPage onSessionEnded={() => navigate('login')} />
          </div>
        ) : shown === 'profile' || shown === 'admin' ? null : (
          <>
            <section className="relative overflow-hidden border-b border-line-soft bg-card px-4 sm:px-6">
              <div aria-hidden="true" className="hero-dots pointer-events-none absolute inset-0" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-32 -right-24 h-[420px] w-[420px] rounded-full bg-brand-tint opacity-70 blur-3xl"
              />
              <div className="relative mx-auto flex max-w-280 flex-col gap-10 py-10 sm:py-16 lg:flex-row lg:items-center lg:gap-12">
                <div className="flex flex-1 flex-col gap-5">
                  <p className="flex w-fit items-center gap-2 rounded-full bg-brand-tint px-3 py-1.5 text-[13px] font-semibold text-brand">
                    <Icon name="shield" size={16} />
                    {t.heroEyebrow}
                  </p>
                  <h1 className="text-[36px] leading-[1.08] font-extrabold tracking-[-0.035em] sm:text-[52px]">
                    {t.heroTitleA} <span className="text-brand">{t.heroTitleB}</span>
                  </h1>
                  <p className="max-w-[520px] text-[17px] leading-relaxed text-soft sm:text-[19px]">{t.heroText}</p>
                  <ul className="flex flex-col gap-2.5 text-[15px]">
                    {t.heroPoints.map((p) => (
                      <li key={p} className="flex items-center gap-2.5">
                        <span className="text-ok">
                          <Icon name="check" strokeWidth={2.5} />
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="relative flex flex-1 flex-col gap-4">
                  <div
                    aria-hidden="true"
                    className="float-a absolute -top-5 -left-6 z-10 hidden items-center gap-2 rounded-xl border border-line-soft bg-card px-3 py-2 text-[13px] font-semibold text-danger shadow-lg lg:flex"
                  >
                    <Icon name="warning" size={16} />
                    {t.heroNoteFlag}
                  </div>
                  <div
                    aria-hidden="true"
                    className="float-b absolute -right-5 -bottom-5 z-10 hidden items-center gap-2 rounded-xl border border-line-soft bg-card px-3 py-2 text-[13px] font-semibold text-ok shadow-lg lg:flex"
                  >
                    <Icon name="shieldCheck" size={16} />
                    {t.heroNoteSafe}
                  </div>
                  <CheckForm
                    key={formKey}
                    loading={loading}
                    mode={mode}
                    initialText={formKey === 0 ? sharedText : ''}
                    onModeChange={setMode}
                    onSubmit={handleCheck}
                  />
                  {error && (
                    <p role="alert" className="rounded-[10px] bg-danger-tint px-4 py-3 text-sm text-danger">
                      {error}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <div className="mx-auto max-w-280 px-4 sm:px-6">
              <div ref={resultRef} className="scroll-mt-24">
                {result && <ResultCard result={result} onReset={handleReset} onNavigate={navigate} />}
              </div>
              <Info onNavigate={navigate} />
            </div>
          </>
        )}
      </main>

      <Footer onNavigate={navigate} onSection={goToSection} />
    </div>
  )
}
