const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const path = require('node:path')
const { after, before, test } = require('node:test')
const dotenv = require('dotenv')
const {
  RoomServiceClient,
  TokenVerifier,
  TrackSource,
  TrackType,
} = require('livekit-server-sdk')

dotenv.config({ path: path.resolve(__dirname, '../.env') })

const testDatabaseName = `ms_lk_${process.pid}_${Date.now()}`
const databaseUrl = new URL(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')
databaseUrl.pathname = `/${testDatabaseName}`
process.env.MONGODB_URI = databaseUrl.toString()
process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.COOKIE_SECRET = randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.LIVEKIT_URL = 'ws://127.0.0.1:7880'
process.env.LIVEKIT_API_KEY = `LK${randomBytes(8).toString('hex')}`
process.env.LIVEKIT_API_SECRET = randomBytes(32).toString('base64url')
process.env.NODE_ENV = 'test'

const mongoose = require('mongoose')
const { Meeting, Participant, User } = require('../src/models')
const app = require('../src/app')
const { muteMeetingParticipant, removeMeetingParticipant } = require('../src/services/livekitService')

let server
let apiUrl
let tokenVerifier

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all([Meeting.init(), Participant.init(), User.init()])
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  apiUrl = `http://127.0.0.1:${server.address().port}/api`
  tokenVerifier = new TokenVerifier(
    process.env.LIVEKIT_API_KEY,
    process.env.LIVEKIT_API_SECRET,
  )
})

after(async () => {
  if (server?.listening) {
    await new Promise((resolve) => server.close(resolve))
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }
})

async function request(pathname, { method = 'GET', body, cookie, headers = {} } = {}) {
  return fetch(`${apiUrl}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

async function registerUser(name, email) {
  const response = await request('/auth/register', {
    method: 'POST',
    body: {
      name,
      email,
      password: 'account-password-42',
      confirmPassword: 'account-password-42',
    },
  })
  assert.equal(response.status, 201)
  return {
    cookie: response.headers.get('set-cookie').split(';', 1)[0],
    user: (await response.json()).data.user,
  }
}

async function createActiveMeeting(host, title, waitingRoomEnabled, guestAccessEnabled = false) {
  const created = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: { title, waitingRoomEnabled, guestAccessEnabled },
  })
  assert.equal(created.status, 201)
  const meeting = (await created.json()).data.meeting
  const started = await request(`/meetings/${meeting.meetingId}/start`, {
    method: 'POST',
    cookie: host.cookie,
  })
  assert.equal(started.status, 200)
  return meeting
}

async function readToken(response) {
  const payload = await response.json()
  assert.equal(response.status, 200, JSON.stringify(payload))
  assert.deepEqual(Object.keys(payload.data).sort(), ['serverUrl', 'token'])
  return payload.data
}

test('LiveKit tokens require active meeting access and grant only room-scoped camera, microphone, and screen share media', async () => {
  const host = await registerUser('LiveKit Host', `livekit-host-${Date.now()}@example.test`)
  const attendee = await registerUser('LiveKit Attendee', `livekit-attendee-${Date.now()}@example.test`)
  const outsider = await registerUser('LiveKit Outsider', `livekit-outsider-${Date.now()}@example.test`)

  const created = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: { title: 'Scheduled media room', waitingRoomEnabled: false },
  })
  assert.equal(created.status, 201)
  const scheduledMeeting = (await created.json()).data.meeting
  const beforeStart = await request(`/meetings/${scheduledMeeting.meetingId}/livekit-token`, {
    method: 'POST',
    cookie: host.cookie,
    body: {},
  })
  assert.equal(beforeStart.status, 409)
  assert.equal((await beforeStart.json()).error.code, 'MEETING_NOT_ACTIVE')

  const meeting = await request(`/meetings/${scheduledMeeting.meetingId}/start`, {
    method: 'POST',
    cookie: host.cookie,
  })
  assert.equal(meeting.status, 200)

  const unauthenticated = await request(`/meetings/${scheduledMeeting.meetingId}/livekit-token`, {
    method: 'POST',
    body: {},
  })
  assert.equal(unauthenticated.status, 401)

  const hostToken = await readToken(
    await request(`/meetings/${scheduledMeeting.meetingId}/livekit-token`, {
      method: 'POST',
      cookie: host.cookie,
      body: {},
    }),
  )
  assert.equal(hostToken.serverUrl, process.env.LIVEKIT_URL)
  assert.equal(JSON.stringify(hostToken).includes(process.env.LIVEKIT_API_SECRET), false)
  const hostClaims = await tokenVerifier.verify(hostToken.token)
  assert.equal(hostClaims.video.room, `meeting-${scheduledMeeting.id}`)
  assert.equal(hostClaims.video.roomJoin, true)
  assert.equal(hostClaims.video.roomAdmin, true)
  assert.deepEqual(hostClaims.video.canPublishSources, ['camera', 'microphone', 'screen_share'])
  assert.equal(hostClaims.video.canSubscribe, true)
  assert.equal(hostClaims.video.canPublishData, false)
  assert.equal(hostClaims.video.canUpdateOwnMetadata, false)
  assert.equal(hostClaims.attributes.role, 'host')
  assert.notEqual(hostClaims.sub, host.user.id)

  const joinedResponse = await request(`/meetings/${scheduledMeeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: {},
  })
  assert.equal(joinedResponse.status, 200)
  const joined = (await joinedResponse.json()).data
  const attendeeToken = await readToken(
    await request(`/meetings/${scheduledMeeting.meetingId}/livekit-token`, {
      method: 'POST',
      cookie: attendee.cookie,
      body: {},
      headers: { 'X-Meeting-Access-Token': joined.accessToken },
    }),
  )
  const attendeeClaims = await tokenVerifier.verify(attendeeToken.token)
  const attendeeRecord = await Participant.findOne({
    meetingId: scheduledMeeting.id,
    userId: attendee.user.id,
  })
  const meetingRecord = await Meeting.findById(scheduledMeeting.id)
  assert.equal(attendeeClaims.video.room, hostClaims.video.room)
  assert.equal(attendeeClaims.video.roomAdmin, false)
  assert.deepEqual(attendeeClaims.video.canPublishSources, ['camera', 'microphone', 'screen_share'])
  assert.equal(attendeeClaims.attributes.role, 'participant')
  assert.equal(attendeeClaims.attributes.participantId, attendeeRecord._id.toString())
  assert.notEqual(attendeeClaims.sub, hostClaims.sub)

  const originalListParticipants = RoomServiceClient.prototype.listParticipants
  const originalMutePublishedTrack = RoomServiceClient.prototype.mutePublishedTrack
  const originalRemoveParticipant = RoomServiceClient.prototype.removeParticipant
  const mutedTracks = []
  const removedParticipants = []
  RoomServiceClient.prototype.listParticipants = async (room) => {
    assert.equal(room, `meeting-${scheduledMeeting.id}`)
    return [{
      identity: attendeeClaims.sub,
      name: attendeeRecord.displayName,
      attributes: attendeeClaims.attributes,
      tracks: [{ sid: 'TR_audio', type: TrackType.AUDIO, source: TrackSource.MICROPHONE }],
    }]
  }
  RoomServiceClient.prototype.mutePublishedTrack = async (...args) => mutedTracks.push(args)
  RoomServiceClient.prototype.removeParticipant = async (...args) => removedParticipants.push(args)
  try {
    const mutedParticipant = await muteMeetingParticipant(meetingRecord, attendeeClaims.sub)
    assert.equal(mutedParticipant.participantId, attendeeRecord._id.toString())
    assert.deepEqual(mutedTracks[0].slice(0, 4), [
      `meeting-${scheduledMeeting.id}`,
      attendeeClaims.sub,
      'TR_audio',
      true,
    ])

    const removedParticipant = await removeMeetingParticipant(meetingRecord, attendeeClaims.sub)
    assert.equal(removedParticipant.participantId, attendeeRecord._id.toString())
    assert.equal(removedParticipants[0][0], `meeting-${scheduledMeeting.id}`)
    assert.equal(removedParticipants[0][1], attendeeClaims.sub)
    assert.equal(typeof removedParticipants[0][2].revokeTokenTs, 'bigint')
  } finally {
    RoomServiceClient.prototype.listParticipants = originalListParticipants
    RoomServiceClient.prototype.mutePublishedTrack = originalMutePublishedTrack
    RoomServiceClient.prototype.removeParticipant = originalRemoveParticipant
  }

  const outsiderToken = await request(`/meetings/${scheduledMeeting.meetingId}/livekit-token`, {
    method: 'POST',
    cookie: outsider.cookie,
    body: {},
  })
  assert.equal(outsiderToken.status, 404)

  const mismatchedMemberToken = await request(
    `/meetings/${scheduledMeeting.meetingId}/livekit-token`,
    {
      method: 'POST',
      cookie: outsider.cookie,
      body: {},
      headers: { 'X-Meeting-Access-Token': joined.accessToken },
    },
  )
  assert.equal(mismatchedMemberToken.status, 404)

  const waitingMeeting = await createActiveMeeting(host, 'Waiting media room', true)
  const waitingJoin = await request(`/meetings/${waitingMeeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: {},
  })
  assert.equal(waitingJoin.status, 202)
  const waiting = (await waitingJoin.json()).data
  const pendingToken = await request(`/meetings/${waitingMeeting.meetingId}/livekit-token`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: {},
    headers: { 'X-Meeting-Access-Token': waiting.accessToken },
  })
  assert.equal(pendingToken.status, 403)
  assert.equal((await pendingToken.json()).error.code, 'WAITING_ROOM_PENDING')

  const guestMeeting = await createActiveMeeting(host, 'Guest media room', false, true)
  const guestJoin = await request(`/meetings/${guestMeeting.meetingId}/join`, {
    method: 'POST',
    body: { displayName: 'Guest Participant' },
  })
  assert.equal(guestJoin.status, 200)
  const guestAccess = (await guestJoin.json()).data
  const guestToken = await readToken(
    await request(`/meetings/${guestMeeting.meetingId}/livekit-token`, {
      method: 'POST',
      body: {},
      headers: { 'X-Meeting-Access-Token': guestAccess.accessToken },
    }),
  )
  const guestClaims = await tokenVerifier.verify(guestToken.token)
  assert.equal(guestClaims.name, 'Guest Participant')
  assert.equal(guestClaims.attributes.role, 'participant')
})
