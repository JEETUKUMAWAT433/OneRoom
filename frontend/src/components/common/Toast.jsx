import { useEffect } from 'react'
import { RiAlertLine, RiCheckLine, RiCloseLine, RiErrorWarningLine, RiInformationLine } from '@remixicon/react'

const variants = {
  success: {
    Icon: RiCheckLine,
    className: 'border-success-600/20 bg-success-50 text-success-700 dark:bg-success-600/10 dark:text-green-300',
    role: 'status',
  },
  error: {
    Icon: RiErrorWarningLine,
    className: 'border-danger-600/20 bg-danger-50 text-danger-700 dark:bg-danger-600/10 dark:text-red-300',
    role: 'alert',
  },
  warning: {
    Icon: RiAlertLine,
    className: 'border-warning-600/20 bg-warning-50 text-warning-700 dark:bg-warning-600/10 dark:text-orange-300',
    role: 'status',
  },
  info: {
    Icon: RiInformationLine,
    className: 'border-brand-600/20 bg-brand-50 text-brand-700 dark:bg-brand-600/10 dark:text-brand-200',
    role: 'status',
  },
}

export default function Toast({
  open = true,
  title,
  message,
  variant = 'info',
  duration = 5000,
  onDismiss,
  className = '',
}) {
  useEffect(() => {
    if (!open || !duration || !onDismiss) return undefined
    const timeoutId = window.setTimeout(onDismiss, duration)
    return () => window.clearTimeout(timeoutId)
  }, [duration, onDismiss, open])

  if (!open) return null

  const { Icon, className: variantClassName, role } = variants[variant] || variants.info

  return (
    <div
      role={role}
      className={`flex w-full max-w-md items-start gap-3 rounded-xl border p-4 shadow-card ${variantClassName} ${className}`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {message && <p className={`text-sm ${title ? 'mt-0.5 opacity-90' : ''}`}>{message}</p>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ui-focus -mr-1 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg transition hover:bg-black/5 dark:hover:bg-white/10"
        >
          <RiCloseLine className="size-5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
