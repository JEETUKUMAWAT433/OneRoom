import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  RiCalendarScheduleLine,
  RiEyeLine,
  RiEyeOffLine,
  RiVideoChatLine,
} from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import Input from '../components/common/Input.jsx'
import Loader from '../components/common/Loader.jsx'
import Toast from '../components/common/Toast.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import meetingService from '../services/meetingService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'
import { getDateTimeInputValues, zonedDateTimeToUtc } from '../utils/meetingDateTime.js'

function getLocalTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

const timeZoneOptions = Array.from(new Set([
  'UTC',
  getLocalTimeZone(),
  ...(typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []),
])).sort()

function getInitialDateTime(timeZone) {
  return getDateTimeInputValues(new Date(Date.now() + 60 * 60 * 1000), timeZone)
}

function Toggle({ checked, onChange, label, description, id }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
        <p className="mt-1 text-sm leading-5 text-ink-muted">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`ui-focus relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-600'}`}
      >
        <span
          className={`inline-block size-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`}
        />
      </button>
    </div>
  )
}

function getValidationErrors(error) {
  const details = error.response?.data?.error?.details
  if (!Array.isArray(details)) return {}
  return details.reduce((result, detail) => {
    if (detail.field) result[detail.field] = detail.message
    return result
  }, {})
}

export default function ScheduleMeeting() {
  const { meetingId } = useParams()
  const navigate = useNavigate()
  const editing = Boolean(meetingId)
  const [timeZone, setTimeZone] = useState(getLocalTimeZone())
  const [initialDateTime] = useState(() => getInitialDateTime(getLocalTimeZone()))
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(initialDateTime.date)
  const [time, setTime] = useState(initialDateTime.time)
  const [duration, setDuration] = useState('60')
  const [passwordProtected, setPasswordProtected] = useState(false)
  const [originallyPasswordProtected, setOriginallyPasswordProtected] = useState(false)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false)
  const [guestAccessEnabled, setGuestAccessEnabled] = useState(false)
  const [loadingMeeting, setLoadingMeeting] = useState(editing)
  const [canEdit, setCanEdit] = useState(!editing)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!editing) return undefined
    let active = true
    meetingService.getMeeting(meetingId)
      .then((meeting) => {
        if (!active) return
        if (!meeting.isHost || meeting.status !== 'scheduled') {
          setFormError('Only the host can edit a meeting that has not started.')
          return
        }
        const meetingTimeZone = meeting.timeZone || 'UTC'
        const dateTime = getDateTimeInputValues(
          meeting.scheduledAt || new Date(Date.now() + 60 * 60 * 1000),
          meetingTimeZone,
        )
        setCanEdit(true)
        setTitle(meeting.title)
        setDescription(meeting.description || '')
        setDate(dateTime.date)
        setTime(dateTime.time)
        setDuration(String(meeting.duration || 60))
        setTimeZone(meetingTimeZone)
        setPasswordProtected(meeting.passwordProtected)
        setOriginallyPasswordProtected(meeting.passwordProtected)
        setWaitingRoomEnabled(meeting.waitingRoomEnabled)
        setGuestAccessEnabled(meeting.guestAccessEnabled)
      })
      .catch((error) => {
        if (active) setFormError(getApiErrorMessage(error, 'Unable to load this meeting for editing.'))
      })
      .finally(() => {
        if (active) setLoadingMeeting(false)
      })
    return () => {
      active = false
    }
  }, [editing, meetingId])

  async function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = {}
    const normalizedTitle = title.trim()
    const normalizedDescription = description.trim()
    const scheduledAt = zonedDateTimeToUtc(date, time, timeZone)
    const minutes = Number(duration)

    if (normalizedTitle.length < 2 || normalizedTitle.length > 120) {
      nextErrors.title = 'Meeting title must be between 2 and 120 characters.'
    }
    if (normalizedDescription.length > 2000) {
      nextErrors.description = 'Description must not exceed 2000 characters.'
    }
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      nextErrors.duration = 'Duration must be between 1 and 1440 minutes.'
    }
    if (!scheduledAt) {
      nextErrors.scheduledAt = 'Choose a valid date and time in the selected time zone.'
    } else if (scheduledAt.getTime() <= Date.now()) {
      nextErrors.scheduledAt = 'Choose a future date and time.'
    }
    if (passwordProtected) {
      const passwordRequired = !editing || !originallyPasswordProtected
      if (passwordRequired && password.length < 8) {
        nextErrors.password = 'Use at least 8 characters.'
      } else if (password && password.length < 8) {
        nextErrors.password = 'Use at least 8 characters.'
      } else if (password && new TextEncoder().encode(password).length > 72) {
        nextErrors.password = 'Password must not exceed 72 UTF-8 bytes.'
      }
    }

    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    const details = {
      title: normalizedTitle,
      description: normalizedDescription,
      scheduledAt: scheduledAt.toISOString(),
      duration: minutes,
      timeZone,
      waitingRoomEnabled,
      guestAccessEnabled,
    }
    if (!passwordProtected && editing) details.password = null
    else if (password) details.password = password

    setSubmitting(true)
    try {
      if (editing) {
        await meetingService.updateScheduledMeeting(meetingId, details)
      } else {
        await meetingService.createMeeting(details)
      }
      navigate('/dashboard', {
        replace: true,
        state: { notice: editing ? 'Meeting updated successfully.' : 'Meeting scheduled successfully.' },
      })
    } catch (error) {
      setErrors(getValidationErrors(error))
      setFormError(getApiErrorMessage(
        error,
        editing ? 'Unable to update this meeting. Please try again.' : 'Unable to schedule the meeting. Please try again.',
      ))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardLayout className="max-w-4xl">
      <header className="mb-7">
        <p className="text-sm font-medium text-brand-600">Meetings</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {editing ? 'Edit scheduled meeting' : 'Schedule a meeting'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          Choose when and how your meeting will run. The selected time zone is saved with the schedule.
        </p>
      </header>

      <Card className="max-w-3xl">
        <Toast
          open={Boolean(formError)}
          variant="error"
          message={formError}
          onDismiss={() => setFormError('')}
          className="mb-6"
        />
        {loadingMeeting ? (
          <Loader label="Loading scheduled meeting..." />
        ) : editing && !canEdit ? (
          <div className="space-y-4">
            <p role="alert" className="text-sm text-danger-600">{formError}</p>
            <Link
              to="/dashboard"
              className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-line px-4 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Back to dashboard
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <Input
              label="Meeting title"
              name="title"
              placeholder="e.g. Product planning"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              error={errors.title}
              required
            />

            <div>
              <label htmlFor="scheduled-meeting-description" className="mb-1.5 block text-sm font-medium text-ink">
                Description <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <textarea
                id="scheduled-meeting-description"
                name="description"
                rows={4}
                maxLength={2000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                aria-invalid={errors.description ? 'true' : undefined}
                placeholder="Add an agenda or a few details for participants."
                className={`ui-focus w-full resize-y rounded-xl border bg-surface-card px-3.5 py-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-ink-muted ${errors.description ? 'border-danger-600 focus-visible:ring-danger-600' : 'border-line'}`}
              />
              {errors.description && <p className="mt-1.5 text-sm text-danger-600">{errors.description}</p>}
              <p className="mt-1.5 text-right text-xs text-ink-muted">{description.length}/2000</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Date"
                type="date"
                name="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
              <Input
                label="Start time"
                type="time"
                name="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                error={errors.scheduledAt}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="meeting-time-zone" className="mb-1.5 block text-sm font-medium text-ink">Time zone</label>
                <select
                  id="meeting-time-zone"
                  name="timeZone"
                  value={timeZone}
                  onChange={(event) => setTimeZone(event.target.value)}
                  className="ui-focus min-h-11 w-full rounded-xl border border-line bg-surface-card px-3.5 text-sm text-ink"
                >
                  {!timeZoneOptions.includes(timeZone) && <option value={timeZone}>{timeZone}</option>}
                  {timeZoneOptions.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                </select>
              </div>
              <Input
                label="Duration (minutes)"
                type="number"
                name="duration"
                min="1"
                max="1440"
                step="1"
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                error={errors.duration}
                required
              />
            </div>

            <div className="space-y-4 rounded-xl border border-line p-4">
              <Toggle
                id="scheduled-meeting-password-toggle"
                checked={passwordProtected}
                onChange={(enabled) => {
                  setPasswordProtected(enabled)
                  if (!enabled) setPassword('')
                }}
                label="Require a meeting password"
                description="Participants will need the password to join."
              />
              {passwordProtected && (
                <Input
                  label="Meeting password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  placeholder={editing && originallyPasswordProtected ? 'Leave blank to keep current password' : 'At least 8 characters'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  error={errors.password}
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Hide meeting password' : 'Show meeting password'}
                      className="ui-focus inline-flex size-8 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
                    >
                      {showPassword ? <RiEyeOffLine className="size-5" aria-hidden="true" /> : <RiEyeLine className="size-5" aria-hidden="true" />}
                    </button>
                  }
                  required={!editing || !originallyPasswordProtected}
                />
              )}
            </div>

            <div className="space-y-4 rounded-xl border border-line p-4">
              <Toggle
                id="scheduled-meeting-waiting-room-toggle"
                checked={waitingRoomEnabled}
                onChange={setWaitingRoomEnabled}
                label="Enable waiting room"
                description="Keep participants in a waiting area until the host admits them."
              />
            </div>
            <div className="space-y-4 rounded-xl border border-line p-4">
              <Toggle
                id="scheduled-meeting-guest-access-toggle"
                checked={guestAccessEnabled}
                onChange={setGuestAccessEnabled}
                label="Allow guest participants"
                description="Guests without OneRoom accounts may join by name when enabled."
              />
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate('/dashboard')}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" icon={editing ? RiCalendarScheduleLine : RiVideoChatLine} loading={submitting}>
                {editing ? 'Save changes' : 'Schedule meeting'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </DashboardLayout>
  )
}
