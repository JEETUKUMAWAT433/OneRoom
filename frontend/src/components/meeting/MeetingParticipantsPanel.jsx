import {
  RiCameraOffLine,
  RiMicOffLine,
  RiMicLine,
} from '@remixicon/react'
import { useParticipants } from '@livekit/components-react'
import { Track } from 'livekit-client'
import Avatar from '../common/Avatar.jsx'

export default function MeetingParticipantsPanel() {
  const participants = useParticipants()

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-ink">Participants</h2>
        <p className="mt-1 text-sm text-ink-muted">
          {participants.length} {participants.length === 1 ? 'person' : 'people'} in this meeting
        </p>
      </div>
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
            const microphoneEnabled = Boolean(microphone?.track && !microphone.isMuted)
            const cameraEnabled = Boolean(camera?.track && !camera.isMuted)
            const role = participant.isLocal
              ? 'You'
              : participant.attributes?.role === 'host'
                ? 'Host'
                : ''

            return (
              <li
                key={participant.identity}
                className="flex items-center gap-3 rounded-xl border border-line bg-surface-card px-3 py-2.5"
              >
                <Avatar name={name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{name}</span>
                  {role && <span className="block text-xs text-ink-muted">{role}</span>}
                </span>
                <span
                  className={`grid size-8 place-items-center rounded-lg ${microphoneEnabled ? 'text-ink-muted' : 'bg-danger-50 text-danger-600 dark:bg-danger-600/15 dark:text-red-300'}`}
                  title={microphoneEnabled ? 'Microphone on' : 'Microphone muted'}
                  aria-label={microphoneEnabled ? `${name} microphone on` : `${name} microphone muted`}
                >
                  {microphoneEnabled ? (
                    <RiMicLine className="size-4" aria-hidden="true" />
                  ) : (
                    <RiMicOffLine className="size-4" aria-hidden="true" />
                  )}
                </span>
                {!cameraEnabled && (
                  <span
                    className="grid size-8 place-items-center rounded-lg bg-surface-muted text-ink-muted"
                    title="Camera off"
                    aria-label={`${name} camera off`}
                  >
                    <RiCameraOffLine className="size-4" aria-hidden="true" />
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
