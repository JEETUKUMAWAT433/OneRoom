const assert = require('node:assert/strict')
const http = require('node:http')
const { randomBytes } = require('node:crypto')
const path = require('node:path')
const { after, before, test } = require('node:test')
const dotenv = require('dotenv')
const { io: createClient } = require('socket.io-client')

dotenv.config({ path: path.resolve(__dirname, '../.env') })

const testDatabaseName = `meetsphere_socket_test_${process.pid}_${Date.now()}`
const databaseUrl = new URL(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')
databaseUrl.pathname = `/${testDatabaseName}`
process.env.MONGODB_URI = databaseUrl.toString()
process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.COOKIE_SECRET = randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const mongoose = require('mongoose')
const { Meeting, Message, Participant, User } = require('../src/models')
const app = require('../src/app')
const { configureSocketServer } = require('../src/sockets/socket')

let server
let socketServer
let apiUrl
let socketUrl
const clients = new Set()

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all([Meeting.init(), Message.init(), Participant.init(), User.init()])
  server = http.createServer(app)
  socketServer = configureSocketServer(server)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  apiUrl = `http://127.0.0.1:${address.port}/api`
  socketUrl = `http://127.0.0.1:${address.port}`
})

after(async () => {
  for (const client of clients) client.disconnect()
  if (socketServer) await new Promise((resolve) => socketServer.close(resolve))
  if (server?.listening) {
    await new Promise((resolve) => server.close(resolve))
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }
})

async function request(pathname, { method = 'GET', body, cookie } = {}) {
  return fetch(`${apiUrl}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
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

async function createMeeting(host, title, waitingRoomEnabled, startImmediately = true) {
  const created = await request('/meetings', {
    method: 'POST',
    cookie: host.cookie,
    body: { title, waitingRoomEnabled },
  })
  assert.equal(created.status, 201)
  const meeting = (await created.json()).data.meeting
  if (startImmediately) {
    const started = await request(`/meetings/${meeting.meetingId}/start`, {
      method: 'POST',
      cookie: host.cookie,
    })
    assert.equal(started.status, 200)
  }
  return meeting
}

async function requestMeetingAccess(user, meeting, displayName) {
  const response = await request(`/meetings/${meeting.meetingId}/join`, {
    method: 'POST',
    cookie: user.cookie,
    body: displayName ? { displayName } : {},
  })
  assert.ok(response.status === 200 || response.status === 202)
  return (await response.json()).data
}

function connectClient({ cookie, meetingId, meetingAccessToken, origin }) {
  const extraHeaders = {
    ...(cookie ? { Cookie: cookie } : {}),
    ...(origin ? { Origin: origin } : {}),
  }
  const client = createClient(socketUrl, {
    autoConnect: false,
    forceNew: true,
    transports: ['polling'],
    withCredentials: true,
    ...(Object.keys(extraHeaders).length ? { extraHeaders } : {}),
    auth: { meetingId, meetingAccessToken },
  })
  clients.add(client)
  return new Promise((resolve, reject) => {
    client.once('connect', () => resolve(client))
    client.once('connect_error', (error) => {
      client.disconnect()
      reject(error)
    })
    client.connect()
  })
}

async function expectConnectionFailure(options) {
  try {
    await connectClient(options)
  } catch (error) {
    return error
  }
  throw new Error('The socket connection should have been rejected.')
}

function emitAck(client, eventName, payload) {
  return new Promise((resolve, reject) => {
    client.timeout(5000).emit(eventName, payload, (timeoutError, response) => {
      if (timeoutError) reject(timeoutError)
      else resolve(response)
    })
  })
}

function waitForEvent(client, eventName, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off(eventName, onEvent)
      reject(new Error(`Timed out waiting for ${eventName}.`))
    }, timeoutMs)
    const onEvent = (payload) => {
      clearTimeout(timer)
      resolve(payload)
    }
    client.once(eventName, onEvent)
  })
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

test('Socket.IO authenticates members and secures chat, presence, admission, and meeting end', async () => {
  const host = await registerUser('Socket Host', `socket-host-${Date.now()}@example.test`)
  const attendee = await registerUser('Socket Attendee', `socket-attendee-${Date.now()}@example.test`)
  const other = await registerUser('Socket Other', `socket-other-${Date.now()}@example.test`)
  const hostSocket = await connectClient({ cookie: host.cookie })
  const unauthenticated = await expectConnectionFailure({})
  assert.match(unauthenticated.message, /Authentication is required/)
  const invalidOrigin = await expectConnectionFailure({
    cookie: host.cookie,
    origin: 'https://untrusted.example',
  })
  assert.ok(invalidOrigin)

  const regularMeeting = await createMeeting(host, 'Socket room', false)
  const attendeeAccess = await requestMeetingAccess(attendee, regularMeeting)
  const hostJoin = await emitAck(hostSocket, 'join-meeting', { meetingId: regularMeeting.meetingId })
  assert.equal(hostJoin.ok, true)

  const attendeeSocket = await connectClient({
    cookie: attendee.cookie,
    meetingId: regularMeeting.meetingId,
    meetingAccessToken: attendeeAccess.accessToken,
  })
  const joinedEvent = waitForEvent(hostSocket, 'participant-joined')
  const attendeeJoin = await emitAck(attendeeSocket, 'join-meeting', {
    meetingId: regularMeeting.meetingId,
  })
  assert.equal(attendeeJoin.ok, true)
  assert.equal((await joinedEvent).participant.displayName, attendee.user.name)

  const outsiderSocket = await connectClient({ cookie: other.cookie })
  const unauthorizedJoin = await emitAck(outsiderSocket, 'join-meeting', {
    meetingId: regularMeeting.meetingId,
  })
  assert.equal(unauthorizedJoin.ok, false)
  assert.equal(unauthorizedJoin.error.code, 'MEETING_MEMBERSHIP_REQUIRED')
  const mismatchedIdentitySocket = await connectClient({
    cookie: other.cookie,
    meetingId: regularMeeting.meetingId,
    meetingAccessToken: attendeeAccess.accessToken,
  })
  const mismatchedIdentityJoin = await emitAck(mismatchedIdentitySocket, 'join-meeting', {
    meetingId: regularMeeting.meetingId,
  })
  assert.equal(mismatchedIdentityJoin.ok, false)
  assert.equal(mismatchedIdentityJoin.error.code, 'MEETING_MEMBERSHIP_REQUIRED')
  const unauthorizedMessage = await emitAck(outsiderSocket, 'send-message', {
    meetingId: regularMeeting.meetingId,
    message: 'Not a member',
  })
  assert.equal(unauthorizedMessage.ok, false)
  assert.equal(unauthorizedMessage.error.code, 'MEETING_NOT_JOINED')

  const spoofedMessage = await emitAck(attendeeSocket, 'send-message', {
    meetingId: regularMeeting.meetingId,
    message: 'Hello',
    senderName: 'Meeting host',
  })
  assert.equal(spoofedMessage.ok, false)
  assert.equal(spoofedMessage.error.code, 'INVALID_SOCKET_PAYLOAD')

  const receivedMessage = waitForEvent(hostSocket, 'receive-message')
  const sentMessage = await emitAck(attendeeSocket, 'send-message', {
    meetingId: regularMeeting.meetingId,
    message: '  Hello everyone  ',
  })
  const broadcastMessage = await receivedMessage
  assert.equal(sentMessage.ok, true)
  assert.equal(broadcastMessage.message, 'Hello everyone')
  assert.equal(broadcastMessage.senderName, attendee.user.name)
  assert.equal(await Message.countDocuments({ meetingId: regularMeeting.id }), 1)

  const statusUpdate = waitForEvent(hostSocket, 'participant-updated')
  const statusResponse = await emitAck(attendeeSocket, 'participant-status', {
    meetingId: regularMeeting.meetingId,
    status: { audioEnabled: false, videoEnabled: true },
  })
  assert.equal(statusResponse.ok, true)
  assert.deepEqual((await statusUpdate).participant.status, {
    audioEnabled: false,
    videoEnabled: true,
  })

  let duplicateJoinNotified = false
  hostSocket.on('participant-joined', () => {
    duplicateJoinNotified = true
  })
  const duplicateSocket = await connectClient({
    cookie: attendee.cookie,
    meetingId: regularMeeting.meetingId,
    meetingAccessToken: attendeeAccess.accessToken,
  })
  assert.equal(
    (await emitAck(duplicateSocket, 'join-meeting', { meetingId: regularMeeting.meetingId })).ok,
    true,
  )
  await delay(100)
  assert.equal(duplicateJoinNotified, false)
  attendeeSocket.disconnect()
  await delay(1700)
  let participantRecord = await Participant.findOne({
    meetingId: regularMeeting.id,
    userId: attendee.user.id,
  })
  assert.equal(participantRecord.connectionStatus, 'connected')

  const leftEvent = waitForEvent(hostSocket, 'participant-left')
  duplicateSocket.disconnect()
  assert.equal((await leftEvent).displayName, attendee.user.name)
  participantRecord = await Participant.findOne({
    meetingId: regularMeeting.id,
    userId: attendee.user.id,
  })
  assert.equal(participantRecord.connectionStatus, 'disconnected')

  const waitingMeeting = await createMeeting(host, 'Admission room', true, false)
  const waitingAccess = await requestMeetingAccess(attendee, waitingMeeting)
  const rejectedUser = await registerUser('Waiting Guest', `socket-waiting-${Date.now()}@example.test`)
  const rejectedAccess = await requestMeetingAccess(rejectedUser, waitingMeeting)
  assert.equal(waitingAccess.admissionStatus, 'pending')
  assert.equal(
    (await emitAck(hostSocket, 'join-meeting', { meetingId: waitingMeeting.meetingId })).ok,
    true,
  )
  const prematureHostMessage = await emitAck(hostSocket, 'send-message', {
    meetingId: waitingMeeting.meetingId,
    message: 'The host has not started yet.',
  })
  assert.equal(prematureHostMessage.ok, false)
  assert.equal(prematureHostMessage.error.code, 'MEETING_NOT_ACTIVE')
  const requestNotice = waitForEvent(hostSocket, 'admission-requested')
  const waitingSocket = await connectClient({
    cookie: attendee.cookie,
    meetingId: waitingMeeting.meetingId,
    meetingAccessToken: waitingAccess.accessToken,
  })
  const admissionRequest = await emitAck(waitingSocket, 'request-admission', {
    meetingId: waitingMeeting.meetingId,
  })
  assert.equal(admissionRequest.data.admissionStatus, 'pending')
  const requestedParticipant = await requestNotice
  assert.equal(requestedParticipant.participant.displayName, attendee.user.name)
  const waitingParticipant = await Participant.findOne({
    meetingId: waitingMeeting.id,
    userId: attendee.user.id,
  })

  const approvedNotice = waitForEvent(waitingSocket, 'admission-approved')
  const approved = await emitAck(hostSocket, 'admit-participant', {
    meetingId: waitingMeeting.meetingId,
    participantId: waitingParticipant._id.toString(),
  })
  assert.equal(approved.ok, true)
  assert.equal((await approvedNotice).admissionStatus, 'admitted')

  const startedWaitingMeeting = await request(`/meetings/${waitingMeeting.meetingId}/start`, {
    method: 'POST',
    cookie: host.cookie,
  })
  assert.equal(startedWaitingMeeting.status, 200)
  assert.equal(
    (
      await emitAck(waitingSocket, 'join-meeting', {
        meetingId: waitingMeeting.meetingId,
      })
    ).ok,
    true,
  )
  const forbiddenEnd = await emitAck(waitingSocket, 'end-meeting', {
    meetingId: waitingMeeting.meetingId,
  })
  assert.equal(forbiddenEnd.ok, false)
  assert.equal(forbiddenEnd.error.code, 'HOST_PERMISSION_REQUIRED')

  const rejectedSocket = await connectClient({
    cookie: rejectedUser.cookie,
    meetingId: waitingMeeting.meetingId,
    meetingAccessToken: rejectedAccess.accessToken,
  })
  const rejectedRequestNotice = waitForEvent(hostSocket, 'admission-requested')
  const rejectedRequest = await emitAck(rejectedSocket, 'request-admission', {
    meetingId: waitingMeeting.meetingId,
  })
  assert.equal(rejectedRequest.data.admissionStatus, 'pending')
  const requestedForRejection = await rejectedRequestNotice
  const rejectedParticipantId = requestedForRejection.participant.id
  const forbiddenRejection = await emitAck(waitingSocket, 'reject-participant', {
    meetingId: waitingMeeting.meetingId,
    participantId: rejectedParticipantId,
  })
  assert.equal(forbiddenRejection.ok, false)
  assert.equal(forbiddenRejection.error.code, 'HOST_PERMISSION_REQUIRED')
  const rejectedNotice = waitForEvent(rejectedSocket, 'admission-rejected')
  const rejection = await emitAck(hostSocket, 'reject-participant', {
    meetingId: waitingMeeting.meetingId,
    participantId: rejectedParticipantId,
  })
  assert.equal(rejection.ok, true)
  assert.equal((await rejectedNotice).admissionStatus, 'denied')

  const endedNotice = waitForEvent(waitingSocket, 'meeting-ended')
  const ended = await emitAck(hostSocket, 'end-meeting', {
    meetingId: waitingMeeting.meetingId,
  })
  assert.equal(ended.ok, true)
  assert.equal((await endedNotice).meetingId, waitingMeeting.meetingId)
  assert.equal((await Meeting.findById(waitingMeeting.id)).status, 'ended')

  for (const client of clients) client.disconnect()
})
