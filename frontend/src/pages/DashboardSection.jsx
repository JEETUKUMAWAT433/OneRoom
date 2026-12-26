import { Link } from 'react-router-dom'
import {
  RiHistoryLine,
  RiMoonLine,
  RiSunLine,
} from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import Avatar from '../components/common/Avatar.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'

const meetingSections = {
  meetingHistory: {
    title: 'Meeting History',
    description: 'There are no meeting records to show yet. Meeting history will appear here when available.',
    icon: RiHistoryLine,
  },
}

function PageHeading({ eyebrow = 'Workspace', title, description }) {
  return (
    <header className="mb-7">
      <p className="text-sm font-medium text-brand-600">{eyebrow}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
      {description && <p className="mt-2 text-sm leading-6 text-ink-muted">{description}</p>}
    </header>
  )
}

function ProfileSection() {
  const { user } = useAuth()
  const joinedDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })
    : 'Not available'

  return (
    <DashboardLayout>
      <PageHeading title="Profile" description="Your account information from OneRoom." />
      <Card className="max-w-3xl">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={user.name} src={user.avatar} size="xl" />
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-ink">{user.name}</h2>
            <p className="mt-1 break-all text-sm text-ink-muted">{user.email}</p>
          </div>
        </div>
        <dl className="mt-7 grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">Full name</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{user.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">Email address</dt>
            <dd className="mt-1 break-all text-sm font-medium text-ink">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">Member since</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{joinedDate}</dd>
          </div>
        </dl>
      </Card>
    </DashboardLayout>
  )
}

function SettingsSection() {
  const { theme, setTheme } = useTheme()

  return (
    <DashboardLayout>
      <PageHeading title="Settings" description="Choose how OneRoom looks on this device." />
      <Card className="max-w-3xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-ink">Appearance</h2>
            <p className="mt-1 text-sm text-ink-muted">Select a light or dark interface theme.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={theme === 'light' ? 'primary' : 'secondary'}
              icon={RiSunLine}
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
            >
              Light
            </Button>
            <Button
              variant={theme === 'dark' ? 'primary' : 'secondary'}
              icon={RiMoonLine}
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
            >
              Dark
            </Button>
          </div>
        </div>
      </Card>
    </DashboardLayout>
  )
}

export default function DashboardSection({ page }) {
  if (page === 'profile') return <ProfileSection />
  if (page === 'settings') return <SettingsSection />

  const section = meetingSections[page] || meetingSections.meetingHistory
  const Icon = section.icon

  return (
    <DashboardLayout>
      <PageHeading title={section.title} description={section.description} />
      <Card padding="none" className="max-w-3xl">
        <EmptyState
          icon={Icon}
          title={page === 'meetingHistory' ? 'No meeting history yet' : 'Meeting tools are coming soon'}
          description={section.description}
          action={
            <Link
              to="/dashboard"
              className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-line px-4 text-sm font-medium text-ink transition hover:bg-surface-muted"
            >
              Back to dashboard
            </Link>
          }
          className="py-14"
        />
      </Card>
    </DashboardLayout>
  )
}
