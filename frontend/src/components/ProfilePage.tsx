import { useState, type FormEvent } from 'react'
import { authApi, authMessage, AuthError, type AutofillResult } from '../lib/auth-api'
import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import type { ProfileFields, User } from '../lib/types'
import ChipInput from './ChipInput'
import ConfirmDialog from './ConfirmDialog'
import Icon from './Icon'
import { EducationList, ExperienceList } from './ProfileLists'
import ResumeCard from './ResumeCard'
import ResumeReviewCard from './ResumeReviewCard'
import ResumeTemplates from './ResumeTemplates'

const FOCUS = 'focus:outline-2 focus:outline-offset-2 focus:outline-brand'
const INPUT = `h-12 w-full rounded-[10px] border border-line-strong bg-card px-4 text-base text-ink placeholder:text-muted ${FOCUS}`
const SECTION = 'flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-line-soft bg-card p-5 sm:p-6'
const SIDE =
  'flex min-h-10 w-full cursor-pointer items-center rounded-[10px] px-3 text-left text-sm font-medium text-soft hover:bg-subtle hover:text-ink'

type FieldName = keyof AutofillResult['fields']

function fromUser(user: User | null): ProfileFields {
  return {
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    location: user?.location ?? '',
    headline: user?.headline ?? '',
    summary: user?.summary ?? '',
    website: user?.website ?? '',
    skills: user?.skills ?? [],
    experience: user?.experience ?? [],
    education: user?.education ?? [],
    certifications: user?.certifications ?? [],
    languages: user?.languages ?? [],
  }
}

const blank = (v: string | null | undefined) => (v ?? '').trim() === ''

export default function ProfilePage({ onSessionEnded }: { onSessionEnded: () => void }) {
  const { t } = useLang()
  const { user, setUser, logOut } = useAuth()
  const [draft, setDraft] = useState<ProfileFields>(() => fromUser(user))
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filled, setFilled] = useState<FieldName[]>([])
  const [askLogout, setAskLogout] = useState(false)

  function set<K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
    setSaved(false)
  }

  /** Puts what the resume held into the boxes. The user still has to review and press Save. */
  function applyAutofill(fields: AutofillResult['fields']): number {
    const next: ProfileFields = { ...draft }
    const found: FieldName[] = []

    for (const key of ['name', 'phone', 'location', 'headline', 'summary', 'website'] as const) {
      const value = fields[key]
      if (value) {
        next[key] = value
        found.push(key)
      }
    }
    // A list is replaced only when the resume had something for it; otherwise the user's own entries stay.
    if (fields.skills.length > 0) {
      next.skills = fields.skills
      found.push('skills')
    }
    if (fields.experience.length > 0) {
      next.experience = fields.experience
      found.push('experience')
    }
    if (fields.education.length > 0) {
      next.education = fields.education
      found.push('education')
    }
    if (fields.certifications.length > 0) {
      next.certifications = fields.certifications
      found.push('certifications')
    }
    if (fields.languages.length > 0) {
      next.languages = fields.languages
      found.push('languages')
    }

    setDraft(next)
    setFilled(found)
    setSaved(false)
    return found.length
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)

    // Rows left completely empty are dropped; a row with some text but no title is a mistake to fix.
    const experience = draft.experience.filter(
      (r) => !(blank(r.title) && blank(r.company) && blank(r.start) && blank(r.end) && blank(r.description)),
    )
    const education = draft.education.filter((r) => !(blank(r.school) && blank(r.degree) && blank(r.start) && blank(r.end)))
    if (experience.some((r) => blank(r.title)) || education.some((r) => blank(r.school))) {
      setError(t.rowNeedsTitle)
      return
    }

    setBusy(true)
    try {
      const { user: next } = await authApi.update({
        ...draft,
        name: draft.name.trim(),
        email: draft.email.trim(),
        phone: draft.phone?.trim() || null,
        location: draft.location?.trim() || null,
        headline: draft.headline?.trim() || null,
        summary: draft.summary?.trim() || null,
        website: draft.website?.trim() || null,
        experience,
        education,
      })
      setUser(next)
      setDraft(fromUser(next))
      setSaved(true)
      setFilled([])
    } catch (err) {
      const problem = err instanceof AuthError ? err.problem : 'generic'
      if (problem === 'expired') {
        logOut()
        onSessionEnded()
        return
      }
      setError(authMessage(problem, t))
    } finally {
      setBusy(false)
    }
  }

  // How complete the profile is, and the first thing still missing.
  const checks: [FieldName | 'email', boolean][] = [
    ['name', !blank(draft.name)],
    ['email', !blank(draft.email)],
    ['phone', !blank(draft.phone)],
    ['location', !blank(draft.location)],
    ['website', !blank(draft.website)],
    ['headline', !blank(draft.headline)],
    ['summary', !blank(draft.summary)],
    ['skills', draft.skills.length > 0],
    ['experience', draft.experience.length > 0],
    ['education', draft.education.length > 0],
    ['certifications', draft.certifications.length > 0],
    ['languages', draft.languages.length > 0],
  ]
  const percent = Math.round((checks.filter(([, ok]) => ok).length / checks.length) * 100)
  const missing = checks.find(([, ok]) => !ok)?.[0]
  const missingName = missing === undefined ? null : missing === 'email' ? t.email.toLowerCase() : t.fieldNames[missing]
  const dirty = JSON.stringify(draft) !== JSON.stringify(fromUser(user))

  function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const nav: [string, string][] = [
    ['p-resume', t.resumeTitle],
    ['basic', t.basicTitle],
    ['about', t.aboutTitle],
    ['skills', t.skillsTitle],
    ['p-work', t.experienceTitle],
    ['p-school', t.educationTitle],
    ['p-more', t.certLangTitle],
    ['p-review', t.reviewTitle],
    ['p-templates', t.tplTitle],
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-5 rounded-[20px] border border-line-soft bg-card p-5 sm:p-6">
        <span aria-hidden="true" className="flex h-16 w-16 flex-none items-center justify-center rounded-full bg-brand text-[26px] font-bold text-white">
          {(draft.name.trim()[0] ?? '?').toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-1">
          <h1 className="truncate text-[26px] font-extrabold tracking-tight">{draft.name.trim() || t.profileTitle}</h1>
          <p className="text-[15px] text-soft">{[draft.headline, draft.location].filter((v) => !blank(v)).join(' · ') || t.profileText}</p>
        </div>
        <div className="flex flex-[0_1_280px] flex-col gap-2">
          <div className="flex justify-between text-[13px] font-semibold">
            <span>{t.strengthLabel}</span>
            <span className={percent >= 60 ? 'text-ok' : 'text-warn'}>{percent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-track">
            <div className={`h-full rounded-full ${percent >= 60 ? 'bg-ok' : 'bg-warn'}`} style={{ width: `${percent}%` }} />
          </div>
          <p className="text-[13px] text-muted">{missingName ? t.strengthHint(missingName) : t.strengthDone}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <nav
          aria-label={t.profileSections}
          className="hidden flex-[1_1_220px] flex-col gap-0.5 rounded-2xl border border-line-soft bg-card p-2 md:flex lg:sticky lg:top-24"
        >
          {nav.map(([id, label], i) => (
            <div key={id}>
              {i === 7 && <div className="mx-1 my-1.5 h-px bg-line-soft" />}
              <button type="button" onClick={() => jump(id)} className={SIDE}>
                {label}
              </button>
            </div>
          ))}
          <div className="mx-1 my-1.5 h-px bg-line-soft" />
          <button type="button" onClick={() => setAskLogout(true)} className={`${SIDE} text-danger hover:text-danger`}>
            {t.logout}
          </button>
        </nav>

        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <div id="p-resume" className="scroll-mt-24">
            <ResumeCard onSessionEnded={onSessionEnded} onAutofill={applyAutofill} />
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            {filled.length > 0 && (
              <p role="status" className="rounded-[10px] bg-warn-tint px-4 py-3 text-sm font-semibold text-warn">
                {t.filledBanner(filled.map((k) => t.fieldNames[k]).join(', '))}
              </p>
            )}

            <section id="basic" aria-labelledby="basic-t" className={SECTION}>
              <h2 id="basic-t" className="text-lg font-bold">
                {t.basicTitle}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label htmlFor="p-name" className="text-sm font-semibold">
                    {t.name}
                  </label>
                  <input id="p-name" type="text" autoComplete="name" required maxLength={120} value={draft.name} onChange={(e) => set('name', e.target.value)} className={INPUT} />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="p-email" className="text-sm font-semibold">
                    {t.email}
                  </label>
                  <input id="p-email" type="email" autoComplete="email" required value={draft.email} onChange={(e) => set('email', e.target.value)} className={INPUT} />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="p-phone" className="text-sm font-semibold">
                    {t.phone} <span className="font-normal text-muted">{t.optional}</span>
                  </label>
                  <input id="p-phone" type="tel" autoComplete="tel" maxLength={30} value={draft.phone ?? ''} onChange={(e) => set('phone', e.target.value)} className={INPUT} />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="p-location" className="text-sm font-semibold">
                    {t.location} <span className="font-normal text-muted">{t.optional}</span>
                  </label>
                  <input id="p-location" type="text" autoComplete="street-address" maxLength={120} value={draft.location ?? ''} onChange={(e) => set('location', e.target.value)} className={INPUT} />
                </div>
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <label htmlFor="p-website" className="text-sm font-semibold">
                    {t.website} <span className="font-normal text-muted">{t.optional}</span>
                  </label>
                  <input id="p-website" type="text" inputMode="url" maxLength={200} placeholder={t.websitePlaceholder} value={draft.website ?? ''} onChange={(e) => set('website', e.target.value)} className={INPUT} />
                </div>
              </div>
            </section>

            <section id="about" aria-labelledby="about-t" className={SECTION}>
              <h2 id="about-t" className="text-lg font-bold">
                {t.aboutTitle}
              </h2>
              <div className="flex flex-col gap-2">
                <label htmlFor="p-headline" className="text-sm font-semibold">
                  {t.headline} <span className="font-normal text-muted">{t.optional}</span>
                </label>
                <input id="p-headline" type="text" maxLength={120} placeholder={t.headlinePlaceholder} value={draft.headline ?? ''} onChange={(e) => set('headline', e.target.value)} className={INPUT} />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="p-summary" className="text-sm font-semibold">
                  {t.summary} <span className="font-normal text-muted">{t.optional}</span>
                </label>
                <textarea
                  id="p-summary"
                  rows={4}
                  maxLength={1500}
                  value={draft.summary ?? ''}
                  onChange={(e) => set('summary', e.target.value)}
                  aria-describedby="p-summary-hint"
                  className={`w-full resize-y rounded-[10px] border border-line-strong bg-card px-4 py-3 text-base text-ink ${FOCUS}`}
                />
                <p id="p-summary-hint" className="text-sm text-muted">
                  {t.summaryHint}
                </p>
              </div>
            </section>

            <section id="skills" aria-labelledby="skills-t" className={SECTION}>
              <h2 id="skills-t" className="text-lg font-bold">
                {t.skillsTitle}
              </h2>
              <ChipInput id="p-skills" label={t.skillsTitle} hint={t.skillsHint} placeholder={t.skillPlaceholder} items={draft.skills} onChange={(v) => set('skills', v)} max={30} maxLength={40} />
            </section>

            <section id="p-work" aria-label={t.experienceTitle} className={SECTION}>
              <ExperienceList rows={draft.experience} onChange={(v) => set('experience', v)} />
            </section>

            <section id="p-school" aria-label={t.educationTitle} className={SECTION}>
              <EducationList rows={draft.education} onChange={(v) => set('education', v)} />
            </section>

            <section id="p-more" aria-label={t.certLangTitle} className={`${SECTION} sm:grid sm:grid-cols-2 sm:gap-6`}>
              <ChipInput id="p-certs" label={t.certTitle} hint={t.certHint} placeholder={t.certPlaceholder} items={draft.certifications} onChange={(v) => set('certifications', v)} max={10} maxLength={100} />
              <ChipInput id="p-langs" label={t.langTitle} hint={t.langHint} placeholder={t.langPlaceholder} items={draft.languages} onChange={(v) => set('languages', v)} max={10} maxLength={40} />
            </section>

            {error && (
              <p role="alert" className="rounded-[10px] bg-danger-tint px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}

            <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#17181a] py-3 pr-3 pl-5 text-white shadow-lg">
              <p role="status" className="flex items-center gap-2 text-sm">
                {saved && !dirty && <Icon name="check" size={16} strokeWidth={2.5} />}
                {dirty ? t.unsaved : saved ? t.saved : t.allSaved}
              </p>
              <div className="flex flex-wrap gap-2">
                {dirty && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(fromUser(user))
                      setFilled([])
                      setError(null)
                    }}
                    className="h-11 cursor-pointer rounded-[10px] border border-[#6e7178] px-4 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    {t.discard}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy || !dirty}
                  className="h-11 cursor-pointer rounded-[10px] bg-[#3f6fd6] px-5 text-sm font-semibold text-white hover:bg-[#5483e6] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? t.saving : t.save}
                </button>
                <button
                  type="button"
                  onClick={() => setAskLogout(true)}
                  className="h-11 cursor-pointer rounded-[10px] px-3 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white md:hidden"
                >
                  {t.logout}
                </button>
              </div>
            </div>
          </form>

          <div id="p-review" className="scroll-mt-24">
            <ResumeReviewCard onUse={(field, text) => set(field, text)} />
          </div>
          <div id="p-templates" className="scroll-mt-24">
            <ResumeTemplates data={draft} />
          </div>

          <ConfirmDialog
            open={askLogout}
            icon="logout"
            danger={dirty}
            title={t.logoutTitle}
            message={dirty ? t.logoutUnsaved : t.logoutText}
            confirmLabel={t.logout}
            cancelLabel={t.cancel}
            onCancel={() => setAskLogout(false)}
            onConfirm={() => {
              setAskLogout(false)
              logOut()
            }}
          />
        </div>
      </div>
    </div>
  )
}
