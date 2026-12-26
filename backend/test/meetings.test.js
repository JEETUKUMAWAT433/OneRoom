const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const path = require('node:path')
const { after, before, test } = require('node:test')
const dotenv = require('dotenv')

dotenv.config({ path: path.resolve(__dirname, '../.env') })

const testDatabaseName = `meetsphere_meeting_test_${process.pid}_${Date.now()}`
const databaseUrl = new URL(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')
databaseUrl.pathname = `/${testDatabaseName}`
process.env.MONGODB_URI = databaseUrl.toString()
process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.COOKIE_SECRET = randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const mongoose = require('mongoose')
const { Meeting, Participant, User } = require('../src/models')
const { createMeeting } = require('../src/services/meetingService')
const { comparePassword } = require('../src/services/passwordService')
const app = require('../src/app')

let server
let apiUrl

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all([Meeting.init(), Participant.init(), User.init()])
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  apiUrl = `http://127.0.0.1:${server.address().port}/api`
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

test('meeting joining enforces access policy, password, waiting-room admission, and guest settings', async () => {
  const host = await registerUser('Join Host', 'join-host@example.test')
  const attendee = await registerUser('Authenticated Attendee', 'join-attendee@example.test')
  const secondAttendee = await registerUser('Second Attendee', 'join-second@example.test')

  const creation = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: {
      title: 'Private planning',
      password: 'meeting-password-42',
      waitingRoomEnabled: true,
      guestAccessEnabled: false,
    },
  })
  assert.equal(creation.status, 201)
  const meeting = (await creation.json()).data.meeting
  assert.equal(meeting.guestAccessEnabled, false)

  const invalidId = await request('/meetings/does-not-exist-123456/join', {
    method: 'POST',
    body: {},
  })
  assert.equal(invalidId.status, 404)
  assert.equal((await invalidId.json()).error.code, 'MEETING_NOT_FOUND')

  const guestDisabled = await request(`/meetings/${meeting.meetingId}/join`, {
    method: 'POST',
    body: { displayName: 'Anonymous guest' },
  })
  assert.equal(guestDisabled.status, 403)
  assert.equal((await guestDisabled.json()).error.code, 'GUEST_ACCESS_DISABLED')

  const passwordRequired = await request(`/meetings/${meeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: {},
  })
  assert.equal(passwordRequired.status, 428)
  assert.equal((await passwordRequired.json()).error.code, 'MEETING_PASSWORD_REQUIRED')

  const incorrectPassword = await request(`/meetings/${meeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: { password: 'incorrect-password' },
  })
  assert.equal(incorrectPassword.status, 401)
  assert.equal((await incorrectPassword.json()).error.code, 'INVALID_MEETING_PASSWORD')

  const spoofedRole = await request(`/meetings/${meeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: { password: 'meeting-password-42', role: 'host' },
  })
  assert.equal(spoofedRole.status, 400)

  const firstJoin = await request(`/meetings/${meeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: {
      password: 'meeting-password-42',
      displayName: 'Spoofed display name',
    },
  })
  assert.equal(firstJoin.status, 202)
  const firstJoinResult = (await firstJoin.json()).data
  assert.equal(firstJoinResult.admissionStatus, 'pending')
  assert.equal(firstJoinResult.meeting.isHost, false)
  assert.equal(firstJoinResult.meeting.displayName, attendee.user.name)
  assert.ok(firstJoinResult.accessToken)

  const participant = await Participant.findOne({
    meetingId: meeting.id,
    userId: attendee.user.id,
  }).select('+accessTokenHash +accessTokenExpiresAt')
  assert.ok(participant)
  assert.equal(participant.displayName, attendee.user.name)
  assert.equal(participant.role, 'participant')
  assert.equal(participant.admissionStatus, 'pending')
  assert.equal(participant.connectionStatus, 'waiting')
  assert.notEqual(participant.accessTokenHash, firstJoinResult.accessToken)

  const pendingLobby = await request(`/meetings/${meeting.meetingId}`, {
    headers: { 'X-Meeting-Access-Token': firstJoinResult.accessToken },
  })
  assert.equal(pendingLobby.status, 403)
  assert.equal((await pendingLobby.json()).error.code, 'WAITING_ROOM_PENDING')
  const pendingStatus = await request(`/meetings/${meeting.meetingId}/join-status`, {
    headers: { 'X-Meeting-Access-Token': firstJoinResult.accessToken },
  })
  assert.equal((await pendingStatus.json()).data.admissionStatus, 'pending')

  const secondJoin = await request(`/meetings/${meeting.meetingId}/join`, {
    method: 'POST',
    cookie: secondAttendee.cookie,
    body: { password: 'meeting-password-42' },
  })
  assert.equal(secondJoin.status, 202)
  const secondJoinResult = (await secondJoin.json()).data
  const secondParticipant = await Participant.findOne({
    meetingId: meeting.id,
    userId: secondAttendee.user.id,
  })

  const waitingRequests = await request(`/meetings/${meeting.meetingId}/waiting-participants`, {
    cookie: host.cookie,
  })
  assert.equal(waitingRequests.status, 200)
  assert.equal((await waitingRequests.json()).data.participants.length, 2)

  const unauthorizedRequests = await request(`/meetings/${meeting.meetingId}/waiting-participants`, {
    cookie: attendee.cookie,
  })
  assert.equal(unauthorizedRequests.status, 404)
  const unauthorizedAdmission = await request(
    `/meetings/${meeting.meetingId}/participants/${participant.id}/admit`,
    { method: 'POST', cookie: attendee.cookie },
  )
  assert.equal(unauthorizedAdmission.status, 404)

  const denial = await request(
    `/meetings/${meeting.meetingId}/participants/${secondParticipant.id}/deny`,
    { method: 'POST', cookie: host.cookie },
  )
  assert.equal(denial.status, 200)
  const deniedStatus = await request(`/meetings/${meeting.meetingId}/join-status`, {
    headers: { 'X-Meeting-Access-Token': secondJoinResult.accessToken },
  })
  assert.equal((await deniedStatus.json()).data.admissionStatus, 'denied')

  const admission = await request(
    `/meetings/${meeting.meetingId}/participants/${participant.id}/admit`,
    { method: 'POST', cookie: host.cookie },
  )
  assert.equal(admission.status, 200)
  const admittedStatus = await request(`/meetings/${meeting.meetingId}/join-status`, {
    headers: { 'X-Meeting-Access-Token': firstJoinResult.accessToken },
  })
  assert.equal((await admittedStatus.json()).data.admissionStatus, 'admitted')

  const admittedLobby = await request(`/meetings/${meeting.meetingId}`, {
    headers: { 'X-Meeting-Access-Token': firstJoinResult.accessToken },
  })
  assert.equal(admittedLobby.status, 200)
  const attendeeMeeting = (await admittedLobby.json()).data.meeting
  assert.equal(attendeeMeeting.isHost, false)
  assert.equal(Object.hasOwn(attendeeMeeting, 'passwordHash'), false)

  const deniedLobby = await request(`/meetings/${meeting.meetingId}`, {
    headers: { 'X-Meeting-Access-Token': secondJoinResult.accessToken },
  })
  assert.equal(deniedLobby.status, 403)
  assert.equal((await deniedLobby.json()).error.code, 'WAITING_ROOM_DENIED')

  const guestMeetingCreation = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: {
      title: 'Guest enabled meeting',
      waitingRoomEnabled: false,
      guestAccessEnabled: true,
    },
  })
  assert.equal(guestMeetingCreation.status, 201)
  const guestMeeting = (await guestMeetingCreation.json()).data.meeting
  assert.equal(guestMeeting.guestAccessEnabled, true)

  const missingGuestName = await request(`/meetings/${guestMeeting.meetingId}/join`, {
    method: 'POST',
    body: {},
  })
  assert.equal(missingGuestName.status, 400)
  assert.equal((await missingGuestName.json()).error.code, 'GUEST_NAME_REQUIRED')

  const guestJoin = await request(`/meetings/${guestMeeting.meetingId}/join`, {
    method: 'POST',
    body: { displayName: 'External Guest' },
  })
  assert.equal(guestJoin.status, 200)
  const guestJoinResult = (await guestJoin.json()).data
  assert.equal(guestJoinResult.admissionStatus, 'admitted')
  assert.equal(guestJoinResult.meeting.displayName, 'External Guest')
  const guestParticipant = await Participant.findOne({ meetingId: guestMeeting.id, userId: null })
  assert.equal(guestParticipant.displayName, 'External Guest')
  assert.equal(guestParticipant.role, 'participant')

  const guestLobby = await request(`/meetings/${guestMeeting.meetingId}`, {
    headers: { 'X-Meeting-Access-Token': guestJoinResult.accessToken },
  })
  assert.equal(guestLobby.status, 200)

  const expired = await createMeeting({
    title: 'Expired meeting',
    hostId: host.user.id,
    waitingRoomEnabled: false,
    scheduledAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  })
  const expiredJoin = await request(`/meetings/${expired.meeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: {},
  })
  assert.equal(expiredJoin.status, 410)
  assert.equal((await expiredJoin.json()).error.code, 'MEETING_EXPIRED')
  assert.equal((await Meeting.findById(expired.meeting._id)).status, 'ended')

  const ended = await createMeeting({
    title: 'Ended meeting',
    hostId: host.user.id,
    waitingRoomEnabled: false,
  })
  ended.meeting.status = 'ended'
  await ended.meeting.save()
  const endedJoin = await request(`/meetings/${ended.meeting.meetingId}/join`, {
    method: 'POST',
    cookie: attendee.cookie,
    body: {},
  })
  assert.equal(endedJoin.status, 410)
  assert.equal((await endedJoin.json()).error.code, 'MEETING_ENDED')
})

test('meeting creation validates input, persists securely, and enforces host authorization', async () => {
  const unauthorized = await request('/meetings', {
    method: 'POST',
    body: { title: 'Planning', waitingRoomEnabled: false },
  })
  assert.equal(unauthorized.status, 401)

  const host = await registerUser('Meeting Host', 'meeting-host@example.test')
  const invalidTitle = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: { title: 'x', waitingRoomEnabled: false },
  })
  assert.equal(invalidTitle.status, 400)
  assert.equal((await invalidTitle.json()).error.code, 'VALIDATION_ERROR')

  const invalidPassword = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: { title: 'Protected meeting', password: 'short', waitingRoomEnabled: false },
  })
  assert.equal(invalidPassword.status, 400)

  const pastSchedule = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: {
      title: 'Past meeting',
      waitingRoomEnabled: false,
      scheduledAt: new Date(Date.now() - 60_000).toISOString(),
    },
  })
  assert.equal(pastSchedule.status, 400)

  const spoofedHost = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: {
      title: 'Spoofed host meeting',
      waitingRoomEnabled: false,
      hostId: new mongoose.Types.ObjectId().toString(),
    },
  })
  assert.equal(spoofedHost.status, 400)

  const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  const creation = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: {
      title: 'Quarterly planning',
      description: 'Discuss the upcoming quarter.',
      password: 'meeting-password-42',
      waitingRoomEnabled: true,
      scheduledAt,
    },
  })
  assert.equal(creation.status, 201)

  const createdMeeting = (await creation.json()).data.meeting
  assert.match(createdMeeting.meetingId, /^[A-Za-z0-9_-]{43}$/)
  assert.equal(createdMeeting.hostId, host.user.id)
  assert.equal(createdMeeting.title, 'Quarterly planning')
  assert.equal(createdMeeting.displayName, host.user.name)
  assert.equal(createdMeeting.status, 'scheduled')
  assert.equal(createdMeeting.waitingRoomEnabled, true)
  assert.equal(createdMeeting.passwordProtected, true)
  assert.ok(createdMeeting.createdAt)
  assert.equal(Object.hasOwn(createdMeeting, 'passwordHash'), false)
  assert.equal(Object.hasOwn(createdMeeting, 'password'), false)

  const invitationUrl = new URL(createdMeeting.invitationUrl)
  assert.equal(invitationUrl.pathname, '/meetings/join')
  assert.equal(invitationUrl.searchParams.get('meetingId'), createdMeeting.meetingId)

  const persistedMeeting = await Meeting.findOne({ meetingId: createdMeeting.meetingId }).select('+passwordHash')
  assert.ok(persistedMeeting)
  assert.equal(persistedMeeting.hostId.toString(), host.user.id)
  assert.notEqual(persistedMeeting.passwordHash, 'meeting-password-42')
  assert.equal(await comparePassword('meeting-password-42', persistedMeeting.passwordHash), true)
  assert.equal(Object.hasOwn(persistedMeeting.toJSON(), 'passwordHash'), false)

  const fetched = await request(`/meetings/${createdMeeting.meetingId}`, { cookie: host.cookie })
  assert.equal(fetched.status, 200)
  assert.equal((await fetched.json()).data.meeting.id, createdMeeting.id)

  const unprotectedCreation = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: { title: 'Quick check-in', waitingRoomEnabled: false },
  })
  assert.equal(unprotectedCreation.status, 201)
  const unprotectedMeeting = (await unprotectedCreation.json()).data.meeting
  assert.equal(unprotectedMeeting.passwordProtected, false)
  assert.equal(unprotectedMeeting.guestAccessEnabled, false)
  assert.equal(unprotectedMeeting.scheduledAt, null)
  const unprotectedRecord = await Meeting.findById(unprotectedMeeting.id).select('+passwordHash')
  assert.equal(unprotectedRecord.passwordHash, undefined)

  const otherHost = await registerUser('Other Host', 'other-host@example.test')
  const forbiddenRead = await request(`/meetings/${createdMeeting.meetingId}`, { cookie: otherHost.cookie })
  assert.equal(forbiddenRead.status, 404)
  const forbiddenStart = await request(`/meetings/${createdMeeting.meetingId}/start`, {
    method: 'POST',
    cookie: otherHost.cookie,
  })
  assert.equal(forbiddenStart.status, 404)

  const start = await request(`/meetings/${createdMeeting.meetingId}/start`, {
    method: 'POST',
    cookie: host.cookie,
  })
  assert.equal(start.status, 200)
  const startedMeeting = (await start.json()).data.meeting
  assert.equal(startedMeeting.status, 'active')
  assert.equal(startedMeeting.isHost, true)

  const collisionId = randomBytes(32).toString('base64url')
  await new Meeting({
    title: 'Existing ID',
    meetingId: collisionId,
    hostId: host.user.id,
    waitingRoomEnabled: false,
  }).save()
  const retryId = randomBytes(32).toString('base64url')
  let generatedIds = 0
  const retried = await createMeeting(
    { title: 'Retry after collision', hostId: host.user.id, waitingRoomEnabled: false },
    { idGenerator: () => (++generatedIds === 1 ? collisionId : retryId) },
  )
  assert.equal(generatedIds, 2)
  assert.equal(retried.meeting.meetingId, retryId)

  await assert.rejects(
    createMeeting(
      { title: 'Generation failure', hostId: host.user.id, waitingRoomEnabled: false },
      { idGenerator: () => { throw new Error('entropy source failed') } },
    ),
    (error) => error.code === 'MEETING_ID_GENERATION_FAILED',
  )
})
