const variants = {
  primary: 'bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200',
  success: 'bg-success-50 text-success-700 dark:bg-success-600/10 dark:text-green-300',
  danger: 'bg-danger-50 text-danger-700 dark:bg-danger-600/10 dark:text-red-300',
  warning: 'bg-warning-50 text-warning-700 dark:bg-warning-600/10 dark:text-orange-300',
  neutral: 'bg-surface-muted text-ink-muted',
}

export default function Badge({ children, variant = 'neutral', dot = false, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${variants[variant] || variants.neutral} ${className}`}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  )
}
