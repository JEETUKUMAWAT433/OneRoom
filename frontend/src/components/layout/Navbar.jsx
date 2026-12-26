import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { RiCloseLine, RiMenuLine, RiMoonLine, RiSunLine, RiVideoChatLine } from '@remixicon/react'
import { useTheme } from '../../context/ThemeContext.jsx'

export default function Navbar({
  brand = 'OneRoom',
  brandHref = '/',
  navigation = [],
  actions,
  onMenuClick,
}) {
  const { theme, toggleTheme } = useTheme()
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false)
  const ThemeIcon = theme === 'dark' ? RiSunLine : RiMoonLine

  return (
    <header className="relative z-20 border-b border-line bg-surface-card">
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              aria-label="Open dashboard navigation"
              className="ui-focus inline-flex size-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted lg:hidden"
            >
              <RiMenuLine className="size-5" aria-hidden="true" />
            </button>
          )}
          <Link to={brandHref} className="ui-focus inline-flex items-center gap-2.5 rounded-lg text-ink">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <RiVideoChatLine className="size-5" aria-hidden="true" />
            </span>
            <span className="truncate text-base font-semibold tracking-tight">{brand}</span>
          </Link>
        </div>

        {navigation.length > 0 && (
          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `ui-focus rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="ui-focus inline-flex size-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
          >
            <ThemeIcon className="size-5" aria-hidden="true" />
          </button>
          {navigation.length > 0 && (
            <button
              type="button"
              onClick={() => setMobileNavigationOpen((isOpen) => !isOpen)}
              aria-expanded={mobileNavigationOpen}
              aria-label={mobileNavigationOpen ? 'Close main navigation' : 'Open main navigation'}
              className="ui-focus inline-flex size-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted md:hidden"
            >
              {mobileNavigationOpen ? (
                <RiCloseLine className="size-5" aria-hidden="true" />
              ) : (
                <RiMenuLine className="size-5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
      {mobileNavigationOpen && navigation.length > 0 && (
        <nav aria-label="Mobile main navigation" className="border-t border-line bg-surface-card p-3 md:hidden">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileNavigationOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  )
}
