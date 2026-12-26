export default function Card({
  as: Element = 'section',
  children,
  padding = 'md',
  className = '',
  ...props
}) {
  const paddingClass = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  }[padding] ?? 'p-5 sm:p-6'

  return (
    <Element
      {...props}
      className={`rounded-2xl border border-line bg-surface-card shadow-card ${paddingClass} ${className}`}
    >
      {children}
    </Element>
  )
}
