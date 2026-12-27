import { Link } from 'react-router-dom'
import { RiHistoryLine } from '@remixicon/react'
import Card from '../components/common/Card.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'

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

export default function DashboardSection({ page }) {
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
