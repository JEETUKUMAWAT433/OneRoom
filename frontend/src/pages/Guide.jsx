import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  RiArrowUpLine,
  RiChat3Line,
  RiLoginBoxLine,
  RiShareBoxLine,
  RiShieldCheckLine,
  RiThumbDownLine,
  RiThumbUpLine,
  RiVideoChatLine,
} from '@remixicon/react'
import Footer from '../components/layout/Footer.jsx'
import LandingNavbar from '../components/layout/LandingNavbar.jsx'

const guideSections = [
  {
    id: 'create',
    number: '01',
    title: 'Create a meeting',
    description: 'Start a meeting now or schedule one for later.',
    icon: RiVideoChatLine,
    steps: [
      'Sign in to OneRoom, or create an account.',
      'From your dashboard, choose New Meeting or Schedule Meeting.',
      'Set options such as guest access, a meeting password, or a waiting room.',
      'Create the meeting and share its invitation link or meeting ID.',
    ],
    link: { to: '/meetings/new', label: 'Create a meeting' },
  },
  {
    id: 'join',
    number: '02',
    title: 'Join a meeting',
    description: 'Use an invitation link or meeting ID to get to the lobby.',
    icon: RiLoginBoxLine,
    steps: [
      'Open the invitation link, or choose Join Meeting and enter the meeting ID.',
      'Enter the meeting password if one is required.',
      'If joining as a guest, enter the name you want others to see.',
      'If there is a waiting room, wait for the host to admit you.',
    ],
    link: { to: '/meetings/join', label: 'Join a meeting' },
  },
  {
    id: 'in-meeting',
    number: '03',
    title: 'Get ready and collaborate',
    description: 'Check your devices before joining, then use the meeting controls.',
    icon: RiShareBoxLine,
    steps: [
      'In the lobby, preview your camera and choose whether to enable your camera and microphone.',
      'Select Join Now when you are ready. Your selected camera and microphone are published when you join.',
      'During the meeting, use the controls to manage your camera, microphone, and screen sharing.',
      'Use meeting chat to send text messages. Choose Leave to exit, or End Meeting if you are the host.',
    ],
    link: { to: '/meetings/join', label: 'Go to meeting join' },
  },
  {
    id: 'host',
    number: '04',
    title: 'Manage access as a host',
    description: 'Choose how people enter and handle waiting-room requests.',
    icon: RiShieldCheckLine,
    steps: [
      'When creating a meeting, enable a waiting room if you want to approve participants.',
      'When someone requests to join, admit or deny them from the host controls.',
      'A scheduled meeting must be started by its host before participants can enter the room.',
      'Use End Meeting to close the meeting for everyone; Leave only exits your own session.',
    ],
    link: { to: '/meetings/new', label: 'Set up a meeting' },
  },
]

const troubleshootingTips = [
  {
    title: 'Camera or microphone not working?',
    text: 'Allow browser access to your camera and microphone, check that the correct devices are selected, and confirm they are enabled in the lobby.',
  },
  {
    title: 'Can’t enter the room?',
    text: 'Check the meeting ID and password, make sure the host has started the meeting, and wait for host approval if a waiting room is enabled.',
  },
  {
    title: 'Meeting media won’t connect?',
    text: 'The LiveKit service must be configured on the server and reachable from your browser. Contact your OneRoom administrator if the issue continues.',
  },
]

function scrollGuideToTop() {
  const startY = window.scrollY
  const duration = 650
  const startTime = performance.now()

  function animateScroll(currentTime) {
    const progress = Math.min((currentTime - startTime) / duration, 1)
    const easedProgress = progress < 0.5
      ? 4 * progress ** 3
      : 1 - Math.pow(-2 * progress + 2, 3) / 2

    window.scrollTo(0, Math.round(startY * (1 - easedProgress)))

    if (progress < 1) {
      window.requestAnimationFrame(animateScroll)
    }
  }

  window.requestAnimationFrame(animateScroll)
}

export default function Guide() {
  const [feedback, setFeedback] = useState('')
  const [showBackToTop, setShowBackToTop] = useState(false)

  useEffect(() => {
    function updateBackToTopVisibility() {
      setShowBackToTop(window.scrollY > 200)
    }

    updateBackToTopVisibility()
    window.addEventListener('scroll', updateBackToTopVisibility, { passive: true })
    return () => window.removeEventListener('scroll', updateBackToTopVisibility)
  }, [])

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-950">
      <LandingNavbar />
      <main>
        <section className="border-b border-slate-200 bg-white px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-screen-xl">
            <p className="text-sm font-semibold text-brand-600">OneRoom Guide</p>
            <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
              Make your next meeting easy.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
              A practical walkthrough for creating meetings, joining with the right setup, and
              collaborating with the features available in OneRoom.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/meetings/new"
                className="ui-focus inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
              >
                Create a meeting
              </Link>
              <Link
                to="/meetings/join"
                className="ui-focus inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Join a meeting
              </Link>
            </div>
            <nav aria-label="Guide sections" className="mt-10 flex flex-wrap gap-2">
              {guideSections.map(({ id, title }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="ui-focus rounded-full border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
                >
                  {title}
                </a>
              ))}
              <a
                href="#troubleshooting"
                className="ui-focus rounded-full border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
              >
                Troubleshooting
              </a>
            </nav>
          </div>
        </section>

        <div className="mx-auto grid max-w-screen-xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:px-8 lg:py-20">
          <div className="space-y-8">
            {guideSections.map(({ id, number, title, description, icon: Icon, steps, link }) => (
              <section
                key={id}
                id={id}
                className="scroll-mt-28 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
              >
                <div className="flex items-start gap-4">
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
                      Step {number}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                  </div>
                </div>
                <ol className="mt-6 space-y-3">
                  {steps.map((step) => (
                    <li key={step} className="flex gap-3 text-sm leading-6 text-slate-700">
                      <span className="mt-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                        <span className="sr-only">Done:</span>
                        <RiShieldCheckLine className="size-3.5" aria-hidden="true" />
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
                <Link
                  to={link.to}
                  className="ui-focus mt-6 inline-flex items-center gap-2 rounded text-sm font-semibold text-brand-700 hover:text-brand-800"
                >
                  {link.label}
                  <RiShareBoxLine className="size-4" aria-hidden="true" />
                </Link>
              </section>
            ))}

            <section
              id="troubleshooting"
              className="scroll-mt-28 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
                  <RiChat3Line className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
                    Quick help
                  </p>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight">Troubleshooting</h2>
                </div>
              </div>
              <div className="mt-6 divide-y divide-slate-100">
                {troubleshootingTips.map(({ title, text }) => (
                  <div key={title} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="h-fit rounded-3xl bg-slate-950 p-6 text-white lg:sticky lg:top-28">
            <p className="text-sm font-semibold text-indigo-200">Good to know</p>
            <h2 className="mt-2 text-xl font-semibold">A couple of meeting basics</h2>
            <ul className="mt-5 space-y-4 text-sm leading-6 text-slate-300">
              <li>
                <strong className="text-white">You control your media.</strong> The lobby lets you
                check your devices before joining.
              </li>
              <li>
                <strong className="text-white">Access depends on the host.</strong> Guest access,
                passwords, and waiting rooms are meeting settings.
              </li>
              <li>
                <strong className="text-white">Leave and End are different.</strong> Only the host
                can end the meeting for everyone.
              </li>
            </ul>
            <Link
              to="/meetings/join"
              className="ui-focus mt-6 inline-flex items-center gap-2 rounded font-semibold text-white hover:text-indigo-200"
            >
              Join a meeting
              <RiLoginBoxLine className="size-4" aria-hidden="true" />
            </Link>
          </aside>
        </div>

        <section className="border-t border-slate-200 bg-white px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-screen-xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Was this guide helpful?</h2>
              <p className="mt-1 text-sm text-slate-600">
                Your choice is only shown here; OneRoom does not currently submit or store guide feedback.
              </p>
              {feedback && (
                <p className="mt-3 text-sm font-medium text-emerald-700" role="status">
                  Thanks for letting us know.
                </p>
              )}
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                aria-pressed={feedback === 'helpful'}
                onClick={() => setFeedback('helpful')}
                className={`ui-focus inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  feedback === 'helpful'
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <RiThumbUpLine className="size-4" aria-hidden="true" />
                Helpful
              </button>
              <button
                type="button"
                aria-pressed={feedback === 'not-helpful'}
                onClick={() => setFeedback('not-helpful')}
                className={`ui-focus inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  feedback === 'not-helpful'
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <RiThumbDownLine className="size-4" aria-hidden="true" />
                Not helpful
              </button>
            </div>
          </div>
        </section>
      </main>
      {showBackToTop && (
        <button
          type="button"
          aria-label="Back to top"
          title="Back to top"
          onClick={scrollGuideToTop}
          className="ui-focus fixed bottom-6 right-6 z-30 inline-flex size-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition hover:-translate-y-0.5 hover:bg-brand-700"
        >
          <RiArrowUpLine className="size-5" aria-hidden="true" />
        </button>
      )}
      <Footer />
    </div>
  )
}
