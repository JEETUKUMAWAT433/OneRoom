import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useLocalParticipant,
} from '@livekit/components-react'
import { RiArrowLeftLine, RiRefreshLine, RiVideoChatLine } from '@remixicon/react'
import { ConnectionState, MediaDeviceFailure } from 'livekit-client'
import { Link } from 'react-router-dom'
import Button from '../common/Button.jsx'
import Loader from '../common/Loader.jsx'
import Toast from '../common/Toast.jsx'
import meetingService from '../../services/meetingService.js'
import getApiErrorMessage from '../../utils/getApiErrorMessage.js'

const MeetingMediaContext = createContext(null)

function getMediaError(error, kind) {
  const deviceName = kind === 'audio' ? 'microphone' : 'camera'
  const cause = error?.cause || error
  if (['NotAllowedError', 'PermissionDeniedError'].includes(cause?.name)) {
    return `Allow browser access to your ${deviceName}, then turn it on again.`
  }
  if (['NotFoundError', 'DevicesNotFoundError', 'OverconstrainedError'].includes(cause?.name)) {
    return `No available ${deviceName} matches the device selected in the lobby.`
  }
  if (['NotReadableError', 'TrackStartError', 'AbortError'].includes(cause?.name)) {
    return `The ${deviceName} could not be opened. Check that it is not in use by another app.`
  }
  return `Unable to start the ${deviceName}. Check your browser permissions and device settings.`
}

function getDeviceFailureMessage(failure, kind) {
  const deviceName = kind === 'audioinput' ? 'microphone' : 'camera'
  if (failure === MediaDeviceFailure.PermissionDenied) {
    return `Allow browser access to your ${deviceName}, then try again.`
  }
  if (failure === MediaDeviceFailure.NotFound) {
    return `No ${deviceName} is available. Connect a device or choose another one in the lobby.`
  }
  if (failure === MediaDeviceFailure.DeviceInUse) {
    return `Your ${deviceName} is in use by another app. Close that app and try again.`
  }
  return getMediaError(undefined, kind === 'audioinput' ? 'audio' : 'video')
}

function MediaPublisher({ preferences, onIssue, onReady }) {
  const { localParticipant } = useLocalParticipant()
  const connectionState = useConnectionState()
  const initialized = useRef(false)

  useEffect(() => {
    if (initialized.current || connectionState !== ConnectionState.Connected) return
    initialized.current = true
    let active = true

    const enableInitialDevice = async (kind) => {
      const isAudio = kind === 'audio'
      const deviceId = isAudio ? preferences.audioDeviceId : preferences.videoDeviceId
      const options = deviceId ? { deviceId } : undefined
      try {
        if (isAudio) await localParticipant.setMicrophoneEnabled(true, options)
        else await localParticipant.setCameraEnabled(true, options)
      } catch (error) {
        if (active) onIssue(getMediaError(error, kind))
      }
    }

    async function publishInitialMedia() {
      const tasks = []
      if (preferences.audioEnabled) tasks.push(enableInitialDevice('audio'))
      if (preferences.videoEnabled) tasks.push(enableInitialDevice('video'))
      await Promise.all(tasks)
      if (active) onReady(true)
    }

    publishInitialMedia()
    return () => {
      active = false
    }
  }, [connectionState, localParticipant, onIssue, onReady, preferences])

  return null
}

export function useMeetingMedia() {
  const context = useContext(MeetingMediaContext)
  if (!context) throw new Error('useMeetingMedia must be used inside MeetingProvider.')
  return context
}

export default function MeetingProvider({ meetingId, children }) {
  const [preferences, setPreferences] = useState(undefined)
  const [credentials, setCredentials] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mediaIssue, setMediaIssue] = useState('')
  const [mediaReady, setMediaReady] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const consumedMeetingId = useRef('')

  const retryConnection = useCallback(() => {
    setCredentials(null)
    setMediaReady(false)
    setMediaIssue('')
    setAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    if (consumedMeetingId.current === meetingId) return
    consumedMeetingId.current = meetingId
    setPreferences(meetingService.consumeJoinPreferences(meetingId))
  }, [meetingId])

  useEffect(() => {
    if (preferences === undefined) return undefined
    if (preferences === null) {
      setLoading(false)
      return undefined
    }

    const controller = new AbortController()
    setLoading(true)
    setError('')
    meetingService
      .getLiveKitToken(meetingId, controller.signal)
      .then((result) => {
        setCredentials(result)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Unable to connect to the meeting media server.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [attempt, meetingId, preferences])

  function handleLiveKitError(livekitError) {
    setMediaIssue(`LiveKit connection failed: ${livekitError.message}`)
  }

  if (preferences === undefined) {
    return (
      <div className="grid min-h-72 place-items-center">
        <Loader label="Preparing meeting media..." />
      </div>
    )
  }

  if (preferences === null) {
    return (
      <div className="grid min-h-72 place-items-center px-5 py-8 text-center">
        <div className="max-w-md">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-600/10 dark:text-brand-300">
            <RiVideoChatLine className="size-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-ink">Join from the pre-join lobby</h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            Your camera and microphone are only requested after you choose Join Now in the lobby.
          </p>
          <Link
            to={`/meetings/${encodeURIComponent(meetingId)}/lobby`}
            className="ui-focus mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
          >
            <RiArrowLeftLine className="size-4" aria-hidden="true" />
            Open pre-join lobby
          </Link>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="grid min-h-72 place-items-center">
        <Loader label="Connecting to meeting media..." />
      </div>
    )
  }

  if (error || !credentials) {
    return (
      <div className="grid min-h-72 place-items-center px-5 py-8 text-center">
        <div className="max-w-md">
          <Toast variant="error" message={error || 'LiveKit credentials were not returned.'} />
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button icon={RiRefreshLine} onClick={retryConnection}>
              Try media connection again
            </Button>
            <Link
              to={`/meetings/${encodeURIComponent(meetingId)}/lobby`}
              className="ui-focus inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-4 text-sm font-medium text-ink transition hover:bg-surface-muted"
            >
              <RiArrowLeftLine className="size-4" aria-hidden="true" />
              Return to lobby
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <LiveKitRoom
      serverUrl={credentials.serverUrl}
      token={credentials.token}
      connect
      audio={false}
      video={false}
      options={{ adaptiveStream: true, dynacast: true, disconnectOnPageLeave: true }}
      onError={handleLiveKitError}
      onMediaDeviceFailure={(failure, kind) => {
        setMediaIssue(getDeviceFailureMessage(failure, kind))
      }}
      className="space-y-4"
    >
      <MeetingMediaContext.Provider
        value={{ preferences, onIssue: setMediaIssue, mediaIssue, mediaReady, onRetry: retryConnection }}
      >
        {mediaIssue && (
          <Toast
            variant="error"
            message={mediaIssue}
            onDismiss={() => setMediaIssue('')}
            className="max-w-none"
          />
        )}
        <MediaPublisher
          preferences={preferences}
          onIssue={setMediaIssue}
          onReady={setMediaReady}
        />
        {children}
        <RoomAudioRenderer />
        <StartAudio
          label="Enable meeting audio"
          className="ui-focus rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"
        />
      </MeetingMediaContext.Provider>
    </LiveKitRoom>
  )
}

export { getMediaError }
