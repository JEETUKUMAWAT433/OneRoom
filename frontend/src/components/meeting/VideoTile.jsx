import {
  RiCameraOffLine,
  RiMicOffLine,
  RiPresentationLine,
  RiUserLine,
} from '@remixicon/react'
import { useIsSpeaking, VideoTrack } from '@livekit/components-react'
import { Track } from 'livekit-client'

function getInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export default function VideoTile({ trackRef, isLocal = false }) {
  const participant = trackRef?.participant
  const name = participant?.name || (isLocal ? 'You' : 'Participant')
  const publication = trackRef?.publication
  const isScreenShare = trackRef?.source === Track.Source.ScreenShare
  const videoEnabled = Boolean(publication?.track && !publication.isMuted)
  const microphone = participant?.getTrackPublication(Track.Source.Microphone)
  const microphoneMuted = !microphone?.track || microphone.isMuted
  const isSpeaking = useIsSpeaking(participant)

  return (
    <article
      className={`relative aspect-video min-h-40 overflow-hidden rounded-2xl border bg-slate-950 text-white shadow-sm transition ${isSpeaking ? 'border-emerald-400 ring-2 ring-emerald-400/80' : 'border-white/10'}`}
      aria-label={`${name}${isLocal ? ', you' : ''}${isScreenShare ? ', shared screen' : ''}`}
    >
      {videoEnabled ? (
        <VideoTrack
          trackRef={trackRef}
          className={`size-full ${isScreenShare ? 'bg-black object-contain' : 'object-cover'}`}
          aria-label={`${name} ${isScreenShare ? 'shared screen' : 'camera'}`}
        />
      ) : isScreenShare ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900 text-white/70">
          <RiPresentationLine className="size-8" aria-hidden="true" />
          <span className="text-sm">Screen share unavailable</span>
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-800 to-slate-950">
          <span className="grid size-16 place-items-center rounded-full bg-indigo-500/25 text-xl font-semibold text-indigo-100">
            {name === 'Participant' ? (
              <RiUserLine className="size-7" aria-hidden="true" />
            ) : (
              getInitials(name)
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm text-white/70">
            <RiCameraOffLine className="size-4" aria-hidden="true" />
            Camera off
          </span>
        </div>
      )}
      {isScreenShare && (
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-black/65 px-2.5 py-1.5 text-xs font-medium text-white">
          <RiPresentationLine className="size-4" aria-hidden="true" />
          {name} is sharing
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/75 to-transparent px-3 pb-3 pt-8">
        <span className="truncate text-sm font-medium">
          {name}{isLocal ? ' (You)' : ''}{isScreenShare ? ' · Shared screen' : ''}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {isSpeaking && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2 py-1 text-xs font-medium text-emerald-100">
              <span
                className="size-1.5 animate-pulse rounded-full bg-emerald-300"
                aria-hidden="true"
              />
              Speaking
            </span>
          )}
          {microphoneMuted && (
            <span
              className="grid size-8 place-items-center rounded-full bg-black/60 text-red-200"
              title="Microphone muted"
              aria-label={`${name} microphone muted`}
            >
              <RiMicOffLine className="size-4" aria-hidden="true" />
            </span>
          )}
        </span>
      </div>
    </article>
  )
}
