import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  RiCalendarScheduleLine,
  RiCameraLine,
  RiCameraOffLine,
  RiCheckLine,
  RiCloseLine,
  RiArrowLeftLine,
  RiFileCopyLine,
  RiLockLine,
  RiMicLine,
  RiMicOffLine,
  RiRefreshLine,
  RiUserSharedLine,
  RiVideoChatLine,
} from '@remixicon/react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import Input from '../components/common/Input.jsx'
import Loader from '../components/common/Loader.jsx'
import Toast from '../components/common/Toast.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import useMediaDevices from '../hooks/useMediaDevices.js'
import useMeetingSocket from '../hooks/useMeetingSocket.js'
import meetingService from '../services/meetingService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'
import useMeeting from '../hooks/useMeeting.js'

function formatScheduledTime(value) {
  if (!value) return 'Ready to start'
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatRequestTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

function DeviceSelector({ id, label, devices, value, onChange, disabled }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || devices.length === 0}
        className="ui-focus min-h-11 w-full rounded-xl border border-line bg-surface-card px-3.5 text-sm text-ink shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value="">Default {label.toLowerCase()}</option>
        {devices.map((device, index) => (
          <option key={device.deviceId || `${id}-${index}`} value={device.deviceId}>
            {device.label || `${label} ${index + 1}`}
          </option>
        ))}
      </select>
      {devices.length === 0 && (
        <p className="mt-1 text-xs text-ink-muted">
          No {label === 'Audio device' ? 'microphones' : 'cameras'} detected.
        </p>
      )}
    </div>
  )
}

function WaitingRoomRequests({ meetingId, socketConnected, emit, refreshSignal }) {
  const [participants, setParticipants] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    async function loadRequests() {
      try {
        const result = await meetingService.getWaitingParticipants(meetingId)
        if (active) {
          setParticipants(result)
          setError('')
        }
      } catch (loadError) {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load waiting-room requests.'))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadRequests()
    const interval = window.setInterval(loadRequests, 5000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [meetingId, refresh, refreshSignal])

  async function decide(participantId, decision) {
    setBusyId(participantId)
    setError('')
    try {
      if (socketConnected) {
        await emit(decision === 'admit' ? 'admit-participant' : 'reject-participant', {
          participantId,
        })
      } else {
        await meetingService.updateParticipantAdmission(meetingId, participantId, decision)
      }
      setParticipants((current) => current.filter((participant) => participant.id !== participantId))
    } catch (decisionError) {
      setError(getApiErrorMessage(decisionError, 'Unable to update this waiting-room request.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <Card className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-ink">Waiting-room requests</h2>
          <p className="mt-1 text-sm text-ink-muted">Review participants before admitting them.</p>
        </div>
        <p className="text-xs text-ink-muted" role="status" aria-live="polite">
          {socketConnected ? 'Live admission connected' : 'Live updates reconnecting; refresh remains available'}
        </p>
        <Button
          variant="secondary"
          size="sm"
          icon={RiRefreshLine}
          onClick={() => {
            setLoading(true)
            setRefresh((value) => value + 1)
          }}
        >
          Refresh
        </Button>
      </div>
      {error && (
        <Toast
          variant="error"
          message={error}
          onDismiss={() => setError('')}
          className="mt-4"
        />
      )}
      {loading && participants.length === 0 ? (
        <div className="grid min-h-20 place-items-center">
          <Loader label="Loading requests..." />
        </div>
      ) : participants.length === 0 ? (
        <p className="mt-5 rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-muted">
          No one is waiting to join.
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-line">
          {participants.map((participant) => (
            <li
              key={participant.id}
              className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium text-ink">{participant.displayName}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Requested {formatRequestTime(participant.requestedAt)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  icon={RiCheckLine}
                  loading={busyId === participant.id}
                  disabled={Boolean(busyId)}
                  onClick={() => decide(participant.id, 'admit')}
                >
                  Admit
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={RiCloseLine}
                  disabled={Boolean(busyId)}
                  onClick={() => decide(participant.id, 'deny')}
                >
                  Deny
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default function MeetingLobby() {
  const { meetingId } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { meeting, loading, error, reload } = useMeeting(meetingId)
  const media = useMediaDevices()
  const videoRef = useRef(null)
  const copyTimeoutRef = useRef(null)
  const [notice, setNotice] = useState('')
  const [noticeVariant, setNoticeVariant] = useState('success')
  const [copiedLabel, setCopiedLabel] = useState('')
  const [starting, setStarting] = useState(false)
  const [requestRefresh, setRequestRefresh] = useState(0)
  const handleAdmissionRequest = useCallback(() => {
    setRequestRefresh((value) => value + 1)
  }, [])
  const meetingSocket = useMeetingSocket({
    meetingId,
    mode: 'member',
    enabled: Boolean(meeting?.isHost),
    onAdmissionRequested: handleAdmissionRequest,
  })

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = media.videoStream
  }, [media.videoStream])

  useEffect(() => () => window.clearTimeout(copyTimeoutRef.current), [])

  useEffect(() => {
    if (!meeting || meeting.isHost || meeting.status !== 'scheduled') return undefined
    const interval = window.setInterval(reload, 5000)
    return () => window.clearInterval(interval)
  }, [meeting?.isHost, meeting?.status, reload])

  async function copyValue(value, label) {
    window.clearTimeout(copyTimeoutRef.current)
    setCopiedLabel('')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable.')
      await navigator.clipboard.writeText(value)
      setCopiedLabel(label)
      copyTimeoutRef.current = window.setTimeout(() => setCopiedLabel(''), 2000)
      setNoticeVariant('success')
      setNotice(`${label} copied.`)
    } catch {
      setNoticeVariant('error')
      setNotice(`Could not copy the ${label.toLowerCase()}. Please copy it manually.`)
    }
  }

  async function handleJoinNow() {
    setStarting(true)
    setNotice('')
    try {
      if (meeting.isHost && meeting.status === 'scheduled') {
        await meetingService.startMeeting(meeting.meetingId)
      }
      meetingService.saveJoinPreferences(meeting.meetingId, {
        audioEnabled: media.audioOn,
        videoEnabled: media.videoOn,
        audioDeviceId: media.audioDeviceId,
        videoDeviceId: media.videoDeviceId,
      })
      navigate(`/meetings/${encodeURIComponent(meeting.meetingId)}/room`, { replace: true })
    } catch (joinError) {
      setNoticeVariant('error')
      setNotice(getApiErrorMessage(joinError, 'Unable to join this meeting. Please try again.'))
    } finally {
      setStarting(false)
    }
  }

  function handleLeave() {
    if (meeting) meetingService.clearAccessToken(meeting.meetingId)
    navigate(isAuthenticated ? '/dashboard' : '/meetings/join', { replace: true })
  }

  const Layout = isAuthenticated ? DashboardLayout : PublicLayout

  return (
    <Layout className="max-w-5xl">
      {loading ? (
        <div className="grid min-h-72 place-items-center">
          <Loader label="Loading meeting details..." />
        </div>
      ) : error || !meeting ? (
        <Card className="max-w-2xl">
          <EmptyState
            icon={RiVideoChatLine}
            title="Unable to open this meeting"
            description={error || 'Meeting details are unavailable.'}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={reload}>Try again</Button>
                <Button onClick={() => navigate(isAuthenticated ? '/dashboard' : '/meetings/join')}>
                  {isAuthenticated ? 'Back to dashboard' : 'Join another meeting'}
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-brand-600">Pre-join lobby</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {meeting.title}
              </h1>
              <p className="mt-2 text-sm text-ink-muted">
                {meeting.isHost
                  ? 'Review the meeting details before you start.'
                  : 'You have been admitted. Review the meeting details before joining.'}
              </p>
            </div>
            <Badge variant={meeting.status === 'active' ? 'success' : 'primary'} dot>
              {meeting.status === 'active'
                ? 'Active'
                : meeting.scheduledAt
                  ? 'Scheduled'
                  : 'Ready to start'}
            </Badge>
          </div>

          {notice && (
            <Toast
              variant={noticeVariant}
              message={notice}
              onDismiss={() => setNotice('')}
              className="mb-5"
            />
          )}
          {meeting.isHost && meetingSocket.error && (
            <Toast variant="error" message={meetingSocket.error} className="mb-5" />
          )}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(19rem,0.8fr)]">
            <div className="space-y-6">
              <Card padding="none" className="overflow-hidden">
                <div className="relative aspect-video bg-slate-950">
                  {media.videoOn && media.videoStream ? (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      aria-label="Your local camera preview"
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
                      <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-white/10">
                        <RiCameraOffLine className="size-7" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-medium">{media.videoStatus === 'unavailable' ? 'Camera unavailable' : 'Camera is off'}</p>
                        <p className="mt-1 text-sm text-white/70">
                          Your preview is private and is not shared with the meeting.
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-10 text-sm text-white">
                    <span className="min-w-0 truncate font-medium">{meeting.displayName}</span>
                    <Badge variant="neutral" className="shrink-0 !bg-white/15 !text-white">
                      Preview only
                    </Badge>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 border-t border-line p-4">
                  <Button
                    variant={media.audioOn ? 'secondary' : 'danger'}
                    icon={media.audioOn ? RiMicLine : RiMicOffLine}
                    aria-pressed={media.audioOn}
                    disabled={media.busy || !media.supported}
                    onClick={media.toggleAudio}
                  >
                    {media.audioOn ? 'Mute microphone' : 'Turn on microphone'}
                  </Button>
                  <Button
                    variant={media.videoOn ? 'secondary' : 'danger'}
                    icon={media.videoOn ? RiCameraLine : RiCameraOffLine}
                    aria-pressed={media.videoOn}
                    disabled={media.busy || !media.supported}
                    onClick={media.toggleVideo}
                  >
                    {media.videoOn ? 'Turn off camera' : 'Turn on camera'}
                  </Button>
                </div>
              </Card>

              <Card>
                <h2 className="font-semibold text-ink">Meeting details</h2>
                {meeting.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-muted">
                    {meeting.description}
                  </p>
                )}
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Meeting ID</p>
                    <p className="mt-1 break-all font-mono text-sm font-semibold tracking-wide text-ink">
                      {meeting.meetingId}
                    </p>
                    <Button
                      variant={copiedLabel === 'Meeting ID' ? 'primary' : 'secondary'}
                      size="sm"
                      icon={copiedLabel === 'Meeting ID' ? RiCheckLine : RiFileCopyLine}
                      className={`mt-2 transition-all duration-200 ${copiedLabel === 'Meeting ID' ? 'motion-safe:animate-pulse' : ''}`}
                      onClick={() => copyValue(meeting.meetingId, 'Meeting ID')}
                    >
                      {copiedLabel === 'Meeting ID' ? 'Copied!' : 'Copy ID'}
                    </Button>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Invitation link</p>
                    <p className="mt-1 break-all text-sm text-ink">{meeting.invitationUrl}</p>
                    <Button
                      variant={copiedLabel === 'Invitation link' ? 'primary' : 'secondary'}
                      size="sm"
                      icon={copiedLabel === 'Invitation link' ? RiCheckLine : RiFileCopyLine}
                      className={`mt-2 transition-all duration-200 ${copiedLabel === 'Invitation link' ? 'motion-safe:animate-pulse' : ''}`}
                      onClick={() => copyValue(meeting.invitationUrl, 'Invitation link')}
                    >
                      {copiedLabel === 'Invitation link' ? 'Copied!' : 'Copy invitation'}
                    </Button>
                  </div>
                </div>
              </Card>
            </div>

            <Card className="space-y-5">
              <div>
                <h2 className="font-semibold text-ink">Ready to join?</h2>
                <p className="mt-1 text-sm leading-6 text-ink-muted">
                  Choose your devices. Your camera and microphone stay local until you join.
                </p>
              </div>
              {media.error && (
                <Toast variant="error" message={media.error} className="max-w-none" />
              )}
              {media.supported && (
                <Button
                  variant="outline"
                  icon={RiVideoChatLine}
                  loading={media.busy}
                  onClick={media.requestPermissions}
                  className="w-full"
                >
                  {media.audioOn || media.videoOn ? 'Retry device access' : 'Enable camera and microphone'}
                </Button>
              )}
              <DeviceSelector
                id="lobby-audio-device"
                label="Audio device"
                devices={media.audioDevices}
                value={media.audioDeviceId}
                onChange={media.selectAudioDevice}
                disabled={media.busy || !media.supported}
              />
              <DeviceSelector
                id="lobby-video-device"
                label="Video device"
                devices={media.videoDevices}
                value={media.videoDeviceId}
                onChange={media.selectVideoDevice}
                disabled={media.busy || !media.supported}
              />
              <Input
                label="Display name"
                name="displayName"
                value={meeting.displayName || ''}
                readOnly
                hint="Your account or guest name is shown to meeting participants."
              />
              <div className="flex items-center gap-3 rounded-xl bg-surface-muted px-3.5 py-3">
                <RiCalendarScheduleLine className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs text-ink-muted">Meeting time</p>
                  <p className="mt-0.5 text-sm font-medium text-ink">
                    {formatScheduledTime(meeting.scheduledAt)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={meeting.passwordProtected ? 'warning' : 'neutral'}>
                  <RiLockLine className="size-3.5" aria-hidden="true" />
                  {meeting.passwordProtected ? 'Password protected' : 'No password'}
                </Badge>
                <Badge variant={meeting.waitingRoomEnabled ? 'primary' : 'neutral'}>
                  <RiUserSharedLine className="size-3.5" aria-hidden="true" />
                  {meeting.waitingRoomEnabled ? 'Waiting room' : 'No waiting room'}
                </Badge>
                {meeting.guestAccessEnabled && <Badge variant="success">Guests allowed</Badge>}
              </div>
              <div className="grid gap-3 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <Button
                  size="lg"
                  icon={RiVideoChatLine}
                  loading={starting}
                  disabled={
                    (meeting.isHost && meeting.status !== 'scheduled' && meeting.status !== 'active') ||
                    (!meeting.isHost && meeting.status !== 'active')
                  }
                  onClick={handleJoinNow}
                >
                  Join Now
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  icon={RiArrowLeftLine}
                  onClick={handleLeave}
                  disabled={starting}
                >
                  Leave
                </Button>
              </div>
              {!meeting.isHost && meeting.status !== 'active' && (
                <p role="status" className="text-sm text-ink-muted">
                  The host has not started this meeting yet. This lobby will check for updates.
                </p>
              )}
              {meeting.isHost && meeting.status === 'scheduled' && (
                <p className="text-sm text-ink-muted">
                  Joining now will start this meeting. Your preview is not published.
                </p>
              )}
              <div className="sr-only" role="status" aria-live="polite">
                <span>{media.audioStatus}</span>
                <span>{media.videoStatus}</span>
              </div>
            </Card>
          </div>
          {meeting.isHost && meeting.waitingRoomEnabled && meeting.status !== 'ended' && (
            <WaitingRoomRequests
              meetingId={meeting.meetingId}
              socketConnected={meetingSocket.connected}
              emit={meetingSocket.emit}
              refreshSignal={requestRefresh}
            />
          )}
        </>
      )}
    </Layout>
  )
}
