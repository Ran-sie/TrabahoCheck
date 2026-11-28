import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import type { Origin } from '../lib/theme'
import type { Lang } from '../lib/types'
import Icon from './Icon'
import Logo from './Logo'

export type View = 'check' | 'login' | 'register' | 'profile' | 'admin'

interface Props {
  view: View
  dark: boolean
  onToggleTheme: (origin?: Origin) => void
  onNavigate: (view: View) => void
  /** Opens the checker and scrolls to one of its sections. */
  onSection: (id: string) => void
}

const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'tl', label: 'TL' },
]

const NAV = 'min-h-11 cursor-pointer px-1 text-sm font-medium text-soft hover:text-ink'
const NAV_ON = 'min-h-11 cursor-pointer px-1 text-sm font-semibold text-brand'

export default function Header({ view, dark, onToggleTheme, onNavigate, onSection }: Props) {
  const { lang, setLang, t } = useLang()
  const { status, user } = useAuth()
  const signedIn = status === 'in' && user

  return (
    <header className="flex flex-wrap items-center gap-x-8 gap-y-2 py-3">
      <button type="button" onClick={() => onNavigate('check')} aria-label={t.back} className="flex flex-none cursor-pointer items-center gap-2.5">
        <Logo />
        <span className="text-lg font-bold tracking-tight">TrabahoCheck</span>
      </button>

      <nav aria-label={t.navLabel} className="order-3 flex w-full flex-wrap gap-x-5 sm:order-none sm:w-auto sm:flex-1">
        {signedIn ? (
          <>
            <button type="button" onClick={() => onNavigate('check')} aria-current={view === 'check' ? 'page' : undefined} className={view === 'check' ? NAV_ON : NAV}>
              {t.navCheck}
            </button>
            <button type="button" onClick={() => onNavigate('profile')} aria-current={view === 'profile' ? 'page' : undefined} className={view === 'profile' ? NAV_ON : NAV}>
              {t.navProfile}
            </button>
            {user.role === 'admin' && (
              <button type="button" onClick={() => onNavigate('admin')} aria-current={view === 'admin' ? 'page' : undefined} className={view === 'admin' ? NAV_ON : NAV}>
                {t.adminLink}
              </button>
            )}
          </>
        ) : (
          <>
            <button type="button" onClick={() => onSection('how')} className={NAV}>
              {t.navHow}
            </button>
            <button type="button" onClick={() => onSection('scams')} className={NAV}>
              {t.navScams}
            </button>
            <button type="button" onClick={() => onSection('features')} className={NAV}>
              {t.navFeatures}
            </button>
          </>
        )}
      </nav>

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t.langLabel} className="flex rounded-[10px] bg-subtle p-[3px]">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              aria-pressed={lang === l.code}
              onClick={() => setLang(l.code)}
              className={`h-9 min-w-10 cursor-pointer rounded-lg px-2 text-[13px] font-bold ${
                lang === l.code ? 'bg-card text-ink shadow-sm' : 'text-soft hover:text-ink'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            onToggleTheme({ x: box.left + box.width / 2, y: box.top + box.height / 2 })
          }}
          aria-label={dark ? t.toLight : t.toDark}
          title={dark ? t.toLight : t.toDark}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] text-soft hover:bg-subtle hover:text-ink"
        >
          <span key={dark ? 'sun' : 'moon'} className="theme-icon flex">
            <Icon name={dark ? 'sun' : 'moon'} />
          </span>
        </button>

        {signedIn ? (
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex h-11 max-w-44 cursor-pointer items-center gap-2 rounded-full border border-line-soft py-1 pr-3 pl-1 text-sm font-semibold hover:bg-subtle"
          >
            <span aria-hidden="true" className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
              {(user.name.trim()[0] ?? '?').toUpperCase()}
            </span>
            <span className="truncate">{user.name.split(' ')[0] || t.profile}</span>
          </button>
        ) : status === 'out' ? (
          <>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="h-11 cursor-pointer rounded-[10px] border border-line-strong bg-card px-4 text-sm font-semibold hover:bg-subtle"
            >
              {t.login}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="h-11 cursor-pointer rounded-[10px] bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              {t.signUpFree}
            </button>
          </>
        ) : null}
      </div>
    </header>
  )
}
