import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import type { View } from './Header'
import Icon, { IconBadge, type IconName } from './Icon'

const FEATURE_ICONS: IconName[] = ['shieldCheck', 'sparkle', 'building', 'briefcase', 'mic', 'fileCheck']

const EYEBROW = 'text-[13px] font-bold tracking-[0.08em] uppercase'
const TITLE = 'mt-2 text-[26px] leading-tight font-extrabold tracking-tight sm:text-[32px]'

export default function Info({ onNavigate }: { onNavigate: (view: View) => void }) {
  const { t } = useLang()
  const { status } = useAuth()

  return (
    <div className="flex flex-col gap-16 py-16 sm:gap-[72px] sm:py-[72px]">
      <section id="how" aria-labelledby="how-title" className="scroll-mt-24">
        <p className={`${EYEBROW} text-brand`}>{t.howEyebrow}</p>
        <h2 id="how-title" className={TITLE}>
          {t.howTitle}
        </h2>
        <ol className="mt-8 grid gap-5 sm:grid-cols-3">
          {t.how.map((s, i) => (
            <li key={s.title} className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-card p-6 transition hover:-translate-y-0.5 hover:border-line hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand font-bold text-white">{i + 1}</div>
              <div className="text-[17px] font-bold">{s.title}</div>
              <p className="text-[15px] leading-relaxed text-soft">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="features" aria-labelledby="features-title" className="scroll-mt-24">
        <p className={`${EYEBROW} text-brand`}>{t.featuresEyebrow}</p>
        <h2 id="features-title" className={TITLE}>
          {t.featuresTitle}
        </h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {t.features.map((f, i) => (
            <li key={f.title} className="flex gap-4 rounded-2xl border border-line-soft bg-card p-6 transition hover:-translate-y-0.5 hover:border-line hover:shadow-md">
              <IconBadge name={FEATURE_ICONS[i] ?? 'sparkle'} size={44} />
              <div className="flex flex-col gap-1">
                <div className="text-base font-bold">{f.title}</div>
                <p className="text-sm leading-relaxed text-soft">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="scams" aria-labelledby="scams-title" className="scroll-mt-24">
        <p className={`${EYEBROW} text-danger`}>{t.scamsEyebrow}</p>
        <h2 id="scams-title" className={TITLE}>
          {t.scamsTitle}
        </h2>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.scams.map((s) => (
            <li key={s.title} className="flex flex-col gap-2.5 rounded-2xl border border-line-soft bg-card p-6 transition hover:-translate-y-0.5 hover:border-line hover:shadow-md">
              <span className="text-danger">
                <Icon name="warning" size={24} />
              </span>
              <div className="text-base font-bold">{s.title}</div>
              <p className="text-sm leading-relaxed text-soft">{s.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {status === 'out' && (
        <section
          aria-labelledby="cta"
          className="flex flex-col items-start gap-6 rounded-3xl bg-brand p-8 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10"
        >
          <div className="flex max-w-xl flex-col gap-2">
            <h2 id="cta" className="text-2xl leading-tight font-extrabold tracking-tight sm:text-[28px]">
              {t.ctaTitle}
            </h2>
            <p className="text-base leading-relaxed text-white/85">{t.ctaText}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="h-[52px] flex-none cursor-pointer rounded-xl bg-white px-6 text-base font-semibold text-[#1f4fa8] hover:bg-page"
          >
            {t.ctaButton}
          </button>
        </section>
      )}
    </div>
  )
}
