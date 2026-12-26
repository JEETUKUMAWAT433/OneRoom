import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { RiEyeLine, RiEyeOffLine, RiLoginBoxLine } from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import Input from '../components/common/Input.jsx'
import Toast from '../components/common/Toast.jsx'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import meetingService from '../services/meetingService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

function extractMeetingId(value) {
  const input = value.trim()
  if (!input) return null

  if (/^(https?:\/\/|\/)/i.test(input)) {
    try {
      const url = new URL(input, window.location.origin)
      const path = url.pathname.replace(/\/+$/, '')
      if (!path.endsWith('/meetings/join')) return null
      return url.searchParams.get('meetingId')
    } catch {
      return null
    }
  }

  return input
}

function getErrorCode(error) {
  return error.response?.data?.error?.code
}

export default function JoinMeeting() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, loading: authLoading } = useAuth()
  const [meetingInput, setMeetingInput] = useState(
    () => new URLSearchParams(location.search).get('meetingId') || '',
  )
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [passwordRequired, setPasswordRequired] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [meetingInputError, setMeetingInputError] = useState('')

  useEffect(() => {
    const meetingId = new URLSearchParams(location.search).get('meetingId')
    if (meetingId) {
      setMeetingInput(meetingId)
      setPassword('')
      setPasswordRequired(false)
    }
  }, [location.search])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMeetingInputError('')

    const meetingId = extractMeetingId(meetingInput)
    if (!meetingId || !/^[A-Za-z0-9_-]{16,64}$/.test(meetingId)) {
      setMeetingInputError('Enter a valid meeting ID or paste a OneRoom invitation link.')
      return
    }

    if (!isAuthenticated && displayName.trim().length > 80) {
      setError('Your name must be 80 characters or fewer.')
      return
    }
    if (!isAuthenticated && !displayName.trim()) {
      setError('Enter your name to join as a guest.')
      return
    }

    const details = {}
    if (!isAuthenticated && displayName.trim()) details.displayName = displayName.trim()
    if (password) details.password = password

    setSubmitting(true)
    try {
      const result = await meetingService.joinMeeting(meetingId, details)
      const encodedMeetingId = encodeURIComponent(meetingId)
      navigate(
        result.admissionStatus === 'pending'
          ? `/meetings/${encodedMeetingId}/waiting-room`
          : `/meetings/${encodedMeetingId}/lobby`,
        { replace: true },
      )
    } catch (joinError) {
      if (getErrorCode(joinError) === 'MEETING_PASSWORD_REQUIRED') {
        setPasswordRequired(true)
      }
      setError(getApiErrorMessage(joinError, 'Unable to join this meeting. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PublicLayout className="grid place-items-center">
      <Card className="w-full max-w-lg">
        <div className="mb-6">
          <span className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
            <RiLoginBoxLine className="size-6" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-brand-600">OneRoom meeting</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Join a meeting</h1>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            Enter a meeting ID or paste the invitation link you received.
          </p>
        </div>

        <Toast
          open={Boolean(error)}
          variant="error"
          message={error}
          onDismiss={() => setError('')}
          className="mb-5"
        />

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Input
            label="Meeting ID or invitation link"
            name="meeting"
            autoComplete="url"
            placeholder="Meeting ID or https://…/meetings/join?meetingId=…"
            value={meetingInput}
            onChange={(event) => {
              setMeetingInput(event.target.value)
              setMeetingInputError('')
              setPassword('')
              setPasswordRequired(false)
            }}
            error={meetingInputError}
            required
          />

          {!isAuthenticated && (
            <Input
              label="Your name"
              name="displayName"
              autoComplete="name"
              placeholder="Name shown to other participants"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={80}
              hint="Guest access is available only when the host enables it."
              required
            />
          )}

          {passwordRequired && (
            <Input
              label="Meeting password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter the meeting password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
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

          <Button
            type="submit"
            icon={RiLoginBoxLine}
            loading={submitting}
            disabled={authLoading}
            className="w-full"
          >
            Join Meeting
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-muted">
          {isAuthenticated ? (
            <Link to="/dashboard" className="font-medium text-brand-600 hover:text-brand-700">
              Back to dashboard
            </Link>
          ) : (
            <>
              Have an account?{' '}
              <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">
                Sign in
              </Link>
            </>
          )}
        </p>
        {authLoading && <p className="sr-only" role="status">Checking your account session…</p>}
      </Card>
    </PublicLayout>
  )
}
