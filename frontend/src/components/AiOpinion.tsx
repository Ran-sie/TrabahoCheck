import { useLang } from '../lib/lang-context'
import type { AiReview } from '../lib/types'
import { IconBadge } from './Icon'

/** The AI's analysis: the main explanation under the headline score. */
export default function AiOpinion({ review }: { review: AiReview }) {
  const { lang, t } = useLang()

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <IconBadge name="sparkle" size={36} />
        <h2 className="text-lg font-bold">{t.aiTitle}</h2>
      </div>

      <p className="text-[15px] leading-relaxed text-ink">{review.summary[lang]}</p>

      {review.reasons.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-sm font-semibold">{t.aiReasons}</div>
          <ul className="flex flex-col gap-2 text-sm leading-normal text-soft">
            {review.reasons.map((r) => (
              <li key={r.en} className="flex gap-2">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-brand" />
                {r[lang]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-muted">{t.aiNote}</p>
    </div>
  )
}
