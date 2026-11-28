import { useCallback, useEffect, useState } from 'react'
import { adminApi, AuthError, type AdminFilters, type AdminStats, type AdminUser, type AdminUserPage } from '../lib/auth-api'
import { useAuth } from '../lib/auth-context'
import { useLang } from '../lib/lang-context'
import Icon, { IconBadge, type IconName } from './Icon'

const STAT_KEYS = ['users', 'new_this_week', 'with_resume', 'admins'] as const

const STAT_ICONS: Record<(typeof STAT_KEYS)[number], { icon: IconName; tone: 'brand' | 'ok' | 'warn' | 'muted' }> = {
  users: { icon: 'users', tone: 'brand' },
  new_this_week: { icon: 'userPlus', tone: 'ok' },
  with_resume: { icon: 'file', tone: 'warn' },
  admins: { icon: 'shield', tone: 'muted' },
}

const SELECT = 'h-10 cursor-pointer rounded-[10px] border border-line-strong bg-card px-2.5 text-sm text-ink'

const SMALL_BUTTON =
  'h-9 cursor-pointer rounded-[10px] border border-line-strong bg-card px-3 text-sm font-semibold hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50'

/** The owner's page: numbers, the list of accounts, delete and change role. The server checks admin on every call. */
export default function AdminPage({ onSessionEnded }: { onSessionEnded: () => void }) {
  const { lang, t } = useLang()
  const { user: me } = useAuth()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [list, setList] = useState<AdminUserPage | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<AdminFilters['role']>('')
  const [resume, setResume] = useState<AdminFilters['resume']>('')
  const [sort, setSort] = useState<AdminFilters['sort']>('newest')
  const [fetching, setFetching] = useState(true)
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
    Promise.all([adminApi.stats(), adminApi.users({ search: query, role, resume, sort }, page)])
      .then(([s, l]) => {
        if (cancelled) return
        setStats(s)
        setList(l)
      })
      .catch((e: unknown) => !cancelled && fail(e))
      .finally(() => !cancelled && setFetching(false))
    return () => {
      cancelled = true
    }
  }, [query, role, resume, sort, page, reload, fail])

  /** Changing a filter shows the loading sign and goes back to page 1. */
  function filter(change: () => void) {
    setFetching(true)
    setPage(1)
    change()
  }

  const filtered = search !== '' || role !== '' || resume !== '' || sort !== 'newest'

  const load = () => {
    setFetching(true)
    setReload((n) => n + 1)
  }

  // Search a moment after the admin stops typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = search.trim()
      // Same words as before (for example an extra space): nothing new to load.
      if (next === query) {
        setFetching(false)
        return
      }
      setQuery(next)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search, query])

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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{t.adminTitle}</h1>
          <p className="text-[15px] text-soft">{t.adminText}</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-brand-tint px-3 py-1.5 text-[13px] font-semibold text-brand">
          <Icon name="shield" size={14} />
          {t.adminServerCheck}
        </span>
      </div>

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STAT_KEYS.map((key) => (
          <li key={key} className="flex items-center gap-3.5 rounded-2xl border border-line-soft bg-card p-4 sm:p-5">
            <IconBadge name={STAT_ICONS[key].icon} tone={STAT_ICONS[key].tone} size={44} />
            <div>
              <div className="text-[28px] leading-none font-extrabold">{stats ? stats[key] : '—'}</div>
              <div className="mt-1 text-[13px] text-muted">{t.adminStats[key]}</div>
            </div>
          </li>
        ))}
      </ul>

      {notice && (
        <p
          role={notice.ok ? 'status' : 'alert'}
          className={`rounded-[10px] px-4 py-3 text-sm ${notice.ok ? 'bg-ok-tint text-ok' : 'bg-danger-tint text-danger'}`}
        >
          {notice.text}
        </p>
      )}

      <section aria-labelledby="accounts" className="overflow-hidden rounded-2xl border border-line-soft bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-line-soft p-4">
          <h2 id="accounts" className="mr-auto text-[17px] font-bold">
            {t.adminUsersTitle(list?.total ?? 0)}
          </h2>
          <div className="relative w-full sm:w-72">
            <span className="pointer-events-none absolute top-3 left-3 text-muted">
              <Icon name="search" size={16} />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setFetching(true)
                setSearch(e.target.value)
              }}
              placeholder={t.adminSearch}
              aria-label={t.adminSearch}
              maxLength={100}
              className="h-10 w-full rounded-[10px] border border-line-strong bg-card pr-3 pl-9 text-sm"
            />
          </div>
          <select
            value={role}
            aria-label={t.adminFilterRole}
            onChange={(e) => filter(() => setRole(e.target.value as AdminFilters['role']))}
            className={SELECT}
          >
            <option value="">{t.adminAllRoles}</option>
            <option value="user">{t.adminRole.user}</option>
            <option value="admin">{t.adminRole.admin}</option>
          </select>
          <select
            value={resume}
            aria-label={t.adminFilterResume}
            onChange={(e) => filter(() => setResume(e.target.value as AdminFilters['resume']))}
            className={SELECT}
          >
            <option value="">{t.adminAnyResume}</option>
            <option value="yes">{t.adminResumeYes}</option>
            <option value="no">{t.adminResumeNo}</option>
          </select>
          <select
            value={sort}
            aria-label={t.adminFilterSort}
            onChange={(e) => filter(() => setSort(e.target.value as AdminFilters['sort']))}
            className={SELECT}
          >
            {(['newest', 'oldest', 'name'] as const).map((s) => (
              <option key={s} value={s}>
                {t.adminSort[s]}
              </option>
            ))}
          </select>
          {filtered && (
            <button
              type="button"
              onClick={() =>
                filter(() => {
                  setSearch('')
                  setQuery('')
                  setRole('')
                  setResume('')
                  setSort('newest')
                })
              }
              className={SMALL_BUTTON}
            >
              {t.adminClear}
            </button>
          )}
          {fetching && list && (
            <span role="status" className="animate-pulse text-sm text-muted">
              {t.adminLoading}
            </span>
          )}
        </div>

        {!list ? (
          <p className="p-4 text-sm text-muted">{t.adminLoading}</p>
        ) : list.users.length === 0 ? (
          <p className="p-4 text-sm text-muted">{t.adminEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line-soft text-left text-xs font-bold tracking-wider text-muted uppercase">
                  <th scope="col" className="px-4 py-3">
                    {t.adminColUser}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t.adminRoleLabel}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t.adminFilterResume}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t.adminJoined}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    <span className="sr-only">{t.adminActions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.users.map((u) => {
                  const isMe = u.email === me.email
                  return (
                    <tr key={u.id} className="border-b border-line-soft last:border-0">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-sm font-bold ${
                              u.role === 'admin' ? 'bg-brand text-white' : 'bg-subtle text-soft'
                            }`}
                          >
                            {(u.name.trim()[0] ?? '?').toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                              <span className="break-all">{u.name}</span>
                              {isMe && <span className="rounded-full border border-line-strong px-1.5 text-[11px] font-bold text-soft">{t.adminYou}</span>}
                            </div>
                            <div className="text-[13px] break-all text-muted">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {isMe ? (
                          <span className="rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-white">{t.adminRole.admin}</span>
                        ) : (
                          <select
                            value={u.role}
                            disabled={busy === u.id}
                            onChange={(e) => void changeRole(u, e.target.value as 'user' | 'admin')}
                            aria-label={`${t.adminRoleLabel}: ${u.name}`}
                            className={`${SELECT} h-9`}
                          >
                            <option value="user">{t.adminRole.user}</option>
                            <option value="admin">{t.adminRole.admin}</option>
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {u.has_resume ? (
                          <span className="rounded-full bg-ok-tint px-2.5 py-1 text-xs font-bold text-ok">{t.adminUploaded}</span>
                        ) : (
                          <span className="text-muted">{t.adminNone}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-soft">{date(u.joined)}</td>
                      <td className="px-4 py-3.5 text-right">
                        {!isMe && (
                          <button
                            type="button"
                            disabled={busy === u.id}
                            onClick={() => void remove(u)}
                            aria-label={`${t.adminDelete}: ${u.name}`}
                            title={t.adminDelete}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-line-soft text-danger hover:bg-danger-tint disabled:opacity-50"
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {list && list.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-4 py-3 text-[13px] text-muted">
            <span>{t.adminPage(list.page, list.last_page)}</span>
            {list.last_page > 1 && (
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={SMALL_BUTTON}>
                  {t.adminPrev}
                </button>
                <button type="button" disabled={page >= list.last_page} onClick={() => setPage(page + 1)} className={SMALL_BUTTON}>
                  {t.adminNext}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
