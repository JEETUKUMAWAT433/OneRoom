import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { RiCloseLine, RiMenuLine, RiVideoChatLine } from '@remixicon/react'
import Button from '../common/Button.jsx'

const sections = [
  { label: 'Features', href: '#features' },
  { label: 'About', href: '#about' },
]

export default function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()

  function closeMenu() {
    setMenuOpen(false)
  }

  function navigateTo(path) {
    closeMenu()
    navigate(path)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[4.5rem] max-w-screen-xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="ui-focus inline-flex shrink-0 items-center gap-2.5 rounded-xl text-slate-950"
          aria-label="OneRoom home"
          onClick={closeMenu}
        >
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/20">
            <RiVideoChatLine className="size-5" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight sm:text-lg">OneRoom</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
          <Link to="/" className="ui-focus rounded-lg px-1 py-2 text-sm font-medium text-brand-700">
            Home
          </Link>
          {sections.map((section) => (
            <Link
              key={section.href}
              to={`/${section.href}`}
              className="ui-focus rounded-lg px-1 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-brand-700"
            >
              {section.label}
            </Link>
          ))}
          <Link
            to="/guide"
            className="ui-focus rounded-lg px-1 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-brand-700"
          >
            Guide
          </Link>
          <Link
            to="/contact"
            className="ui-focus rounded-lg px-1 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-brand-700"
          >
            Contact
          </Link>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" size="sm" onClick={() => navigateTo('/login')}>
            Login
          </Button>
          <Button size="sm" onClick={() => navigateTo('/signup')}>
            Get Started
          </Button>
        </div>

        <button
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-navigation"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
          className="ui-focus inline-flex size-10 items-center justify-center rounded-xl text-slate-700 transition hover:bg-slate-100 md:hidden"
        >
          {menuOpen ? (
            <RiCloseLine className="size-5" aria-hidden="true" />
          ) : (
            <RiMenuLine className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="landing-mobile-navigation"
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-4 md:hidden"
        >
          <div className="mx-auto flex max-w-screen-xl flex-col gap-1">
            <Link
              to="/"
              onClick={closeMenu}
              className="ui-focus rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Home
            </Link>
            {sections.map((section) => (
              <Link
                key={section.href}
                to={`/${section.href}`}
                onClick={closeMenu}
                className="ui-focus rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {section.label}
              </Link>
            ))}
            <Link
              to="/guide"
              onClick={closeMenu}
              className="ui-focus rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Guide
            </Link>
            <Link
              to="/contact"
              onClick={closeMenu}
              className="ui-focus rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Contact
            </Link>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
              <Button variant="secondary" onClick={() => navigateTo('/login')}>
                Login
              </Button>
              <Button onClick={() => navigateTo('/signup')}>Get Started</Button>
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}
