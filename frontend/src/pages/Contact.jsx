import { RiMailLine, RiPhoneLine } from '@remixicon/react'
import LandingNavbar from '../components/layout/LandingNavbar.jsx'
import Footer from '../components/layout/Footer.jsx'

const contactEmail = 'jeetukumawat.in@gmail.com'

export default function Contact() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <LandingNavbar />
      <main>
        <section className="border-b border-slate-200 bg-white px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-screen-xl">
            <p className="text-sm font-semibold text-brand-600">OneRoom Contact</p>
            <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
              Let's get in touch.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
              Have a question, idea, or feedback about OneRoom? Send a note and I'll get back to you.
            </p>
          </div>
        </section>

        <section className="mx-auto grid max-w-screen-xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8 lg:py-16">
          <aside className="h-fit rounded-3xl bg-slate-950 p-6 text-white sm:p-8">
            <h2 className="text-xl font-semibold">Contact details</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Prefer email or phone? Reach me directly.
            </p>
            <div className="mt-7 space-y-5">
              <a
                href={`mailto:${contactEmail}`}
                className="ui-focus flex items-start gap-3 rounded-lg text-slate-200 transition hover:text-white"
              >
                <RiMailLine className="mt-0.5 size-5 shrink-0 text-indigo-300" aria-hidden="true" />
                <span className="min-w-0 break-all text-sm">{contactEmail}</span>
              </a>
              <a
                href="tel:+919462105484"
                className="ui-focus flex items-center gap-3 rounded-lg text-slate-200 transition hover:text-white"
              >
                <RiPhoneLine className="size-5 shrink-0 text-indigo-300" aria-hidden="true" />
                <span className="text-sm">+91 94621 05484</span>
              </a>
            </div>
          </aside>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-sm font-semibold text-brand-600">Thanks for reaching out</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Let's make OneRoom better together.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              Have a question, idea, or feedback? I'd be happy to hear from you. Use the email or
              phone details here to get in touch.
            </p>
            {/* <p className="mt-6 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              Messages aren't collected or sent from this page. Please contact me directly using
              the details beside this note.
            </p> */}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}