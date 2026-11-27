import type { Strings } from './strings'
import type { InterviewFeedback, InterviewQuestion, JobFit, ProfileFields, ResumeReview, User } from './types'

const TOKEN_KEY = 'token'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Storage can be blocked; the user will simply have to log in again next visit.
  }
}

/** Which kind of problem it was, so the page can word it in the chosen language. */
export type AuthProblem =
  | 'login'
  | 'fileType'
  | 'fileSize'
  | 'unreadable'
  | 'emailTaken'
  | 'weak'
  | 'email'
  | 'expired'
  | 'network'
  | 'generic'

export class AuthError extends Error {
  problem: AuthProblem

  constructor(problem: AuthProblem) {
    super(problem)
    this.problem = problem
  }
}

/** The sentence shown for a problem, in the chosen language. */
export function authMessage(problem: string, t: Strings): string {
  switch (problem) {
    case 'login':
      return t.errAuthLogin
    case 'emailTaken':
      return t.errAuthEmailTaken
    case 'weak':
      return t.errAuthWeak
    case 'email':
      return t.errAuthEmail
    case 'fileType':
      return t.resumeErrType
    case 'fileSize':
      return t.resumeErrSize
    case 'unreadable':
      return t.resumeErrUnreadable
    case 'network':
      return t.errNetwork
    default:
      return t.errAuthGeneric
  }
}

async function call<T>(method: string, path: string, body?: unknown, token = getToken()): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new AuthError('network')
  }

  const data = await res.json().catch(() => null)
  if (res.ok) return data as T

  if (res.status === 401) throw new AuthError('expired')
  if (res.status === 422) {
    if (data?.message === 'unreadable') throw new AuthError('unreadable')
    if (data?.errors?.resume) {
      throw new AuthError(/greater|large|kilobytes/i.test(String(data.errors.resume[0])) ? 'fileSize' : 'fileType')
    }
    if (data?.errors?.password) throw new AuthError('weak')
    const emailError: unknown = data?.errors?.email?.[0]
    if (typeof emailError === 'string') {
      throw new AuthError(/taken|already/i.test(emailError) ? 'emailTaken' : 'email')
    }
    throw new AuthError('login')
  }
  throw new AuthError('generic')
}

/** Details found in the resume. Nothing is saved until the user presses Save. */
export interface AutofillResult {
  /** Text fields are null and lists are empty when the resume did not have them. */
  fields: Omit<ProfileFields, 'email' | 'name' | 'phone' | 'location' | 'headline' | 'summary' | 'website'> & {
    name: string | null
    phone: string | null
    location: string | null
    headline: string | null
    summary: string | null
    website: string | null
  }
  by: 'ai' | 'rules'
}

interface Session {
  token: string
  user: User
}

/** Sends the resume as a file (not JSON) and returns the updated profile. */
async function uploadResume(file: File): Promise<{ user: User }> {
  const form = new FormData()
  form.append('resume', file)
  let res: Response
  try {
    res = await fetch('/api/me/resume', {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${getToken() ?? ''}` },
      body: form,
    })
  } catch {
    throw new AuthError('network')
  }
  const data = await res.json().catch(() => null)
  if (res.ok) return data as { user: User }
  if (res.status === 401) throw new AuthError('expired')
  if (res.status === 422 || res.status === 413) {
    const message = String(data?.errors?.resume?.[0] ?? '')
    throw new AuthError(res.status === 413 || /greater|large|kilobytes|failed to upload/i.test(message) ? 'fileSize' : 'fileType')
  }
  throw new AuthError('generic')
}

/** Fetches the resume with the login and hands it to the browser as a download. */
async function downloadResume(name: string): Promise<void> {
  let res: Response
  try {
    res = await fetch('/api/me/resume', { headers: { Authorization: `Bearer ${getToken() ?? ''}` } })
  } catch {
    throw new AuthError('network')
  }
  if (res.status === 401) throw new AuthError('expired')
  if (!res.ok) throw new AuthError('generic')
  const url = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const authApi = {
  uploadResume,
  downloadResume,
  autofill: () => call<AutofillResult>('POST', '/me/resume/autofill'),
  removeResume: () => call<{ user: User }>('DELETE', '/me/resume'),
  register: (input: { name: string; email: string; password: string }) => call<Session>('POST', '/register', input),
  login: (input: { email: string; password: string }) => call<Session>('POST', '/login', input),
  logout: () => call<{ ok: boolean }>('POST', '/logout'),
  me: (token: string) => call<{ user: User }>('GET', '/me', undefined, token),
  update: (input: ProfileFields) => call<{ user: User }>('PUT', '/me', input),
}

export type JobFitResult = { ok: true; fit: JobFit } | { ok: false; code: 'expired' | 'empty_profile' | 'unavailable' | 'network' | 'login' }

/** Asks how well the logged-in user's profile fits the job from a finished check. */
export async function fetchJobFit(id: string): Promise<JobFitResult> {
  let res: Response
  try {
    res = await fetch('/api/job-fit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${getToken() ?? ''}`,
      },
      body: JSON.stringify({ id }),
    })
  } catch {
    return { ok: false, code: 'network' }
  }

  if (res.ok) return { ok: true, fit: (await res.json()) as JobFit }
  if (res.status === 401) return { ok: false, code: 'login' }
  const data = await res.json().catch(() => null)
  if (data?.code === 'expired' || data?.code === 'empty_profile') return { ok: false, code: data.code }
  return { ok: false, code: 'unavailable' }
}

export type ResumeReviewResult =
  | { ok: true; review: ResumeReview }
  | { ok: false; code: 'empty_profile' | 'unavailable' | 'network' | 'login' }

/** Asks the AI to review the saved profile as a resume. */
export async function fetchResumeReview(): Promise<ResumeReviewResult> {
  let res: Response
  try {
    res = await fetch('/api/me/resume/review', {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${getToken() ?? ''}` },
    })
  } catch {
    return { ok: false, code: 'network' }
  }

  if (res.ok) return { ok: true, review: (await res.json()) as ResumeReview }
  if (res.status === 401) return { ok: false, code: 'login' }
  const data = await res.json().catch(() => null)
  if (data?.code === 'empty_profile') return { ok: false, code: 'empty_profile' }
  return { ok: false, code: 'unavailable' }
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export type ChatResult = { ok: true; reply: string } | { ok: false; code: 'unavailable' | 'network' | 'login' | 'limit' | 'expired' }

/** Sends a question about a checked job, with the chat so far, and gets the AI's answer. */
export async function sendChat(messages: ChatMessage[], reviewId: string, lang: string): Promise<ChatResult> {
  let res: Response
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${getToken() ?? ''}`,
      },
      body: JSON.stringify({ messages: messages.slice(-12), review_id: reviewId, lang }),
    })
  } catch {
    return { ok: false, code: 'network' }
  }

  if (res.ok) {
    const data = await res.json().catch(() => null)
    return typeof data?.reply === 'string' ? { ok: true, reply: data.reply } : { ok: false, code: 'unavailable' }
  }
  if (res.status === 401) return { ok: false, code: 'login' }
  if (res.status === 429) return { ok: false, code: 'limit' }
  if (res.status === 404) return { ok: false, code: 'expired' }
  return { ok: false, code: 'unavailable' }
}

export type InterviewProblem = 'expired' | 'unavailable' | 'network' | 'login' | 'limit'

export type InterviewResult<T> = { ok: true; data: T } | { ok: false; code: InterviewProblem }

async function interviewCall<T>(path: string, body: unknown): Promise<InterviewResult<T>> {
  let res: Response
  try {
    res = await fetch(`/api/interview/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${getToken() ?? ''}`,
      },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, code: 'network' }
  }

  if (res.ok) {
    const data = await res.json().catch(() => null)
    return data ? { ok: true, data: data as T } : { ok: false, code: 'unavailable' }
  }
  if (res.status === 401) return { ok: false, code: 'login' }
  if (res.status === 404) return { ok: false, code: 'expired' }
  if (res.status === 429) return { ok: false, code: 'limit' }
  return { ok: false, code: 'unavailable' }
}

/** Five practice interview questions for a checked job. */
export async function fetchInterviewQuestions(id: string): Promise<InterviewResult<InterviewQuestion[]>> {
  const result = await interviewCall<{ questions: InterviewQuestion[] }>('questions', { id })
  return result.ok ? { ok: true, data: result.data.questions } : result
}

/** A score and tips for one typed answer. */
export function fetchInterviewFeedback(id: string, question: string, answer: string): Promise<InterviewResult<InterviewFeedback>> {
  return interviewCall<InterviewFeedback>('feedback', { id, question, answer })
}

export interface AdminStats {
  users: number
  new_this_week: number
  with_resume: number
  admins: number
}

export interface AdminUser {
  id: number
  name: string
  email: string
  role: 'user' | 'admin'
  has_resume: boolean
  joined: string | null
}

export interface AdminUserPage {
  users: AdminUser[]
  page: number
  last_page: number
  total: number
}

export interface AdminFilters {
  search: string
  role: '' | 'user' | 'admin'
  resume: '' | 'yes' | 'no'
  sort: 'newest' | 'oldest' | 'name'
}

/** Admin-only calls. The server checks the role on every one of them. */
export const adminApi = {
  stats: () => call<AdminStats>('GET', '/admin/stats'),
  users: (filters: AdminFilters, page: number) => {
    const params = new URLSearchParams({ page: String(page), sort: filters.sort })
    if (filters.search) params.set('search', filters.search)
    if (filters.role) params.set('role', filters.role)
    if (filters.resume) params.set('resume', filters.resume)
    return call<AdminUserPage>('GET', `/admin/users?${params}`)
  },
  setRole: (id: number, role: 'user' | 'admin') => call<{ ok: boolean }>('PUT', `/admin/users/${id}/role`, { role }),
  remove: (id: number) => call<{ ok: boolean }>('DELETE', `/admin/users/${id}`),
}
