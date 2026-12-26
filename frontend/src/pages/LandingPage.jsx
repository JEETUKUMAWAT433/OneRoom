import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import {
  RiArrowRightLine,
  RiCalendarScheduleLine,
  RiChat3Line,
  RiCheckLine,
  RiGroupLine,
  RiLinkM,
  RiLoginBoxLine,
  RiMailLine,
  RiMicLine,
  RiMoreFill,
  RiPhoneLine,
  RiShareBoxLine,
  RiShareForwardLine,
  RiShieldCheckLine,
  RiTeamLine,
  RiVideoChatLine,
  RiVideoLine,
} from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import Footer from '../components/layout/Footer.jsx'
import LandingNavbar from '../components/layout/LandingNavbar.jsx'

const features = [
  {
    title: 'HD Video Meetings',
    description: 'Enjoy clear, reliable conversations that keep every expression and idea in focus.',
    icon: RiVideoChatLine,
    tone: 'bg-indigo-50 text-indigo-600',
  },
  {
    title: 'Screen Sharing',
    description: 'Share a screen or presentation so everyone can follow along and contribute.',
    icon: RiShareBoxLine,
    tone: 'bg-sky-50 text-sky-600',
  },
  {
    title: 'Real-Time Chat',
    description: 'Keep useful links, questions, and quick notes alongside the conversation.',
    icon: RiChat3Line,
    tone: 'bg-violet-50 text-violet-600',
  },
  {
    title: 'Meeting Scheduling',
    description: 'Plan time together and make it easy for participants to know what is next.',
    icon: RiCalendarScheduleLine,
    tone: 'bg-amber-50 text-amber-600',
  },
  {
    title: 'Secure Meetings',
    description: 'Thoughtful privacy controls help keep team conversations in the right room.',
    icon: RiShieldCheckLine,
    tone: 'bg-emerald-50 text-emerald-600',
  },
  {
    title: 'Participant Management',
    description: 'See who is in the room and keep group conversations organized.',
    icon: RiTeamLine,
    tone: 'bg-rose-50 text-rose-600',
  },
]

const steps = [
  {
    number: '01',
    title: 'Create a meeting',
    description: 'Set up a space for your team to meet, plan, or work through an idea together.',
    icon: RiVideoChatLine,
  },
  {
    number: '02',
    title: 'Share an invitation link',
    description: 'Invite participants with a simple link so they know exactly where to join.',
    icon: RiLinkM,
  },
  {
    number: '03',
    title: 'Join and collaborate',
    description: 'Meet face to face, share context, and move the conversation forward.',
    icon: RiGroupLine,
  },
]

function VideoMeetingPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[610px]" role="img" aria-label="Illustration of a OneRoom video meeting">
      <div className="absolute -inset-5 rounded-[2.5rem] bg-gradient-to-br from-indigo-200/70 via-sky-100/40 to-violet-200/60 blur-2xl" />
      <div className="relative rounded-[1.75rem] border border-white/10 bg-slate-950 p-3 shadow-2xl shadow-indigo-900/20 sm:p-4">
        <div className="flex items-center justify-between gap-3 px-1 pb-3 text-white">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold sm:text-sm">Product team catch-up</p>
            <p className="mt-0.5 text-[10px] text-slate-400 sm:text-xs">OneRoom · 4 participants</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-slate-200 sm:text-xs">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            In meeting
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="relative flex min-h-36 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-indigo-400 via-violet-400 to-fuchsia-300 sm:min-h-48">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(255,255,255,0.45),transparent_35%)]" />
            <div className="relative flex flex-col items-center">
              <span className="mb-2 inline-flex size-16 items-center justify-center rounded-full border-4 border-white/40 bg-indigo-950/15 text-xl font-semibold text-white shadow-lg">AM</span>
              <span className="rounded-full bg-slate-950/30 px-2.5 py-1 text-[10px] font-medium text-white sm:text-xs">Alex Morgan</span>
            </div>
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-slate-950/35 px-2 py-1 text-[9px] text-white sm:text-[10px]">
              <RiMicLine className="size-3" aria-hidden="true" />
              Speaking
            </span>
          </div>
          <div className="relative flex min-h-36 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-cyan-300 via-sky-400 to-blue-500 sm:min-h-48">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(255,255,255,0.5),transparent_35%)]" />
            <div className="relative flex flex-col items-center">
              <span className="mb-2 inline-flex size-16 items-center justify-center rounded-full border-4 border-white/40 bg-sky-950/15 text-xl font-semibold text-white shadow-lg">JL</span>
              <span className="rounded-full bg-slate-950/30 px-2.5 py-1 text-[10px] font-medium text-white sm:text-xs">Jordan Lee</span>
            </div>
          </div>
          <div className="relative flex min-h-32 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-amber-200 via-orange-300 to-rose-300 sm:min-h-40">
            <div className="relative flex flex-col items-center">
              <span className="mb-2 inline-flex size-12 items-center justify-center rounded-full border-4 border-white/50 bg-orange-950/10 text-base font-semibold text-white">SK</span>
              <span className="rounded-full bg-slate-950/30 px-2.5 py-1 text-[9px] font-medium text-white sm:text-[10px]">Sam Kim</span>
            </div>
          </div>
          <div className="relative flex min-h-32 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-emerald-200 via-teal-300 to-cyan-400 sm:min-h-40">
            <div className="relative flex flex-col items-center">
              <span className="mb-2 inline-flex size-12 items-center justify-center rounded-full border-4 border-white/50 bg-teal-950/10 text-base font-semibold text-white">TR</span>
              <span className="rounded-full bg-slate-950/30 px-2.5 py-1 text-[9px] font-medium text-white sm:text-[10px]">Taylor Reed</span>
            </div>
            <span className="absolute right-2 top-2 inline-flex size-6 items-center justify-center rounded-full bg-slate-950/30 text-white">
              <RiMoreFill className="size-4" aria-hidden="true" />
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2.5 sm:gap-3">
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-white/10 text-white sm:size-9">
            <RiMicLine className="size-4" aria-hidden="true" />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-white/10 text-white sm:size-9">
            <RiVideoLine className="size-4" aria-hidden="true" />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-brand-600 text-white sm:size-9">
            <RiShareForwardLine className="size-4" aria-hidden="true" />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-white/10 text-white sm:size-9">
            <RiChat3Line className="size-4" aria-hidden="true" />
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-rose-500 text-white sm:size-9">
            <RiPhoneLine className="size-4 rotate-[135deg]" aria-hidden="true" />
          </span>
        </div>
      </div>

      <div className="absolute -left-5 top-16 hidden items-center gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-2.5 shadow-xl shadow-slate-900/10 sm:flex lg:-left-12">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <RiShieldCheckLine className="size-5" aria-hidden="true" />
        </span>
        <span>
          <span className="block text-xs font-semibold text-slate-900">Private by design</span>
          <span className="mt-0.5 block text-[10px] text-slate-500">Your space, your control</span>
        </span>
      </div>
      <div className="absolute -right-3 bottom-24 hidden items-center gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-2.5 shadow-xl shadow-slate-900/10 sm:flex lg:-right-10">
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">HD</span>
        <span className="text-xs font-semibold text-slate-800">Clear, focused conversations</span>
      </div>
    </div>
  )
}

export default function LandingPage() {
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) return undefined
    const frameId = window.requestAnimationFrame(() => {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior })
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [location.hash])

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingNavbar />
      <main>
        <section id="home" className="relative scroll-mt-20 overflow-hidden bg-gradient-to-b from-indigo-50/70 via-white to-white">
          <div className="pointer-events-none absolute -right-28 -top-28 size-96 rounded-full bg-indigo-200/30 blur-3xl" />
          <div className="pointer-events-none absolute -left-40 bottom-0 size-80 rounded-full bg-sky-100/70 blur-3xl" />
          <div className="relative mx-auto grid max-w-screen-xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10 lg:px-8 lg:pb-28 lg:pt-24">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                A better way to meet
              </span>
              <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-[3.65rem]">
                Connect, Collaborate, and{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-blue-500 bg-clip-text text-transparent">
                  Meet Anywhere.
                </span>
              </h1>
              <p className="mt-6 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
                Bring your team together with clear video, simple collaboration, and meetings that fit
                the way you work—from wherever work happens.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button
                  size="lg"
                  trailingIcon={RiArrowRightLine}
                  onClick={() => navigate('/signup')}
                  className="shadow-lg shadow-brand-600/20"
                >
                  Start Meeting
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  icon={RiLoginBoxLine}
                  onClick={() => navigate('/meetings/join')}
                >
                  Join Meeting
                </Button>
              </div>
              <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
                <RiCheckLine className="size-4 text-emerald-600" aria-hidden="true" />
                Join with a meeting ID or invitation link.
              </div>
            </div>
            <div className="relative px-1 py-4 sm:px-5 lg:px-2">
              <VideoMeetingPreview />
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-screen-xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold text-brand-600">Everything in one place</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Meetings made for real collaboration
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Thoughtful tools help your team stay present, organized, and connected.
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {features.map(({ title, description, icon: Icon, tone }) => (
                <Card
                  key={title}
                  className="group border-slate-200/80 p-5 transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-slate-900/5 sm:p-6"
                >
                  <span className={`inline-flex size-12 items-center justify-center rounded-2xl ${tone}`}>
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-slate-50 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-screen-xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold text-brand-600">Simple from the start</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                How it works
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Getting everyone into the same conversation should be the easy part.
              </p>
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {steps.map(({ number, title, description, icon: Icon }) => (
                <Card key={number} className="relative border-slate-200/80 p-6 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold tracking-widest text-slate-300">{number}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="mx-auto grid max-w-screen-xl items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="relative mx-auto w-full max-w-lg">
              <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-indigo-100 via-sky-50 to-violet-100" />
              <div className="relative overflow-hidden rounded-[1.75rem] border border-indigo-100 bg-white p-6 shadow-xl shadow-indigo-900/5 sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-brand-600 text-white">
                    <RiVideoChatLine className="size-6" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-950">OneRoom</p>
                    <p className="text-xs text-slate-500">Better conversations, wherever you are</p>
                  </div>
                </div>
                <div className="mt-7 rounded-2xl bg-slate-950 p-5 text-white sm:p-6">
                  <p className="text-xs font-medium text-indigo-200">Our point of view</p>
                  <p className="mt-3 text-xl font-medium leading-8 tracking-tight sm:text-2xl">
                    Great work starts with a conversation that feels easy.
                  </p>
                  <div className="mt-6 flex items-center gap-2 text-xs text-slate-300">
                    <span className="inline-flex size-6 items-center justify-center rounded-full bg-white/10">
                      <RiCheckLine className="size-4 text-emerald-300" aria-hidden="true" />
                    </span>
                    Built around people, not meeting links
                  </div>
                </div>
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold text-brand-600">About OneRoom</p>
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-4xl">
                Make room for better conversations.
              </h2>
              <p className="mt-5 text-base leading-7 text-slate-600">
                OneRoom is being built to make remote collaboration feel more natural. From a quick
                check-in to a planned team session, the goal is to help people focus on the work and
                each other—not the tools.
              </p>
              <p className="mt-4 text-base leading-7 text-slate-600">
                We believe good communication should be clear, welcoming, and simple to join. OneRoom
                brings the essentials together in one calm, dependable workspace.
              </p>
              <Link
                to="/#features"
                className="ui-focus mt-7 inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-brand-700 transition hover:text-brand-800"
              >
                Explore the features
                <RiArrowRightLine className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
          <div className="mx-auto flex max-w-screen-xl flex-col items-start justify-between gap-6 rounded-[1.75rem] bg-gradient-to-r from-violet-700 via-purple-600 to-fuchsia-500 px-6 py-9 text-white shadow-xl shadow-indigo-900/15 sm:px-10 sm:py-11 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-indigo-100">Your next great conversation starts here</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Bring your people together.
              </h2>
              <p className="mt-2 text-sm leading-6 text-indigo-100 sm:text-base">
                OneRoom is getting ready for the way teams work today.
              </p>
            </div>
            <Button
              variant="secondary"
              size="lg"
              trailingIcon={RiArrowRightLine}
              onClick={() => navigate('/signup')}
              className="shrink-0 border-white bg-white text-indigo-700 hover:bg-indigo-50"
            >
              Get Started
            </Button>
          </div>
        </section>
      </main>

      <Footer className="border-slate-800 bg-slate-950 text-slate-300">
        <div className="grid gap-8 border-b border-slate-800 pb-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_1fr]">
          <div className="max-w-sm">
            <Link to="/" className="ui-focus inline-flex items-center gap-2.5 rounded-lg text-white">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-600">
                <RiVideoChatLine className="size-5" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold">OneRoom</span>
            </Link>
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Simple, thoughtful video meetings for people working together from anywhere.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Explore</h2>
            <nav aria-label="Footer navigation" className="mt-3 flex flex-col items-start gap-2.5 text-sm">
              <Link to="/" className="ui-focus rounded text-slate-400 transition hover:text-white">Home</Link>
              <Link to="/#features" className="ui-focus rounded text-slate-400 transition hover:text-white">Features</Link>
              <Link to="/#about" className="ui-focus rounded text-slate-400 transition hover:text-white">About</Link>
            </nav>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Get in touch</h2>
            <p className="mt-2 max-w-xs text-sm leading-6 text-slate-400">
              Questions, feedback, or ideas? I'd be happy to hear from you.
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <a href="mailto:jeetukumawat.in@gmail.com" className="ui-focus inline-flex items-center gap-2 rounded text-slate-300 transition hover:text-white">
                <RiMailLine className="size-4" aria-hidden="true" />
                jeetukumawat.in@gmail.com
              </a>
              <a href="tel:+919462105484" className="ui-focus flex items-center gap-2 rounded text-slate-300 transition hover:text-white">
                <RiPhoneLine className="size-4" aria-hidden="true" />
                +91 94621 05484
              </a>
            </div>
          </div>
        </div>
      </Footer>
    </div>
  )
}
