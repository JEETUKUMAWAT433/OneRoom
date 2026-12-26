import { Link, useLocation } from 'react-router-dom'
import {
  RiArrowRightUpLine,
  RiCalendarScheduleLine,
  RiHistoryLine,
  RiLoginBoxLine,
  RiPulseLine,
  RiVideoChatLine,
} from '@remixicon/react'
import Card from '../components/common/Card.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import Toast from '../components/common/Toast.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const quickActions = [
  {
    title: 'New Meeting',
    description: 'Start a video meeting with your team.',
    to: '/meetings/new',
    icon: RiVideoChatLine,
    tone: 'bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200',
  },
  {
    title: 'Join Meeting',
    description: 'Join a meeting using its invitation details.',
    to: '/meetings/join',
    icon: RiLoginBoxLine,
    tone: 'bg-sky-50 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200',
  },
  {
    title: 'Schedule Meeting',
    description: 'Plan a meeting for a later time.',
    to: '/meetings/schedule',
    icon: RiCalendarScheduleLine,
    tone: 'bg-violet-50 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200',
  },
]

function SectionHeading({ id, title, action }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id={id} className="text-base font-semibold text-ink">{title}</h2>
      {action}
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const location = useLocation()

  return (
    <DashboardLayout>
      {location.state?.notice && (
        <Toast variant="success" message={location.state.notice} className="mb-6" />
      )}

      <section aria-labelledby="dashboard-welcome" className="mb-8">
        <p className="text-sm font-medium text-brand-600">Your workspace</p>
        <h1 id="dashboard-welcome" className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Welcome back, {user.name}
        </h1>
        <p className="mt-2 text-sm text-ink-muted sm:text-base">
          Start a meeting or pick up where your team left off.
        </p>
      </section>

      <section aria-labelledby="quick-actions-heading" className="mb-9">
        <SectionHeading id="quick-actions-heading" title="Quick actions" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {quickActions.map(({ title, description, to, icon: Icon, tone }) => (
            <Card
              key={to}
              as={Link}
              to={to}
              aria-label={`${title}. ${description}`}
              className="group flex min-h-36 items-start gap-4 transition duration-150 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className={`inline-flex size-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{title}</span>
                  <RiArrowRightUpLine
                    className="size-4 shrink-0 text-ink-muted transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-600"
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-1.5 block text-sm leading-5 text-ink-muted">{description}</span>
              </span>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(17rem,0.85fr)]">
        <section aria-labelledby="upcoming-meetings-heading">
          <SectionHeading
            id="upcoming-meetings-heading"
            title="Upcoming meetings"
            action={
              <Link
                to="/meetings/history"
                className="ui-focus rounded-lg px-2 py-1 text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                Meeting history
              </Link>
            }
          />
          <Card padding="none" className="min-h-64">
            <EmptyState
              icon={RiCalendarScheduleLine}
              title="No upcoming meetings"
              description="Scheduled meetings will appear here when meeting scheduling is available."
              className="py-12"
            />
          </Card>
        </section>

        <section aria-labelledby="meeting-statistics-heading">
          <SectionHeading id="meeting-statistics-heading" title="Meeting statistics" />
          <Card padding="none" className="min-h-64">
            <EmptyState
              icon={RiPulseLine}
              title="Statistics will appear here"
              description="Meeting totals and participation insights will be shown once meeting data is available."
              className="py-12"
            />
          </Card>
        </section>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="recent-meetings-heading">
          <SectionHeading id="recent-meetings-heading" title="Recent meetings" />
          <Card padding="none" className="min-h-56">
            <EmptyState
              icon={RiHistoryLine}
              title="No recent meetings"
              description="Your past meetings will appear here. No sample meeting records are shown."
              className="py-10"
            />
          </Card>
        </section>

        <section aria-labelledby="recent-activity-heading">
          <SectionHeading id="recent-activity-heading" title="Recent activity" />
          <Card padding="none" className="min-h-56">
            <EmptyState
              icon={RiPulseLine}
              title="No recent activity"
              description="Account and meeting activity will appear here when available."
              className="py-10"
            />
          </Card>
        </section>
      </div>
    </DashboardLayout>
  )
}
