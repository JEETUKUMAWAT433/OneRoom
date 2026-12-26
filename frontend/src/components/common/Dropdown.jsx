import { useEffect, useId, useRef, useState } from 'react'
import { RiArrowDownSLine } from '@remixicon/react'

export default function Dropdown({
  label = 'Options',
  trigger,
  showArrow = true,
  triggerClassName = '',
  items = [],
  onSelect,
  disabled = false,
  align = 'right',
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const menuRef = useRef(null)
  const menuId = useId()

  useEffect(() => {
    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false)
      } else if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        const enabledItems = [...(menuRef.current?.querySelectorAll('[role="menuitem"]:not(:disabled)') || [])]
        if (enabledItems.length === 0) return
        event.preventDefault()
        const currentIndex = enabledItems.indexOf(document.activeElement)
        const nextIndex =
          event.key === 'ArrowDown'
            ? (currentIndex + 1) % enabledItems.length
            : (currentIndex <= 0 ? enabledItems.length : currentIndex) - 1
        enabledItems[nextIndex].focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function chooseItem(item) {
    if (item.disabled) return
    onSelect?.(item)
    item.onSelect?.(item)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className={`relative inline-block text-left ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={trigger ? label : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className={`ui-focus inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface-card px-3.5 text-sm font-medium text-ink shadow-sm transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 ${triggerClassName}`}
      >
        {trigger || label}
        {showArrow && (
          <RiArrowDownSLine
            className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        )}
      </button>
      {open && (
        <div
          id={menuId}
          ref={menuRef}
          role="menu"
          aria-label={label}
          className={`absolute z-30 mt-2 min-w-48 rounded-xl border border-line bg-surface-card p-1.5 shadow-card ${align === 'left' ? 'left-0' : 'right-0'}`}
        >
          {items.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id || item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => chooseItem(item)}
                className="ui-focus flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-ink transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
              >
                {Icon && <Icon className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />}
                {item.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
