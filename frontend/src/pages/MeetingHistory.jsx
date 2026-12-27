import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RiHistoryLine } from '@remixicon/react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import Input from '../components/common/Input.jsx'
import Loader from '../components/common/Loader.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import meetingService from '../services/meetingService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'
import { zonedDateTimeToUtc } from '../utils/meetingDateTime.js'

const PAGE_SIZE = 10

function getLocalTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

function nextCalendarDate(date) {
  const next = new Date(`${date}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

function getDateBoundary(date, timeZone, isEnd) {
  if (!date) return undefined
  const boundaryDate = isEnd ? nextCalendarDate(date) : date
  const boundary = zonedDateTimeToUtc(boundaryDate, '00:00', timeZone)
  if (!boundary) return null
  return isEnd ? new Date(boundary.getTime() - 1).toISOString() : boundary.toISOString()
}

function formatDateTime(value, timeZone) {
  if (!value) return '—'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(value))
}

function formatStatus(status) {
  const variants = {
    scheduled: 'primary',
    active: 'success',
    ended: 'neutral',
    cancelled: 'danger',
  }
  return <Badge variant={variants[status] || 'neutral'}>{status}</Badge>
}

export default function MeetingHistory() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState({ meetings: [], page: 1, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const timeZone = getLocalTimeZone()

  useEffect(() => {
    const controller = new AbortController()
    const from = getDateBoundary(fromDate, timeZone, false)
    const to = getDateBoundary(toDate, timeZone, true)
    if (from === null || to === null) {
      setError('A selected calendar day cannot be resolved in your time zone.')
      setLoading(false)
      return () => controller.abort()
    }
    if (fromDate && toDate && fromDate > toDate) {
      setError('The end date must be on or after the start date.')
      setLoading(false)
      return () => controller.abort()
    }

    setLoading(true)
    setError('')
    meetingService.getMeetingHistory({
      search: search.trim(),
      status,
      from,
      to,
      page,
      limit: PAGE_SIZE,
    }, controller.signal)
      .then((nextResult) => setResult(nextResult))
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(loadError, 'Unable to load meeting history.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [fromDate, page, refresh, search, status, timeZone, toDate])

  useEffect(() => {
    if (!result.meetings.some((meeting) => meeting.status === 'active')) return undefined

    const refreshHistory = () => setRefresh((value) => value + 1)
    const interval = window.setInterval(refreshHistory, 60_000)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshHistory()
    }
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [result.meetings])

  function updateFilter(setFilter, value) {
    setFilter(value)
    setPage(1)
  }

  return (
    <DashboardLayout className="max-w-6xl">
      <header className="mb-7">
        <p className="text-sm font-medium text-brand-600">Meetings</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Meeting history</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          Meetings you hosted or joined, shown in {timeZone}.
        </p>
      </header>

      <Card className="mb-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search"
            type="search"
            name="search"
            placeholder="Meeting title or ID"
            value={search}
            maxLength={100}
            onChange={(event) => updateFilter(setSearch, event.target.value)}
          />
          <div>
            <label htmlFor="history-status" className="mb-1.5 block text-sm font-medium text-ink">Status</label>
            <select
              id="history-status"
              value={status}
              onChange={(event) => updateFilter(setStatus, event.target.value)}
              className="ui-focus min-h-11 w-full rounded-xl border border-line bg-surface-card px-3.5 text-sm text-ink"
            >
              <option value="">All statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="active">Active</option>
              <option value="ended">Ended</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <Input
            label="From date"
            type="date"
            name="fromDate"
            value={fromDate}
            onChange={(event) => updateFilter(setFromDate, event.target.value)}
          />
          <Input
            label="To date"
            type="date"
            name="toDate"
            value={toDate}
            onChange={(event) => updateFilter(setToDate, event.target.value)}
          />
        </div>
      </Card>

      <Card padding="none">
        {loading ? (
          <div className="flex min-h-64 items-center justify-center"><Loader label="Loading meeting history..." /></div>
        ) : error ? (
          <p role="alert" className="px-5 py-10 text-center text-sm text-danger-600">{error}</p>
        ) : result.meetings.length === 0 ? (
          <EmptyState
            icon={RiHistoryLine}
            title="No meeting history found"
            description="Try changing your search or filters, or schedule a new meeting."
            action={
              <Link
                to="/meetings/schedule"
                className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
              >
                Schedule a meeting
              </Link>
            }
            className="py-14"
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="border-b border-line bg-surface-muted/60 text-xs uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Meeting</th>
                    <th scope="col" className="px-5 py-3 font-medium">Host</th>
                    <th scope="col" className="px-5 py-3 font-medium">Start time</th>
                    <th scope="col" className="px-5 py-3 font-medium">End time</th>
                    <th scope="col" className="px-5 py-3 font-medium">Duration</th>
                    <th scope="col" className="px-5 py-3 font-medium">Participants</th>
                    <th scope="col" className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {result.meetings.map((meeting) => (
                    <tr key={meeting.meetingId} className="align-top">
                      <td className="max-w-64 px-5 py-4">
                        <p className="font-medium text-ink">{meeting.title}</p>
                        <p className="mt-1 break-all text-xs text-ink-muted">{meeting.meetingId}</p>
                        {meeting.isHost && meeting.status === 'scheduled' && (
                          <Link
                            to={`/meetings/${encodeURIComponent(meeting.meetingId)}/edit`}
                            className="mt-2 inline-flex text-xs font-medium text-brand-700 hover:underline"
                          >
                            Edit schedule
                          </Link>
                        )}
                      </td>
                      <td className="px-5 py-4 text-ink">{meeting.hostName}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-ink-muted">{formatDateTime(meeting.startTime, timeZone)}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-ink-muted">{formatDateTime(meeting.endTime, timeZone)}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-ink-muted">
                        {meeting.duration} min{meeting.status === 'active' ? ' (ongoing)' : ''}
                      </td>
                      <td className="px-5 py-4 text-ink-muted">{meeting.participantCount}</td>
                      <td className="px-5 py-4">{formatStatus(meeting.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-muted">
                {result.total} {result.total === 1 ? 'meeting' : 'meetings'}
                {result.totalPages > 0 && ` · Page ${result.page} of ${result.totalPages}`}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((current) => Math.min(result.totalPages, current + 1))}
                  disabled={page >= result.totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </DashboardLayout>
  )
}
