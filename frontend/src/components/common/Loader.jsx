import { RiLoader4Line } from '@remixicon/react'

const sizes = {
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-9',
}

export default function Loader({ label = 'Loading', size = 'md', className = '' }) {
  return (
    <span role="status" className={`inline-flex items-center gap-2 text-sm text-ink-muted ${className}`}>
      <RiLoader4Line className={`${sizes[size] || sizes.md} animate-spin text-brand-600`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}
