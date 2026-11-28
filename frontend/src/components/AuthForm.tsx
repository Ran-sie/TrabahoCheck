import { useState, type FormEvent } from 'react'
import { authApi, authMessage, AuthError } from '../lib/auth-api'
import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import Icon, { type IconName } from './Icon'

const FOCUS = 'focus:outline-2 focus:outline-offset-2 focus:outline-brand'
const INPUT = `h-[50px] w-full rounded-xl border border-line-strong bg-card px-4 text-base text-ink placeholder:text-muted ${FOCUS}`
const BENEFIT_ICONS: IconName[] = ['briefcase', 'mic', 'chat', 'file']

interface Props {
  mode: 'login' | 'register'
  onSwitch: () => void
  onDone: () => void
}

/** 0 to 4: a rough guide shown under a new password. The server only requires 8 characters. */
function strength(password: string): number {
  if (password.length === 0) return 0
  let score = password.length >= 8 ? 1 : 0
  if (password.length >= 12) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++
  return Math.max(1, score)
}

export default function AuthForm({ mode, onSwitch, onDone }: Props) {
  const { t } = useLang()
  const { logIn } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isRegister = mode === 'register'
  const level = strength(password)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const session = isRegister
        ? await authApi.register({ name: name.trim(), email: email.trim(), password })
        : await authApi.login({ email: email.trim(), password })
      logIn(session.token, session.user)
      onDone()
    } catch (err) {
      setError(authMessage(err instanceof AuthError ? err.problem : 'generic', t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-240 flex-col-reverse overflow-hidden rounded-3xl border border-line-soft bg-card shadow-[0_12px_32px_rgba(23,24,26,0.08)] md:flex-row">
      <div className="flex flex-1 flex-col justify-between gap-8 bg-[#1f4fa8] p-8 text-white sm:p-10">
        <div className="flex flex-col gap-3">
          <h2 className="text-[26px] leading-tight font-extrabold tracking-tight">{isRegister ? t.authPanelRegTitle : t.loginTitle}</h2>
          <p className="text-[15px] leading-relaxed text-white/85">{isRegister ? t.authPanelRegText : t.authPanelLoginText}</p>
        </div>
        <ul className="flex flex-col gap-3.5 text-[15px]">
          {t.authBenefits.map((b, i) => (
            <li key={b} className="flex items-center gap-3">
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-[10px] bg-white/15">
                <Icon name={BENEFIT_ICONS[i] ?? 'check'} size={16} />
              </span>
              {b}
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-white/85">{t.authFree}</p>
      </div>

      <form onSubmit={submit} className="flex flex-1 flex-col gap-[18px] p-8 sm:p-10">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] font-extrabold tracking-tight">{isRegister ? t.registerTitle : t.loginHeading}</h1>
          <p className="text-[15px] text-soft">{isRegister ? t.registerSub : t.loginSub}</p>
        </div>

        {isRegister && (
          <div className="flex flex-col gap-2">
            <label htmlFor="name" className="text-sm font-semibold">
              {t.name}
            </label>
            <input id="name" type="text" autoComplete="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-semibold">
            {t.email}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="text-sm font-semibold">
            {t.password}
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
              minLength={isRegister ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby={isRegister ? 'password-hint' : undefined}
              className={`${INPUT} pr-14`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t.hidePassword : t.showPassword}
              aria-pressed={showPassword}
              className="absolute top-[3px] right-[3px] flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] text-soft hover:bg-subtle"
            >
              <Icon name={showPassword ? 'eyeOff' : 'eye'} />
            </button>
          </div>
          {isRegister && (
            <>
              <div aria-hidden="true" className="grid grid-cols-4 gap-1">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className={`h-1 rounded-full ${n <= level ? (level >= 3 ? 'bg-ok' : 'bg-warn') : 'bg-track'}`} />
                ))}
              </div>
              <p id="password-hint" className="text-[13px] text-muted">
                {t.passwordHint}
              </p>
            </>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-[10px] bg-danger-tint px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="h-[50px] w-full cursor-pointer rounded-xl bg-brand px-7 text-base font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? t.authWorking : isRegister ? t.ctaButton : t.login}
        </button>

        <p className="text-center text-sm text-soft">
          {isRegister ? t.haveAccountQ : t.noAccountQ}{' '}
          <button type="button" onClick={onSwitch} className="min-h-11 cursor-pointer font-semibold text-link underline-offset-2 hover:underline">
            {isRegister ? t.login : t.signUpFree}
          </button>
        </p>
      </form>
    </div>
  )
}
