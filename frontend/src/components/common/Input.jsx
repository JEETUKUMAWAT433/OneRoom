import { useId } from 'react'

export default function Input({
  label,
  hint,
  error,
  icon: Icon,
  trailing,
  id,
  className = '',
  ...props
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const messageId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
          {props.required && <span className="ml-1 text-danger-600" aria-hidden="true">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
        )}
        <input
          {...props}
          id={inputId}
          aria-invalid={error ? 'true' : props['aria-invalid']}
          aria-describedby={messageId || props['aria-describedby']}
          className={`ui-focus min-h-11 w-full rounded-xl border bg-surface-card px-3.5 text-sm text-ink shadow-sm outline-none transition placeholder:text-ink-muted disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70 ${Icon ? 'pl-10' : ''} ${trailing ? 'pr-12' : ''} ${error ? 'border-danger-600 focus-visible:ring-danger-600' : 'border-line'} ${className}`}
        />
        {trailing && <span className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</span>}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm text-danger-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
