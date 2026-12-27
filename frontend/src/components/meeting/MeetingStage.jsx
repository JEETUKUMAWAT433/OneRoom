import { useState } from 'react'
import {
  RiCameraLine,
  RiCameraOffLine,
  RiChat3Line,
  RiGroupLine,
  RiLogoutBoxRLine,
  RiMicLine,
  RiMicOffLine,
  RiPresentationLine,
  RiRefreshLine,
  RiSettings3Line,
  RiStopCircleLine,
} from '@remixicon/react'
import {
  useConnectionState,
  useLocalParticipant,
  useParticipants,
} from '@livekit/components-react'
import { ConnectionState } from 'livekit-client'
import ParticipantGrid from './ParticipantGrid.jsx'
import { getMediaError, useMeetingMedia } from './MeetingProvider.jsx'

const connectionLabels = {
  [ConnectionState.Connecting]: 'Connecting',
  [ConnectionState.Connected]: 'Connected',
  [ConnectionState.Reconnecting]: 'Reconnecting',
  [ConnectionState.Disconnected]: 'Disconnected',
}

function ToolbarButton({
  icon: Icon,
  label,
  active = false,
  danger = false,
  disabled = false,
  loading = false,
  pressed,
  iconOnly = false,
  onClick,
}) {
  const colorClass = danger
    ? 'bg-danger-600 text-white hover:bg-danger-700'
    : active
      ? 'bg-brand-600 text-white hover:bg-brand-700'
      : 'bg-slate-800 text-white hover:bg-slate-700'

  return (
    <button
      type="button"
      className={`ui-focus inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${colorClass}`}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? (
        <RiRefreshLine className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <Icon className="size-5 shrink-0" aria-hidden="true" />
      )}
      <span className={iconOnly ? 'sr-only' : 'hidden sm:inline'}>{label}</span>
    </button>
  )
}

function getScreenShareError(error) {
  if (['NotAllowedError', 'PermissionDeniedError', 'AbortError'].includes(error?.name)) {
    return 'Screen sharing was blocked or cancelled. Allow screen sharing in your browser and try again.'
  }
  if (error?.name === 'NotSupportedError') {
    return 'Screen sharing is not supported by this browser or browsing context.'
  }
  if (error?.name === 'NotFoundError') {
    return 'No screen, window, or browser tab is available to share.'
  }
  if (['NetworkError', 'ConnectionError', 'TimeoutError'].includes(error?.name)) {
    return 'The media connection was interrupted. Reconnect to the meeting before sharing your screen.'
  }
  return 'Unable to start screen sharing. Check your browser permissions and try again.'
}

export default function MeetingStage({
  activePanel,
  onPanelToggle,
  onLeave,
  onEnd,
  isHost = false,
  canEnd = false,
  leaving = false,
  ending = false,
}) {
  const connectionState = useConnectionState()
  const participants = useParticipants()
  const {
    isCameraEnabled,
    isMicrophoneEnabled,
    isScreenShareEnabled,
    localParticipant,
  } = useLocalParticipant()
  const { mediaIssue, mediaReady, onIssue, onRetry } = useMeetingMedia()
  const [pendingControl, setPendingControl] = useState('')
  const connected = connectionState === ConnectionState.Connected
  const canControlMedia = connected && mediaReady && !pendingControl

  async function toggleMicrophone() {
    setPendingControl('audio')
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)
    } catch (error) {
      onIssue(getMediaError(error, 'audio'))
    } finally {
      setPendingControl('')
    }
  }

  async function toggleCamera() {
    setPendingControl('video')
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled)
    } catch (error) {
      onIssue(getMediaError(error, 'video'))
    } finally {
      setPendingControl('')
    }
  }

  async function toggleScreenShare() {
    if (
      !isScreenShareEnabled &&
      typeof globalThis.navigator?.mediaDevices?.getDisplayMedia !== 'function'
    ) {
      onIssue('Screen sharing is not supported by this browser or browsing context.')
      return
    }

    setPendingControl('screen')
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled, { audio: false })
    } catch (error) {
      onIssue(getScreenShareError(error))
    } finally {
      setPendingControl('')
    }
  }

  const connectionColor = connected
    ? 'bg-success-600'
    : connectionState === ConnectionState.Reconnecting
      ? 'bg-warning-600'
      : 'bg-danger-600'

  return (
    <section className="flex min-h-[70vh] flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-950 p-3 text-white shadow-card sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-white">Meeting room</p>
          <p className="mt-1 text-xs text-white/60">
            {participants.length} {participants.length === 1 ? 'participant' : 'participants'}
          </p>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white/80"
        >
          <span className={`size-2 rounded-full ${connectionColor}`} aria-hidden="true" />
          {connectionLabels[connectionState] || 'Connecting'}
        </span>
      </div>

      {!connected && connectionState === ConnectionState.Disconnected && mediaIssue && (
        <button
          type="button"
          className="ui-focus inline-flex min-h-10 w-fit items-center gap-2 rounded-xl bg-slate-800 px-4 text-sm font-medium text-white transition hover:bg-slate-700"
          disabled={Boolean(pendingControl)}
          onClick={onRetry}
        >
          <RiRefreshLine className="size-4" aria-hidden="true" />
          Reconnect media
        </button>
      )}

      <ParticipantGrid />

      <div className="mt-auto flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-4">
        <ToolbarButton
          icon={isMicrophoneEnabled ? RiMicLine : RiMicOffLine}
          label={isMicrophoneEnabled ? 'Mute microphone' : 'Unmute microphone'}
          active={isMicrophoneEnabled}
          danger={!isMicrophoneEnabled}
          pressed={isMicrophoneEnabled}
          iconOnly
          loading={pendingControl === 'audio'}
          disabled={!canControlMedia}
          onClick={toggleMicrophone}
        />
        <ToolbarButton
          icon={isCameraEnabled ? RiCameraLine : RiCameraOffLine}
          label={isCameraEnabled ? 'Turn camera off' : 'Turn camera on'}
          active={isCameraEnabled}
          danger={!isCameraEnabled}
          pressed={isCameraEnabled}
          iconOnly
          loading={pendingControl === 'video'}
          disabled={!canControlMedia}
          onClick={toggleCamera}
        />
        <ToolbarButton
          icon={RiPresentationLine}
          label={isScreenShareEnabled ? 'Stop sharing' : 'Share screen'}
          active={isScreenShareEnabled}
          pressed={isScreenShareEnabled}
          loading={pendingControl === 'screen'}
          disabled={!canControlMedia}
          onClick={toggleScreenShare}
        />
        <ToolbarButton
          icon={RiChat3Line}
          label="Chat"
          active={activePanel === 'chat'}
          pressed={activePanel === 'chat'}
          onClick={() => onPanelToggle('chat')}
        />
        <ToolbarButton
          icon={RiGroupLine}
          label={`Participants (${participants.length})`}
          active={activePanel === 'participants'}
          pressed={activePanel === 'participants'}
          onClick={() => onPanelToggle('participants')}
        />
        <ToolbarButton
          icon={RiSettings3Line}
          label="More settings"
          active={activePanel === 'settings'}
          pressed={activePanel === 'settings'}
          onClick={() => onPanelToggle('settings')}
        />
        <span className="mx-1 hidden h-8 w-px bg-white/15 sm:block" aria-hidden="true" />
        <ToolbarButton
          icon={RiLogoutBoxRLine}
          label="Leave meeting"
          danger
          loading={leaving}
          onClick={onLeave}
        />
        {isHost && (
          <ToolbarButton
            icon={RiStopCircleLine}
            label="End for everyone"
            danger
            loading={ending}
            disabled={!canEnd}
            onClick={onEnd}
          />
        )}
      </div>
      {activePanel && (
        <p className="sr-only" aria-live="polite">
          {activePanel === 'chat'
            ? 'Meeting chat panel opened.'
            : activePanel === 'participants'
              ? 'Participants panel opened.'
              : 'Meeting settings panel opened.'}
        </p>
      )}
    </section>
  )
}
