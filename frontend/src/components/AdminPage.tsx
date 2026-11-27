import { useCallback, useEffect, useState } from 'react'
import { adminApi, AuthError, type AdminStats, type AdminUser, type AdminUserPage } from '../lib/auth-api'
import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'

const STAT_KEYS = ['users', 'new_this_week', 'with_resume', 'admins'] as const

const SMALL_BUTTON =
  'h-9 cursor-pointer rounded-[10px] border border-line-strong bg-card px-3 text-sm font-semibold hover:bg-page disabled:cursor-not-allowed disabled:opacity-50'

/** The owner's page: numbers, the list of accounts, delete and change role. The server checks admin on every call. */
export default function AdminPage({ onSessionEnded }: { onSessionEnded: () => void }) {
  const { lang, t } = useLang()
  const { user: me } = useAuth()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [list, setList] = useState<AdminUserPage | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState<number | null>(null)
  const [reload, setReload] = useState(0)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof AuthError && e.problem === 'expired') onSessionEnded()
      else setNotice({ ok: false, text: e instanceof AuthError && e.problem === 'network' ? t.errNetwork : t.adminError })
    },
    [onSessionEnded, t],
  )

  // Loads the numbers and the list; runs again after a search, a page change or an edit.
  useEffect(() => {
    let cancelled = false
    Promise.all([adminApi.stats(), adminApi.users(query, page)])
      .then(([s, l]) => {
        if (cancelled) return
        setStats(s)
        setList(l)
      })
      .catch((e: unknown) => !cancelled && fail(e))
    return () => {
      cancelled = true
    }
  }, [query, page, reload, fail])

  const load = () => setReload((n) => n + 1)

  // Search a moment after the admin stops typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [search])

  async function changeRole(u: AdminUser, role: 'user' | 'admin') {
    if (role === u.role || !window.confirm(t.adminConfirmRole(u.name, t.adminRole[role]))) return
    setBusy(u.id)
    try {
      await adminApi.setRole(u.id, role)
      setNotice({ ok: true, text: t.adminRoleSaved })
      load()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(null)
    }
  }

  async function remove(u: AdminUser) {
    if (!window.confirm(t.adminConfirmDelete(u.name, u.email))) return
    setBusy(u.id)
    try {
      await adminApi.remove(u.id)
      setNotice({ ok: true, text: t.adminDeleted })
      load()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(null)
    }
  }

  if (me?.role !== 'admin') {
    return <p className="mt-8 rounded-[10px] bg-warn-tint px-4 py-3 text-sm text-warn">{t.adminDenied}</p>
  }

  const date = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(lang === 'tl' ? 'fil-PH' : 'en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'

  return (
    <div className="flex flex-col gap-6 pt-8 pb-8 sm:pt-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] leading-tight font-bold tracking-tight">{t.adminTitle}</h1>
        <p className="text-base text-soft">{t.adminText}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAT_KEYS.map((key) => (
          <div key={key} className="flex flex-col gap-1 rounded-2xl border border-line bg-card p-4">
            <div className="text-sm text-muted">{t.adminStats[key]}</div>
            <div className="text-3xl leading-none font-bold tracking-tight">{stats ? stats[key] : '—'}</div>
          </div>
        ))}
      </div>

      {notice && (
        <p
          role={notice.ok ? 'status' : 'alert'}
          className={`rounded-[10px] px-4 py-3 text-sm ${notice.ok ? 'bg-ok-tint text-ok' : 'bg-danger-tint text-danger'}`}
        >
          {notice.text}
        </p>
      )}

      <section aria-labelledby="accounts" className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="accounts" className="text-lg font-bold tracking-tight">
            {t.adminUsersTitle(list?.total ?? 0)}
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.adminSearch}
            aria-label={t.adminSearch}
            maxLength={100}
            className="h-11 w-full rounded-[10px] border border-line-strong bg-card px-3 text-sm sm:w-72"
          />
        </div>

        {!list ? (
          <p className="text-sm text-muted">{t.adminLoading}</p>
        ) : list.users.length === 0 ? (
          <p className="text-sm text-muted">{t.adminEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {list.users.map((u) => {
              const isMe = u.email === me.email
              return (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold break-all">{u.name}</span>
                      {u.role === 'admin' && (
                        <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">{t.adminRole.admin}</span>
                      )}
                      {isMe && <span className="rounded-full border border-line-strong px-2 py-0.5 text-xs font-semibold text-soft">{t.adminYou}</span>}
                    </div>
                    <span className="text-sm break-all text-soft">{u.email}</span>
                    <span className="text-xs text-muted">
                      {t.adminJoined} {date(u.joined)}
                      {u.has_resume && ` · ${t.adminResume}`}
                    </span>
                  </div>

                  {!isMe && (
                    <div className="flex items-center gap-2">
                      <select
                        value={u.role}
                        disabled={busy === u.id}
                        onChange={(e) => void changeRole(u, e.target.value as 'user' | 'admin')}
                        aria-label={`${t.adminRoleLabel}: ${u.name}`}
                        className="h-9 cursor-pointer rounded-[10px] border border-line-strong bg-card px-2 text-sm"
                      >
                        <option value="user">{t.adminRole.user}</option>
                        <option value="admin">{t.adminRole.admin}</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy === u.id}
                        onClick={() => void remove(u)}
                        className={`${SMALL_BUTTON} border-danger text-danger hover:bg-danger-tint`}
                      >
                        {t.adminDelete}
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {list && list.last_page > 1 && (
          <div className="flex items-center justify-between gap-3">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={SMALL_BUTTON}>
              {t.adminPrev}
            </button>
            <span className="text-sm text-muted">{t.adminPage(list.page, list.last_page)}</span>
            <button type="button" disabled={page >= list.last_page} onClick={() => setPage(page + 1)} className={SMALL_BUTTON}>
              {t.adminNext}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
