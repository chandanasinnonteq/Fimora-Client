import { useEffect } from "react"
import { createPortal } from "react-dom"
import { AlertCircle, Check, X } from "lucide-react"

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined
    // duration: 0 keeps the snackbar open until the user closes it
    const duration =
      typeof toast.duration === "number" ? toast.duration : 3200
    if (duration <= 0) return undefined
    const timer = window.setTimeout(onClose, duration)
    return () => window.clearTimeout(timer)
  }, [toast, onClose])

  if (!toast) return null

  const tone = toast.tone || "success"
  const Icon = tone === "error" ? AlertCircle : Check

  return createPortal(
    <div className={`app-toast app-toast--${tone}`} role="status" aria-live="polite">
      <span className="app-toast__icon" aria-hidden="true">
        <Icon size={16} />
      </span>
      <p>{toast.message}</p>
      <button type="button" aria-label="Dismiss notification" onClick={onClose}>
        <X size={15} />
      </button>
    </div>,
    document.body,
  )
}
