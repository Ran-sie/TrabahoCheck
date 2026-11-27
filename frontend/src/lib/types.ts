export type RiskLevel = 'low' | 'medium' | 'high'
export type Severity = 'low' | 'medium' | 'high'
export type Lang = 'en' | 'tl'

export interface Bilingual {
  en: string
  tl: string
}

export interface RedFlag {
  title: string
  detail: string
  tl: { title: string; detail: string }
  severity: Severity
  evidence: string | null
}

export interface CompanyDomain {
  domain: string
  age_days: number | null
  exists: boolean
}

export interface CheckResult {
  score: number
  level: RiskLevel
  flags: RedFlag[]
  positives: Bilingual[]
  company: CompanyDomain[]
  /** Set when the optional AI opinion is turned on; used to ask for it afterwards. */
  review_id: string | null
}

export interface Resume {
  name: string
  size: number
  uploaded_at: string
}

export interface Experience {
  title: string
  company: string | null
  start: string | null
  end: string | null
  description: string | null
}

export interface Education {
  school: string
  degree: string | null
  start: string | null
  end: string | null
}

/** Everything the user edits on their profile page. */
export interface ProfileFields {
  name: string
  email: string
  phone: string | null
  location: string | null
  headline: string | null
  summary: string | null
  website: string | null
  skills: string[]
  experience: Experience[]
  education: Education[]
  certifications: string[]
  languages: string[]
}

export interface User extends ProfileFields {
  /** "admin" only for the site owner. */
  role: 'user' | 'admin'
  resume: Resume | null
}

export interface AiReview {
  risk: number
  level: RiskLevel
  /** The headline result: the AI's risk, kept at or above a critical rule's floor. */
  final: { score: number; level: RiskLevel }
  summary: Bilingual
  reasons: Bilingual[]
}

export type FitLevel = 'strong' | 'partial' | 'weak'

/** How well the logged-in user's profile fits the job they just checked. */
export interface JobFit {
  score: number
  level: FitLevel
  summary: Bilingual
  matched: string[]
  missing: string[]
  tips: Bilingual[]
}

export type ResumeLevel = 'strong' | 'okay' | 'weak'

/** AI feedback on the saved profile, treated as the user's resume. */
export interface ResumeReview {
  score: number
  level: ResumeLevel
  summary: Bilingual
  strengths: Bilingual[]
  improvements: Bilingual[]
  /** A better headline and summary the user can copy into their profile. */
  headline: string | null
  about: string | null
}

/** One practice interview question for a checked job, with a hint on how to answer. */
export interface InterviewQuestion {
  question: Bilingual
  tip: Bilingual
}

export type AnswerLevel = 'strong' | 'okay' | 'weak'

/** The AI's feedback on one typed interview answer. */
export interface InterviewFeedback {
  /** 0 to 10. */
  score: number
  level: AnswerLevel
  good: Bilingual[]
  improve: Bilingual[]
  /** A better answer, in the language the user answered in. */
  sample: string
}
