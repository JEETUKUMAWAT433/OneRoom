const crypto = require('crypto')
const { AccessToken, TrackSource } = require('livekit-server-sdk')
const env = require('../config/env')
const ApiError = require('../utils/ApiError')
const { getMeetingForAccess } = require('./meetingService')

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

  const identity = crypto.randomUUID()
  const role = isHost ? 'host' : participant.role
  const livekitToken = new AccessToken(env.livekitApiKey, env.livekitApiSecret, {
    identity,
    name: isHost ? user.name : participant.displayName,
    attributes: { role },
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

module.exports = { createLiveKitToken }
