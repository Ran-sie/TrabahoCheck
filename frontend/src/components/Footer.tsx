import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import type { View } from './Header'
import Logo from './Logo'

const YEAR = new Date().getFullYear()
const LINK = 'min-h-10 cursor-pointer text-left text-sm text-soft hover:text-ink hover:underline'

interface Props {
  onNavigate: (view: View) => void
  onSection: (id: string) => void
}

export default function Footer({ onNavigate, onSection }: Props) {
  const { t } = useLang()
  const { status } = useAuth()

  function go(view: View) {
    onNavigate(view)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <footer className="border-t border-line-soft bg-card px-4 sm:px-6">
      <div className="mx-auto flex max-w-280 flex-col gap-8 pt-12 pb-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <Logo size={28} />
              <span className="text-[17px] font-bold tracking-tight">TrabahoCheck</span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-soft">{t.footerAbout}</p>
          </div>

          <nav aria-label={t.footerProductTitle} className="flex flex-col items-start">
            <div className="mb-1.5 text-sm font-bold">{t.footerProductTitle}</div>
            <button type="button" onClick={() => go('check')} className={LINK}>
              {t.footerCheck}
            </button>
            {status === 'in' ? (
              <button type="button" onClick={() => go('profile')} className={LINK}>
                {t.navProfile}
              </button>
            ) : (
              <>
                <button type="button" onClick={() => go('login')} className={LINK}>
                  {t.login}
                </button>
                <button type="button" onClick={() => go('register')} className={LINK}>
                  {t.register}
                </button>
              </>
            )}
          </nav>

          <nav aria-label={t.footerLearn} className="flex flex-col items-start">
            <div className="mb-1.5 text-sm font-bold">{t.footerLearn}</div>
            <button type="button" onClick={() => onSection('how')} className={LINK}>
              {t.navHow}
            </button>
            <button type="button" onClick={() => onSection('scams')} className={LINK}>
              {t.navScams}
            </button>
            <button type="button" onClick={() => onSection('features')} className={LINK}>
              {t.navFeatures}
            </button>
          </nav>

          <div className="flex flex-col gap-1.5">
            <div className="text-sm font-bold">{t.footerSafe}</div>
            <ul className="flex flex-col gap-1 text-sm leading-relaxed text-soft">
              {t.footerTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 border-t border-line-soft pt-5 text-[13px] text-muted sm:flex-row">
          <p>{t.footer}</p>
          <p className="flex-none">© {YEAR} TrabahoCheck</p>
        </div>
      </div>
    </footer>
  )
}
