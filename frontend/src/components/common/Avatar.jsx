import { useState } from 'react'

const sizes = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
  xl: 'size-16 text-xl',
}

const statusColors = {
  online: 'bg-success-600',
  busy: 'bg-danger-600',
  away: 'bg-warning-600',
  offline: 'bg-slate-400',
}

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export default function Avatar({ name = 'User', src, size = 'md', status, className = '' }) {
  const [imageFailed, setImageFailed] = useState(false)
  const initials = getInitials(name) || 'U'

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {src && !imageFailed ? (
        <img
          src={src}
          alt={name}
          onError={() => setImageFailed(true)}
          className={`${sizes[size] || sizes.md} rounded-full object-cover ring-2 ring-surface-card`}
        />
      ) : (
        <span
          aria-label={name}
          role="img"
          className={`${sizes[size] || sizes.md} inline-flex items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 ring-2 ring-surface-card dark:bg-brand-900 dark:text-brand-100`}
        >
          {initials}
        </span>
      )}
      {status && (
        <span
          aria-label={`Status: ${status}`}
          title={status}
          className={`absolute bottom-0 right-0 size-3 rounded-full ring-2 ring-surface-card ${statusColors[status] || statusColors.offline}`}
        />
      )}
    </span>
  )
}
