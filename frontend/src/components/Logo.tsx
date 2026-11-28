/** The TrabahoCheck mark: a shield holding a briefcase with a check, "a safe job". */
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M32 3.5 53.6 9.6A3 3 0 0 1 55.8 12.5V29c0 14.6-9.6 25.3-23.8 31.3C17.8 54.3 8.2 43.6 8.2 29V12.5a3 3 0 0 1 2.2-2.9L32 3.5Z"
        fill="var(--brand)"
      />
      <path d="M26.5 22.5v-3a2.5 2.5 0 0 1 2.5-2.5h6a2.5 2.5 0 0 1 2.5 2.5v3" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="16" y="22.5" width="32" height="22" rx="4.5" fill="#fff" />
      <path d="m23.5 33.5 5.5 5.5 11.5-11.5" stroke="#1e6b3a" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** "Trabaho" in ink, "Check" in brand blue, as in the logo. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      <span className="text-ink">Trabaho</span>
      <span className="text-brand">Check</span>
    </span>
  )
}
