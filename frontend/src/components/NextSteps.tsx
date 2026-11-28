import { useLang } from '../lib/lang-context'
import type { RiskLevel } from '../lib/types'

export default function NextSteps({ level }: { level: RiskLevel }) {
  const { t } = useLang()
  const { title, items } = t.steps[level]

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-card p-5 sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      <ol className="flex flex-col gap-2.5 text-sm leading-normal text-soft">
        {items.map((item, i) => (
          <li key={item} className="flex gap-3">
            <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-tint text-xs font-bold text-brand">{i + 1}</span>
            {item}
          </li>
        ))}
      </ol>
    </div>
  )
}
