import { useEffect, useRef, useState } from 'react'
import { useLang } from '../lib/lang-context'
import { MAX_IMAGE_BYTES, readImageText } from '../lib/ocr'
import Icon, { type IconName } from './Icon'

type ImageError = 'errImageType' | 'errImageSize' | 'errImageShort' | 'errImageRead'

/** How the job is added: a link, the pasted text, or a screenshot. */
export type InputMode = 'link' | 'text' | 'shot'

interface Props {
  loading: boolean
  mode: InputMode
  initialText?: string
  onModeChange: (mode: InputMode) => void
  onSubmit: (input: { url?: string; text?: string }) => void
}

const FOCUS = 'focus:outline-2 focus:outline-offset-2 focus:outline-brand'
const TABS: { mode: InputMode; icon: IconName }[] = [
  { mode: 'link', icon: 'link' },
  { mode: 'text', icon: 'text' },
  { mode: 'shot', icon: 'image' },
]

export default function CheckForm({ loading, mode, initialText = '', onModeChange, onSubmit }: Props) {
  const { t } = useLang()
  const [url, setUrl] = useState('')
  const [text, setText] = useState(initialText)
  const [reading, setReading] = useState<number | null>(null)
  const [imageError, setImageError] = useState<ImageError | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Free the preview image from memory when it is replaced or removed.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const busy = reading !== null
  const canSubmit = mode === 'link' ? url.trim().length > 0 : mode === 'text' ? text.trim().length > 0 : false
  const tabLabel: Record<InputMode, string> = { link: t.tabLink, text: t.tabText, shot: t.tabShot }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || loading || busy) return
    onSubmit(mode === 'link' ? { url: url.trim() } : { text: text.trim() })
  }

  /** Screenshot in, result out: read the image, then check it straight away. */
  async function handleImage(file: File | Blob) {
    setImageError(null)
    onModeChange('shot')

    if (!file.type.startsWith('image/')) {
      setImageError('errImageType')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('errImageSize')
      return
    }

    setPreview(URL.createObjectURL(file))
    setReading(0)
    try {
      const extracted = await readImageText(file, setReading)
      if (extracted.length < 40) {
        setImageError('errImageShort')
      } else {
        onSubmit({ text: extracted })
      }
    } catch {
      setImageError('errImageRead')
    } finally {
      setReading(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'))
    const file = item?.getAsFile()
    if (file) {
      e.preventDefault()
      void handleImage(file)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      onPaste={handlePaste}
      aria-label={t.formTitle}
      className="flex flex-col gap-4 rounded-[20px] border border-line-soft bg-card p-5 shadow-[0_12px_32px_rgba(23,24,26,0.08)] sm:p-7"
    >
      <div className="text-lg font-bold">{t.formTitle}</div>

      <div role="tablist" aria-label={t.formTabs} className="grid grid-cols-3 rounded-xl bg-subtle p-1">
        {TABS.map((tab) => (
          <button
            key={tab.mode}
            type="button"
            role="tab"
            aria-selected={mode === tab.mode}
            onClick={() => onModeChange(tab.mode)}
            className={`flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] text-sm font-semibold ${
              mode === tab.mode ? 'bg-card text-ink shadow-sm' : 'text-soft hover:text-ink'
            }`}
          >
            <Icon name={tab.icon} size={16} />
            {tabLabel[tab.mode]}
          </button>
        ))}
      </div>

      {mode === 'link' && (
        <div className="flex flex-col gap-2">
          <label htmlFor="joblink" className="text-sm font-semibold">
            {t.jobLink}
          </label>
          <input
            id="joblink"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t.linkPlaceholder}
            className={`h-[52px] w-full rounded-xl border border-line-strong bg-card px-4 text-base text-ink placeholder:text-muted ${FOCUS}`}
          />
        </div>
      )}

      {mode === 'text' && (
        <div className="flex flex-col gap-2">
          <label htmlFor="jobtext" className="text-sm font-semibold">
            {t.jobText}
          </label>
          <textarea
            id="jobtext"
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.pastePlaceholder}
            className={`w-full resize-y rounded-xl border border-line-strong bg-card px-4 py-3 text-base text-ink placeholder:text-muted ${FOCUS}`}
          />
        </div>
      )}

      {mode === 'shot' && !preview && (
        <button
          type="button"
          disabled={busy || loading}
          onClick={() => fileRef.current?.click()}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line-strong bg-page px-4 py-8 text-center hover:border-brand hover:bg-brand-tint disabled:cursor-wait"
        >
          <span className="text-brand">
            <Icon name="upload" size={28} />
          </span>
          <span className="text-base font-semibold">{t.shotDrop}</span>
          <span className="text-sm text-muted">{t.shotHint}</span>
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={t.uploadAria}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleImage(file)
        }}
      />

      {preview && mode === 'shot' && (
        <div className="flex items-center gap-4 rounded-xl border border-line-soft bg-page p-3">
          <img src={preview} alt={t.shotAlt} className="h-20 w-20 rounded-lg object-cover" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="text-sm font-semibold">
              {busy ? t.shotReading(reading) : loading ? t.shotChecking : t.shotDone}
            </div>
            {busy && (
              <div className="h-2 overflow-hidden rounded-full bg-track">
                <div className="h-full rounded-full bg-brand" style={{ width: `${reading}%` }} />
              </div>
            )}
          </div>
          {!busy && !loading && (
            <button type="button" onClick={() => setPreview(null)} className="min-h-11 cursor-pointer px-2 text-sm text-link underline">
              {t.remove}
            </button>
          )}
        </div>
      )}

      {imageError && (
        <p role="alert" className="rounded-[10px] bg-danger-tint px-4 py-3 text-sm text-danger">
          {t[imageError]}
        </p>
      )}

      {mode !== 'shot' && (
        <button
          type="submit"
          disabled={!canSubmit || loading || busy}
          className="flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-7 text-base font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? t.checking : t.checkThisJob}
          {!loading && <Icon name="arrow" size={18} strokeWidth={2.2} />}
        </button>
      )}

      <p className="text-[13px] leading-normal text-muted">{mode === 'link' ? t.linkHelp : t.shotPasteHint}</p>
    </form>
  )
}
