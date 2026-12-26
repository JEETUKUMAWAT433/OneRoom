import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { RiCloseLine, RiLogoutBoxRLine } from '@remixicon/react'
import Button from '../common/Button.jsx'

export default function Sidebar({
  items = [],
  open = false,
  onClose,
  onLogout,
  logoutLoading = false,
  className = '',
}) {
  useEffect(() => {
    if (!open) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, open])

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close dashboard navigation"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line bg-surface-card pt-16 transition-transform duration-200 lg:sticky lg:top-16 lg:z-10 lg:h-[calc(100vh-4rem)] lg:w-60 lg:pt-0 ${open ? 'visible translate-x-0' : 'invisible -translate-x-full lg:visible lg:translate-x-0'} ${className}`}
      >
        <div className="flex items-center justify-between px-4 py-4 lg:hidden">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Workspace</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard navigation"
            className="ui-focus inline-flex size-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted"
          >
            <RiCloseLine className="size-5" aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Dashboard navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `ui-focus flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'}`
                }
              >
                {Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
                <span className="truncate">{item.label}</span>
                {item.badge && <span className="ml-auto">{item.badge}</span>}
              </NavLink>
            )
          })}
        </nav>
        <div className="border-t border-line p-3">
          <Button
            variant="ghost"
            icon={RiLogoutBoxRLine}
            loading={logoutLoading}
            onClick={onLogout}
            className="w-full justify-start"
          >
            Log out
          </Button>
        </div>
      </aside>
    </>
  )
}
