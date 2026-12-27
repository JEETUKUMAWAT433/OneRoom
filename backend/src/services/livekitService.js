const crypto = require('crypto')
const {
  AccessToken,
  RoomServiceClient,
  TrackSource,
  TrackType,
} = require('livekit-server-sdk')
const env = require('../config/env')
const { Participant, User } = require('../models')
const ApiError = require('../utils/ApiError')
const { getMeetingForAccess } = require('./meetingService')

let roomServiceClient

function getRoomServiceClient() {
  if (!env.livekitUrl || !env.livekitApiKey || !env.livekitApiSecret) {
    throw new ApiError(503, 'LIVEKIT_NOT_CONFIGURED', 'LiveKit is not configured on this server.')
  }
  if (!roomServiceClient) {
    const endpoint = new URL(env.livekitUrl)
    endpoint.protocol = endpoint.protocol === 'wss:' ? 'https:' : 'http:'
    roomServiceClient = new RoomServiceClient(
      endpoint.origin,
      env.livekitApiKey,
      env.livekitApiSecret,
    )
  }
  return roomServiceClient
}

function roomName(meeting) {
  return `meeting-${meeting._id.toString()}`
}

function getParticipantId(info) {
  const participantId = info.attributes?.participantId
  return typeof participantId === 'string' && /^[a-f\d]{24}$/i.test(participantId)
    ? participantId
    : ''
}

async function getManagedParticipant(meeting, identity) {
  const service = getRoomServiceClient()
  const participants = await service.listParticipants(roomName(meeting))
  const target = participants.find((participant) => participant.identity === identity)
  const participantId = target && target.attributes?.role !== 'host'
    ? getParticipantId(target)
    : ''
  if (!target || !participantId) {
    throw new ApiError(404, 'PARTICIPANT_NOT_FOUND', 'The participant is not available for this action.')
  }
  const record = await Participant.findOne({
    _id: participantId,
    meetingId: meeting._id,
    admissionStatus: 'admitted',
    role: { $ne: 'host' },
  })
  if (!record) {
    throw new ApiError(404, 'PARTICIPANT_NOT_FOUND', 'The participant is not available for this action.')
  }
  return {
    service,
    participantId,
    displayName: record.displayName || target.name || 'Participant',
    sessions: participants.filter((participant) => getParticipantId(participant) === participantId),
  }
}

async function muteMeetingParticipant(meeting, identity) {
  const { service, participantId, displayName, sessions } = await getManagedParticipant(meeting, identity)
  const tracks = sessions.flatMap((participant) =>
    participant.tracks
      .filter((track) => track.type === TrackType.AUDIO && track.source === TrackSource.MICROPHONE)
      .map((track) => ({ identity: participant.identity, sid: track.sid })),
  )
  if (tracks.length === 0) {
    throw new ApiError(409, 'MICROPHONE_NOT_PUBLISHED', 'The participant has no active microphone track.')
  }
  await Promise.all(
    tracks.map(({ identity: participantIdentity, sid }) =>
      service.mutePublishedTrack(roomName(meeting), participantIdentity, sid, true),
    ),
  )
  return { participantId, displayName }
}

async function removeMeetingParticipant(meeting, identity) {
  const { service, participantId, displayName, sessions } = await getManagedParticipant(meeting, identity)
  const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000))
  await Promise.all(
    sessions.map((participant) =>
      service.removeParticipant(roomName(meeting), participant.identity, { revokeTokenTs }),
    ),
  )
  return { participantId, displayName }
}

async function createLiveKitToken(meetingId, { user, accessToken }) {
  if (!env.livekitUrl || !env.livekitApiKey || !env.livekitApiSecret) {
    throw new ApiError(
      503,
      'LIVEKIT_NOT_CONFIGURED',
      'LiveKit is not configured on this server.',
    )
  }

  const { meeting, isHost, participant } = await getMeetingForAccess(meetingId, {
    user,
    accessToken,
  })

  if (
    user &&
    !isHost &&
    !participant.userId?.equals(user._id)
  ) {
    throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
  }

  if (meeting.status !== 'active') {
    throw new ApiError(409, 'MEETING_NOT_ACTIVE', 'This meeting has not started.')
  }
  if (meeting.locked && !isHost && participant.connectionStatus !== 'connected') {
    throw new ApiError(423, 'MEETING_LOCKED', 'The host has locked this meeting to new participants.')
  }

  const identity = crypto.randomUUID()
  const role = isHost ? 'host' : participant.role
  const attributes = { role }
  if (participant) attributes.participantId = participant._id.toString()
  const profileUserId = isHost ? user?._id : participant?.userId
  if (profileUserId) {
    const profileUser = await User.findById(profileUserId)
      .select('preferences.privacy.shareProfilePicture')
    if (profileUser?.preferences.privacy.shareProfilePicture !== false) {
      attributes.profileUserId = profileUserId.toString()
    }
  }
  const livekitToken = new AccessToken(env.livekitApiKey, env.livekitApiSecret, {
    identity,
    name: isHost ? user.name : participant.displayName,
    attributes,
    ttl: '24h',
  })

  livekitToken.addGrant({
    roomJoin: true,
    room: `meeting-${meeting._id.toString()}`,
    roomAdmin: isHost,
    canPublishSources: [
      TrackSource.CAMERA,
      TrackSource.MICROPHONE,
      TrackSource.SCREEN_SHARE,
    ],
    canSubscribe: true,
    canPublishData: false,
    canUpdateOwnMetadata: false,
  })

  return {
    serverUrl: env.livekitUrl,
    token: await livekitToken.toJwt(),
  }
}

module.exports = {
  createLiveKitToken,
  muteMeetingParticipant,
  removeMeetingParticipant,
}
