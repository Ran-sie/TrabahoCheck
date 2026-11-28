import { useEffect, useRef, type ReactNode } from 'react'
import Icon, { IconBadge, type IconName } from './Icon'

interface Props {
  open: boolean
  title: string
  icon: IconName
  closeLabel: string
  onClose: () => void
  children: ReactNode
}

/**
 * A panel that slides in from the right (full screen on phones). It uses the
 * browser's modal dialog, so focus stays inside and Escape closes it. The
 * content stays mounted while closed, so a chat or interview keeps its progress.
 */
export default function Drawer({ open, title, icon, closeLabel, onClose, children }: Props) {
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
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        // A click on the dark backdrop (outside the panel) closes it.
        if (e.target === e.currentTarget) onClose()
      }}
      className="drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-full overflow-hidden border-0 bg-transparent p-0 text-ink backdrop:bg-black/40 sm:w-[480px]"
    >
      <div className="flex h-full flex-col bg-page shadow-2xl sm:border-l sm:border-line-soft">
        <div className="flex items-center gap-3 border-b border-line-soft bg-card px-5 py-4">
          <IconBadge name={icon} size={36} />
          <h2 className="min-w-0 flex-1 text-base font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            title={closeLabel}
            className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-[10px] text-soft hover:bg-subtle hover:text-ink"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  )
}
