import { useEffect, useState } from 'react'
import {
  RiCameraLine,
  RiCameraOffLine,
  RiCheckLine,
  RiCloseLine,
  RiLockLine,
  RiMicLine,
  RiMicOffLine,
  RiLockUnlockLine,
  RiUserUnfollowLine,
} from '@remixicon/react'
import { useParticipants } from '@livekit/components-react'
import { ConnectionQuality, Track } from 'livekit-client'
import Avatar from '../common/Avatar.jsx'
import Badge from '../common/Badge.jsx'
import Button from '../common/Button.jsx'
import ConfirmDialog from '../common/ConfirmDialog.jsx'
import Loader from '../common/Loader.jsx'
import Toast from '../common/Toast.jsx'
import meetingService from '../../services/meetingService.js'
import getApiErrorMessage from '../../utils/getApiErrorMessage.js'

const qualityLabels = {
  [ConnectionQuality.Excellent]: 'Excellent',
  [ConnectionQuality.Good]: 'Good',
  [ConnectionQuality.Poor]: 'Poor',
  [ConnectionQuality.Lost]: 'Reconnecting',
  [ConnectionQuality.Unknown]: 'Connected',
}

export default function ParticipantsPanel({
  meetingId,
  isHost,
  connected,
  locked,
  emit,
  onLockChange,
  refreshSignal,
}) {
  const participants = useParticipants()
  const [waitingParticipants, setWaitingParticipants] = useState([])
  const [waitingLoading, setWaitingLoading] = useState(isHost)
  const [waitingBusyId, setWaitingBusyId] = useState('')
  const [busyAction, setBusyAction] = useState('')
  const [actionError, setActionError] = useState('')
  const [pendingRemoval, setPendingRemoval] = useState(null)

  useEffect(() => {
    if (!isHost) return undefined
    let active = true

    async function loadWaitingParticipants() {
      try {
        const result = await meetingService.getWaitingParticipants(meetingId)
        if (active) setWaitingParticipants(result)
      } catch (error) {
        if (active) {
          setActionError(getApiErrorMessage(error, 'Unable to load waiting-room requests.'))
        }
      } finally {
        if (active) setWaitingLoading(false)
      }
    }

    loadWaitingParticipants()
    const interval = window.setInterval(loadWaitingParticipants, 5000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [isHost, meetingId, refreshSignal])

  async function decideAdmission(participantId, decision) {
    setWaitingBusyId(participantId)
    setActionError('')
    try {
      if (connected) {
        await emit(decision === 'admit' ? 'admit-participant' : 'reject-participant', {
          participantId,
        })
      } else {
        await meetingService.updateParticipantAdmission(meetingId, participantId, decision)
      }
      setWaitingParticipants((current) =>
        current.filter((participant) => participant.id !== participantId),
      )
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Unable to update this admission request.'))
    } finally {
      setWaitingBusyId('')
    }
  }

  async function setMeetingLock(nextLocked) {
    setBusyAction('lock')
    setActionError('')
    try {
      const result = await emit('set-meeting-lock', { locked: nextLocked })
      onLockChange(result.locked)
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Unable to update the meeting lock.'))
    } finally {
      setBusyAction('')
    }
  }

  async function moderateParticipant(participant, action) {
    const actionKey = `${action}:${participant.identity}`
    setBusyAction(actionKey)
    setActionError('')
    try {
      await emit(`${action}-participant`, { participantIdentity: participant.identity })
      if (action === 'remove') setPendingRemoval(null)
    } catch (error) {
      setActionError(getApiErrorMessage(error, `Unable to ${action} this participant.`))
    } finally {
      setBusyAction('')
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Participants</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {participants.length} {participants.length === 1 ? 'person' : 'people'} in this meeting
          </p>
        </div>
        {isHost && (
          <Button
            size="sm"
            variant={locked ? 'primary' : 'secondary'}
            icon={locked ? RiLockUnlockLine : RiLockLine}
            disabled={!connected || Boolean(busyAction)}
            loading={busyAction === 'lock'}
            onClick={() => setMeetingLock(!locked)}
          >
            {locked ? 'Unlock meeting' : 'Lock meeting'}
          </Button>
        )}
      </div>

      {actionError && (
        <Toast
          variant="error"
          message={actionError}
          onDismiss={() => setActionError('')}
          className="mb-3 max-w-none"
        />
      )}

      {participants.length === 0 ? (
        <p className="rounded-xl bg-surface-muted px-4 py-6 text-center text-sm text-ink-muted">
          No participants are connected.
        </p>
      ) : (
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto" aria-label="Meeting participants">
          {participants.map((participant) => {
            const name = participant.name || participant.identity || 'Participant'
            const microphone = participant.getTrackPublication(Track.Source.Microphone)
            const camera = participant.getTrackPublication(Track.Source.Camera)
            const microphoneEnabled = Boolean(microphone && !microphone.isMuted)
            const cameraEnabled = Boolean(camera && !camera.isMuted)
            const participantIsHost = participant.attributes?.role === 'host'
            const role = participantIsHost ? 'Host' : participant.isLocal ? 'You' : 'Participant'
            const quality = qualityLabels[participant.connectionQuality] || 'Connected'
            const participantAction = participant.isLocal || participantIsHost
              ? ''
              : participant.attributes?.participantId
            const muteKey = `mute:${participant.identity}`
            const removeKey = `remove:${participant.identity}`

            return (
              <li
                key={participant.identity}
                className="rounded-xl border border-line bg-surface-card px-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar
                    name={name}
                    src={participant.attributes?.profileUserId
                      ? `${import.meta.env.VITE_API_URL || 'https://oneroom-3.onrender.com/api'}/auth/meetings/${encodeURIComponent(meetingId)}/participants/${encodeURIComponent(participant.attributes.profileUserId)}/avatar`
                      : undefined}
                    size="sm"
                    status={quality === 'Reconnecting' ? 'away' : 'online'}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-medium text-ink">{name}</span>
                      {participantIsHost && <Badge variant="primary">Host</Badge>}
                    </span>
                    {!participantIsHost && (
                      <span className="block text-xs text-ink-muted">{role}</span>
                    )}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <Badge variant={microphoneEnabled ? 'success' : 'neutral'}>
                    {microphoneEnabled ? (
                      <RiMicLine className="size-3.5" aria-hidden="true" />
                    ) : (
                      <RiMicOffLine className="size-3.5" aria-hidden="true" />
                    )}
                    {microphoneEnabled ? 'Mic on' : 'Mic off'}
                  </Badge>
                  <Badge variant={cameraEnabled ? 'success' : 'neutral'}>
                    {cameraEnabled ? (
                      <RiCameraLine className="size-3.5" aria-hidden="true" />
                    ) : (
                      <RiCameraOffLine className="size-3.5" aria-hidden="true" />
                    )}
                    {cameraEnabled ? 'Camera on' : 'Camera off'}
                  </Badge>
                  <Badge variant={quality === 'Reconnecting' ? 'warning' : 'neutral'} dot>
                    {quality}
                  </Badge>
                </div>
                {isHost && participantAction && (
                  <div className="mt-3 flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={RiMicOffLine}
                      disabled={!connected || !microphoneEnabled || Boolean(busyAction)}
                      loading={busyAction === muteKey}
                      onClick={() => moderateParticipant(participant, 'mute')}
                    >
                      Mute
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      icon={RiUserUnfollowLine}
                      disabled={!connected || Boolean(busyAction)}
                      loading={busyAction === removeKey}
                      onClick={() => setPendingRemoval(participant)}
                    >
                      Remove
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {isHost && (
        <section className="mt-5 border-t border-line pt-4" aria-labelledby="waiting-room-title">
          <h3 id="waiting-room-title" className="text-sm font-semibold text-ink">
            Waiting room
            <span className="ml-2 text-xs font-normal text-ink-muted">
              {waitingParticipants.length} waiting
            </span>
          </h3>
          {waitingLoading && waitingParticipants.length === 0 ? (
            <div className="grid min-h-20 place-items-center">
              <Loader label="Loading waiting-room requests..." />
            </div>
          ) : waitingParticipants.length === 0 ? (
            <p className="mt-3 rounded-xl bg-surface-muted px-3 py-4 text-center text-sm text-ink-muted">
              No one is waiting to join.
            </p>
          ) : (
            <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto" aria-label="Waiting-room requests">
              {waitingParticipants.map((participant) => (
                <li
                  key={participant.id}
                  className="flex items-center gap-2 rounded-xl border border-line bg-surface-card p-2.5"
                >
                  <Avatar name={participant.displayName} size="sm" status="away" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {participant.displayName}
                    </span>
                    <span className="block text-xs text-ink-muted">Waiting to join</span>
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    icon={RiCheckLine}
                    disabled={Boolean(waitingBusyId)}
                    loading={waitingBusyId === participant.id}
                    onClick={() => decideAdmission(participant.id, 'admit')}
                  >
                    Admit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={RiCloseLine}
                    aria-label={`Reject ${participant.displayName}`}
                    disabled={Boolean(waitingBusyId)}
                    onClick={() => decideAdmission(participant.id, 'reject')}
                  >
                    Reject
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(pendingRemoval)}
        onClose={() => setPendingRemoval(null)}
        onConfirm={() => moderateParticipant(pendingRemoval, 'remove')}
        title="Remove this participant?"
        description={pendingRemoval?.name || pendingRemoval?.identity}
        message="They will be disconnected and denied access to rejoin this meeting."
        confirmLabel="Remove participant"
        loading={busyAction.startsWith('remove:')}
      />
    </div>
  )
}
