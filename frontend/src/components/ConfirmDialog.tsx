import { useEffect, useRef } from 'react'
import { IconBadge, type IconName } from './Icon'

interface Props {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  icon?: IconName
  /** Red confirm button for actions that cannot be undone easily. */
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * A small "Are you sure?" box. It uses the browser's own modal dialog, so the
 * keyboard stays inside it, Escape closes it, and the page behind is blocked.
 */
export default function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel, icon = 'warning', danger = false, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-text"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      onClick={(e) => {
        // A click on the dark backdrop (outside the box) cancels.
        if (e.target === e.currentTarget) onCancel()
      }}
      className="confirm-dialog m-auto w-[calc(100%-32px)] max-w-sm rounded-2xl border border-line-soft bg-card p-0 text-ink shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-4 p-6">
        <IconBadge name={icon} tone={danger ? 'danger' : 'brand'} size={44} />
        <div className="flex flex-col gap-1.5">
          <h2 id="confirm-title" className="text-lg font-bold">
            {title}
          </h2>
          <p id="confirm-text" className="text-sm leading-relaxed text-soft">
            {message}
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="h-11 cursor-pointer rounded-[10px] border border-line-strong bg-card px-5 text-sm font-semibold hover:bg-subtle"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-11 cursor-pointer rounded-[10px] px-5 text-sm font-semibold text-white ${
              danger ? 'bg-danger hover:opacity-90' : 'bg-brand hover:bg-brand-hover'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
