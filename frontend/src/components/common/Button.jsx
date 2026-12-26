import { RiLoader4Line } from '@remixicon/react'

const variants = {
  primary:
    'border border-transparent bg-brand-600 text-white shadow-sm hover:bg-brand-700 focus-visible:ring-brand-500',
  secondary:
    'border border-line bg-surface-card text-ink shadow-sm hover:bg-surface-muted focus-visible:ring-brand-500',
  outline:
    'border border-line bg-transparent text-ink hover:bg-surface-muted focus-visible:ring-brand-500',
  ghost: 'border border-transparent bg-transparent text-ink-muted hover:bg-surface-muted hover:text-ink focus-visible:ring-brand-500',
  danger:
    'border border-transparent bg-danger-600 text-white shadow-sm hover:bg-danger-700 focus-visible:ring-danger-600',
}

const sizes = {
  sm: 'min-h-9 gap-2 rounded-lg px-3 text-sm',
  md: 'min-h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'min-h-12 gap-2.5 rounded-xl px-5 text-base',
}

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  trailingIcon: TrailingIcon,
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`ui-focus inline-flex items-center justify-center font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
    >
      {loading ? (
        <RiLoader4Line className="size-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />
      )}
      {children}
      {!loading && TrailingIcon && <TrailingIcon className="size-4 shrink-0" aria-hidden="true" />}
    </button>
  )
}
