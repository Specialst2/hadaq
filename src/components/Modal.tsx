import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { translate, type Language } from '@/format'

export function Modal({
  label,
  lang,
  onClose,
  children,
  kind = '',
}: {
  label: string
  lang: Language
  onClose: () => void
  children: ReactNode
  kind?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={'sheet ' + kind}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="sheetBody">
        <button
          type="button"
          aria-label={translate(lang)('Close', 'إغلاق')}
          className="round close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
