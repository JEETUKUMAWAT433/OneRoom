import { Link } from 'react-router-dom'
import {
  RiCalendarScheduleLine,
  RiShieldCheckLine,
  RiVideoChatLine,
} from '@remixicon/react'
import Card from '../common/Card.jsx'
import Footer from './Footer.jsx'
import LandingNavbar from './LandingNavbar.jsx'

const highlights = [
  { Icon: RiVideoChatLine, label: 'Clear, reliable video conversations' },
  { Icon: RiShieldCheckLine, label: 'Your account stays protected' },
  { Icon: RiCalendarScheduleLine, label: 'A focused space for collaboration' },
]

export default function AuthLayout({ eyebrow, title, description, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <LandingNavbar />
      <main className="mx-auto grid w-full max-w-screen-xl flex-1 items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:px-8 lg:py-16">
        <section className="mx-auto w-full max-w-md">
          <Link to="/" className="ui-focus mb-7 inline-flex items-center gap-2 rounded-xl text-ink">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <RiVideoChatLine className="size-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight">OneRoom</span>
          </Link>
          <Card className="shadow-lg shadow-slate-900/5">
            <p className="text-sm font-semibold text-brand-600">{eyebrow}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-ink-muted">{description}</p>
            <div className="mt-7">{children}</div>
          </Card>
        </section>

        <aside className="relative hidden min-h-[440px] overflow-hidden rounded-3xl bg-slate-950 p-10 text-white shadow-xl shadow-slate-900/10 lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.45),_transparent_55%)]" />
          <div className="relative">
            <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
              <RiVideoChatLine className="size-6" aria-hidden="true" />
            </span>
            <p className="mt-10 max-w-lg text-3xl font-semibold leading-tight tracking-tight xl:text-4xl">
              Great conversations make great things happen.
            </p>
            <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">
              OneRoom brings your people together with a calmer, clearer way to collaborate.
            </p>
          </div>
          <ul className="relative grid gap-4">
            {highlights.map(({ Icon, label }) => (
              <li key={label} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-white/10 text-indigo-200">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </aside>
      </main>
      <Footer />
    </div>
  )
}
