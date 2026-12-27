import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RiCalendarScheduleLine, RiEyeLine, RiEyeOffLine, RiVideoChatLine } from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import Input from '../components/common/Input.jsx'
import Toast from '../components/common/Toast.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import meetingService from '../services/meetingService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'
import { zonedDateTimeToUtc } from '../utils/meetingDateTime.js'

function toLocalDateTime(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return localDate.toISOString().slice(0, 16)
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

export default function CreateMeeting({ scheduledInitially = false }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [passwordProtected, setPasswordProtected] = useState(false)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false)
  const [guestAccessEnabled, setGuestAccessEnabled] = useState(false)
  const [scheduleForLater, setScheduleForLater] = useState(scheduledInitially)
  const [scheduledAt, setScheduledAt] = useState(() =>
    toLocalDateTime(new Date(Date.now() + 60 * 60 * 1000)),
  )
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = {}
    const normalizedTitle = title.trim()
    const normalizedDescription = description.trim()
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    const scheduledInstant = scheduleForLater
      ? zonedDateTimeToUtc(scheduledAt.split('T')[0], scheduledAt.split('T')[1], timeZone)
      : null

    if (normalizedTitle.length < 2 || normalizedTitle.length > 120) {
      nextErrors.title = 'Meeting title must be between 2 and 120 characters.'
    }
    if (normalizedDescription.length > 2000) {
      nextErrors.description = 'Description must not exceed 2000 characters.'
    }
    if (passwordProtected) {
      if (password.length < 8) nextErrors.password = 'Use at least 8 characters.'
      else if (new TextEncoder().encode(password).length > 72) {
        nextErrors.password = 'Password must not exceed 72 UTF-8 bytes.'
      }
    }
    if (scheduleForLater && !scheduledInstant) {
      nextErrors.scheduledAt = 'Choose a valid date and time in your time zone.'
    } else if (scheduledInstant && scheduledInstant.getTime() <= Date.now()) {
      nextErrors.scheduledAt = 'Choose a future date and time.'
    }

    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    const details = {
      title: normalizedTitle,
      description: normalizedDescription,
      waitingRoomEnabled,
      guestAccessEnabled,
    }
    if (passwordProtected) details.password = password
    if (scheduleForLater) {
      details.scheduledAt = scheduledInstant.toISOString()
      details.timeZone = timeZone
    }

    setSubmitting(true)
    try {
      const meeting = await meetingService.createMeeting(details)
      navigate(`/meetings/${encodeURIComponent(meeting.meetingId)}/lobby`, {
        replace: true,
        state: { notice: 'Meeting created successfully.' },
      })
    } catch (error) {
      setErrors(getValidationErrors(error))
      setFormError(getApiErrorMessage(error, 'Unable to create the meeting. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardLayout className="max-w-4xl">
      <header className="mb-7">
        <p className="text-sm font-medium text-brand-600">Meetings</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {scheduledInitially ? 'Schedule a meeting' : 'Create a new meeting'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          Set up a secure meeting space for your team.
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
            <label htmlFor="meeting-description" className="mb-1.5 block text-sm font-medium text-ink">
              Description <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea
              id="meeting-description"
              name="description"
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={errors.description ? 'true' : undefined}
              aria-describedby={errors.description ? 'meeting-description-error' : undefined}
              placeholder="Add an agenda or a few details for participants."
              className={`ui-focus w-full resize-y rounded-xl border bg-surface-card px-3.5 py-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-ink-muted ${errors.description ? 'border-danger-600 focus-visible:ring-danger-600' : 'border-line'}`}
            />
            {errors.description && (
              <p id="meeting-description-error" className="mt-1.5 text-sm text-danger-600">
                {errors.description}
              </p>
            )}
            <p className="mt-1.5 text-right text-xs text-ink-muted">{description.length}/2000</p>
          </div>

          <div className="space-y-4 rounded-xl border border-line p-4">
            <Toggle
              id="meeting-password-toggle"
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
                placeholder="At least 8 characters"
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
                    {showPassword ? (
                      <RiEyeOffLine className="size-5" aria-hidden="true" />
                    ) : (
                      <RiEyeLine className="size-5" aria-hidden="true" />
                    )}
                  </button>
                }
                required
              />
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-line p-4">
            <Toggle
              id="meeting-waiting-room-toggle"
              checked={waitingRoomEnabled}
              onChange={setWaitingRoomEnabled}
              label="Enable waiting room"
              description="Keep participants in a waiting area until the host admits them."
            />
          </div>

          <div className="space-y-4 rounded-xl border border-line p-4">
            <Toggle
              id="meeting-guest-access-toggle"
              checked={guestAccessEnabled}
              onChange={setGuestAccessEnabled}
              label="Allow guest participants"
              description="Guests without OneRoom accounts may join by name when this is enabled."
            />
          </div>

          <div className="space-y-4 rounded-xl border border-line p-4">
            <Toggle
              id="meeting-schedule-toggle"
              checked={scheduleForLater}
              onChange={setScheduleForLater}
              label="Schedule for later"
              description="Choose a future date and time instead of starting now."
            />
            {scheduleForLater && (
              <Input
                label="Scheduled date and time"
                type="datetime-local"
                name="scheduledAt"
                min={toLocalDateTime(new Date())}
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
                icon={RiCalendarScheduleLine}
                hint={`Times use ${Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'}.`}
                error={errors.scheduledAt}
                required
              />
            )}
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
            <Button type="submit" icon={RiVideoChatLine} loading={submitting}>
              Create Meeting
            </Button>
          </div>
        </form>
      </Card>
    </DashboardLayout>
  )
}
