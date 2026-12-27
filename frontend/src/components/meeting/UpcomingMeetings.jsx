import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RiCalendarScheduleLine } from '@remixicon/react'
import Badge from '../common/Badge.jsx'
import Button from '../common/Button.jsx'
import EmptyState from '../common/EmptyState.jsx'
import Loader from '../common/Loader.jsx'
import Toast from '../common/Toast.jsx'
import ConfirmDialog from '../common/ConfirmDialog.jsx'
import meetingService from '../../services/meetingService.js'
import getApiErrorMessage from '../../utils/getApiErrorMessage.js'

function formatMeetingTime(meeting) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: meeting.timeZone || 'UTC',
  }).format(new Date(meeting.startTime))
}

export default function UpcomingMeetings() {
  const [meetings, setMeetings] = useState([])
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [pendingCancel, setPendingCancel] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [inviteMeetingId, setInviteMeetingId] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviting, setInviting] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    meetingService.getMeetingHistory({
      status: 'scheduled',
      from: new Date().toISOString(),
      page: 1,
      limit: 5,
    })
      .then((result) => {
        if (active) {
          setMeetings(result.meetings)
          setError('')
        }
      })
      .catch((loadError) => {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load upcoming meetings.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refresh])

  async function cancelMeeting() {
    if (!pendingCancel) return
    setCancelling(true)
    try {
      await meetingService.cancelScheduledMeeting(pendingCancel.meetingId)
      setPendingCancel(null)
      setRefresh((value) => value + 1)
    } catch (cancelError) {
      setError(getApiErrorMessage(cancelError, 'Unable to cancel this meeting.'))
      setPendingCancel(null)
    } finally {
      setCancelling(false)
    }
  }

  async function sendInvitation(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setInviting(true)
    try {
      await meetingService.inviteMeetingParticipant(inviteMeetingId, inviteEmail.trim())
      setInviteEmail('')
      setInviteMeetingId('')
      setNotice('Meeting invitation sent.')
    } catch (inviteError) {
      setError(getApiErrorMessage(inviteError, 'Unable to send this invitation.'))
    } finally {
      setInviting(false)
    }
  }

  if (loading) {
    return <div className="flex min-h-64 items-center justify-center"><Loader label="Loading upcoming meetings..." /></div>
  }

  return (
    <>
      {error && <Toast variant="error" message={error} onDismiss={() => setError('')} className="m-4" />}
      {notice && <Toast variant="success" message={notice} onDismiss={() => setNotice('')} className="mx-4 mt-4" />}
      {meetings.length === 0 && error ? (
        <p role="alert" className="px-5 py-10 text-center text-sm text-ink-muted">
          Upcoming meetings could not be loaded.
        </p>
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={RiCalendarScheduleLine}
          title="No upcoming meetings"
          description="Meetings you schedule will appear here."
          action={
            <Link
              to="/meetings/schedule"
              className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
            >
              Schedule a meeting
            </Link>
          }
          className="py-12"
        />
      ) : (
        <ul className="divide-y divide-line">
          {meetings.map((meeting) => (
            <li key={meeting.meetingId} className="flex flex-col gap-4 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-semibold text-ink">{meeting.title}</h3>
                    <Badge variant="primary">Scheduled</Badge>
                    {meeting.isHost && <Badge variant="neutral">Host</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">
                    {formatMeetingTime(meeting)} · {meeting.duration} min · {meeting.timeZone || 'UTC'}
                  </p>
                  <p className="mt-1 truncate text-xs text-ink-muted">ID: {meeting.meetingId}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link
                    to={`/meetings/join?meetingId=${encodeURIComponent(meeting.meetingId)}`}
                    className="ui-focus inline-flex min-h-9 items-center justify-center rounded-lg border border-line bg-surface-card px-3 text-sm font-medium text-ink shadow-sm hover:bg-surface-muted"
                  >
                    Open
                  </Link>
                  {meeting.isHost && (
                    <>
                      <Link
                        to={`/meetings/${encodeURIComponent(meeting.meetingId)}/edit`}
                        className="ui-focus inline-flex min-h-9 items-center justify-center rounded-lg border border-line px-3 text-sm font-medium text-ink hover:bg-surface-muted"
                      >
                        Edit
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger-600 hover:text-danger-700"
                        onClick={() => setPendingCancel(meeting)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setInviteMeetingId((current) => current === meeting.meetingId ? '' : meeting.meetingId)
                          setInviteEmail('')
                          setError('')
                        }}
                      >
                        Invite
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {inviteMeetingId === meeting.meetingId && (
                <form onSubmit={sendInvitation} className="flex w-full flex-col gap-2 border-t border-line pt-3 sm:flex-row">
                  <label className="sr-only" htmlFor={`invite-email-${meeting.meetingId}`}>Invitee email</label>
                  <input
                    id={`invite-email-${meeting.meetingId}`}
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    placeholder="OneRoom member email"
                    value={inviteEmail}
                    onChange={(event) => setInviteEmail(event.target.value)}
                    className="ui-focus min-h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface-card px-3 text-sm text-ink"
                  />
                  <Button type="submit" size="sm" loading={inviting}>Send invitation</Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(pendingCancel)}
        onClose={() => setPendingCancel(null)}
        onConfirm={cancelMeeting}
        title="Cancel scheduled meeting?"
        message={`"${pendingCancel?.title || 'This meeting'}" will no longer be available to participants.`}
        confirmLabel="Cancel meeting"
        loading={cancelling}
      />
    </>
  )
}
