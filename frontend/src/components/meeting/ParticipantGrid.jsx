import { useParticipants, useTracks } from '@livekit/components-react'
import { Track } from 'livekit-client'
import LocalParticipant from './LocalParticipant.jsx'
import RemoteParticipant from './RemoteParticipant.jsx'

export default function ParticipantGrid() {
  const participants = useParticipants()
  const cameraTracks = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: true }],
    { onlySubscribed: true },
  )
  const screenTracks = useTracks([Track.Source.ScreenShare], { onlySubscribed: true })
  const trackReferences = [...screenTracks, ...cameraTracks]

  if (participants.length === 0) {
    return (
      <div className="grid min-h-64 flex-1 place-items-center rounded-2xl bg-slate-900 px-5 text-center text-sm text-white/70">
        Waiting for participants to connect...
      </div>
    )
  }

  const singleTile = trackReferences.length === 1

  return (
    <div className="min-h-64 flex-1 overflow-y-auto">
      <div
        className={`grid content-center gap-3 ${singleTile ? 'mx-auto w-full max-w-4xl grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3'}`}
        aria-label={`${participants.length} meeting ${participants.length === 1 ? 'participant' : 'participants'}`}
      >
        {trackReferences.map((trackRef) => {
          const isLocal = trackRef.participant.isLocal
          const ParticipantTile = isLocal ? LocalParticipant : RemoteParticipant
          return (
            <ParticipantTile
              key={`${trackRef.participant.identity}-${trackRef.source}`}
              trackRef={trackRef}
            />
          )
        })}
      </div>
    </div>
  )
}
