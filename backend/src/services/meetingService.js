const crypto = require('crypto')
const { Meeting, Participant } = require('../models')
const ApiError = require('../utils/ApiError')
const env = require('../config/env')
const { comparePassword, hashPassword } = require('./passwordService')

const MEETING_ID_ATTEMPTS = 3
const MEETING_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/
const JOIN_ACCESS_TOKEN_TTL_MS = 4 * 60 * 60 * 1000

function generateMeetingId() {
  return crypto.randomBytes(32).toString('base64url')
}

function createInvitationUrl(meetingId) {
  const invitationUrl = new URL('/meetings/join', env.clientUrl)
  invitationUrl.searchParams.set('meetingId', meetingId)
  return invitationUrl.toString()
}

async function createMeeting(
  {
    title,
    description = '',
    hostId,
    password,
    waitingRoomEnabled,
    guestAccessEnabled = false,
    scheduledAt,
  },
  { idGenerator = generateMeetingId } = {},
) {
  const passwordHash = password === undefined ? undefined : await hashPassword(password)

  for (let attempt = 0; attempt < MEETING_ID_ATTEMPTS; attempt += 1) {
    let meetingId
    try {
      meetingId = idGenerator()
    } catch {
      throw new ApiError(
        503,
        'MEETING_ID_GENERATION_FAILED',
        'A secure meeting ID could not be generated. Please try again.',
      )
    }

    if (typeof meetingId !== 'string' || !MEETING_ID_PATTERN.test(meetingId)) {
      throw new ApiError(
        503,
        'MEETING_ID_GENERATION_FAILED',
        'A secure meeting ID could not be generated. Please try again.',
      )
    }

    const meeting = new Meeting({
      title,
      description,
      meetingId,
      hostId,
      passwordHash,
      waitingRoomEnabled,
      guestAccessEnabled,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      status: 'scheduled',
    })

    try {
      await meeting.save()
      return { meeting, invitationUrl: createInvitationUrl(meetingId) }
    } catch (error) {
      if (error.code === 11000) continue
      throw error
    }
  }

  throw new ApiError(
    503,
    'MEETING_ID_GENERATION_FAILED',
    'A unique meeting ID could not be generated. Please try again.',
  )
}

function getMeeting(meetingId, hostId) {
  return Meeting.findOne({ meetingId, hostId }).select('+passwordHash')
}

function getMeetingExpiry(meeting) {
  const startTime = meeting.startedAt || meeting.scheduledAt || meeting.createdAt
  return new Date(startTime.getTime() + meeting.duration * 60 * 1000)
}

async function assertMeetingJoinable(meeting) {
  if (meeting.status === 'ended') {
    throw new ApiError(410, 'MEETING_ENDED', 'This meeting has already ended.')
  }
  if (meeting.status === 'cancelled') {
    throw new ApiError(410, 'MEETING_CANCELLED', 'This meeting has been cancelled.')
  }

  if (getMeetingExpiry(meeting) <= new Date()) {
    if (meeting.status !== 'ended') {
      meeting.status = 'ended'
      await meeting.save()
    }
    throw new ApiError(410, 'MEETING_EXPIRED', 'This meeting has expired.')
  }
}

function createJoinAccessToken() {
  const accessToken = crypto.randomBytes(32).toString('base64url')
  return {
    accessToken,
    accessTokenHash: crypto.createHash('sha256').update(accessToken).digest('hex'),
    accessTokenExpiresAt: new Date(Date.now() + JOIN_ACCESS_TOKEN_TTL_MS),
  }
}

async function findOrCreateParticipant(meeting, userId) {
  if (!userId) return new Participant({ meetingId: meeting._id })

  let participant = await Participant.findOne({ meetingId: meeting._id, userId })
  if (participant) return participant

  participant = new Participant({ meetingId: meeting._id, userId })
  return participant
}

function setParticipantAccess(participant, meeting, user, displayName, waiting, token) {
  participant.meetingId = meeting._id
  participant.userId = user?._id || null
  participant.displayName = user ? user.name : displayName.trim()
  participant.role = 'participant'
  participant.admissionStatus = waiting ? 'pending' : 'admitted'
  participant.connectionStatus = waiting ? 'waiting' : 'disconnected'
  participant.requestedAt = new Date()
  participant.joinedAt = null
  participant.leftAt = null
  participant.accessTokenHash = token.accessTokenHash
  participant.accessTokenExpiresAt = token.accessTokenExpiresAt
}

async function joinMeeting(meetingId, { user, displayName, password }) {
  const meeting = await Meeting.findOne({ meetingId }).select('+passwordHash')
  if (!meeting) throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')

  if (user && meeting.hostId.equals(user._id)) {
    return {
      meeting,
      admissionStatus: 'admitted',
      accessToken: null,
      displayName: user.name,
      isHost: true,
    }
  }

  await assertMeetingJoinable(meeting)
  if (!user && !meeting.guestAccessEnabled) {
    throw new ApiError(403, 'GUEST_ACCESS_DISABLED', 'The host does not allow guest access to this meeting.')
  }
  if (!user && (!displayName || !displayName.trim())) {
    throw new ApiError(400, 'GUEST_NAME_REQUIRED', 'Enter your name to join as a guest.')
  }

  if (meeting.passwordHash) {
    if (password === undefined) {
      throw new ApiError(428, 'MEETING_PASSWORD_REQUIRED', 'Enter the meeting password to continue.')
    }
    if (!(await comparePassword(password, meeting.passwordHash))) {
      throw new ApiError(401, 'INVALID_MEETING_PASSWORD', 'The meeting password is incorrect.')
    }
  }

  const participant = await findOrCreateParticipant(meeting, user?._id)
  const waiting = meeting.waitingRoomEnabled
  const token = createJoinAccessToken()
  setParticipantAccess(participant, meeting, user, displayName, waiting, token)

  try {
    await participant.save()
  } catch (error) {
    if (error.code !== 11000 || !user) throw error
    const existingParticipant = await Participant.findOne({ meetingId: meeting._id, userId: user._id })
    if (!existingParticipant) throw error
    setParticipantAccess(existingParticipant, meeting, user, displayName, waiting, token)
    await existingParticipant.save()
  }

  return {
    meeting,
    admissionStatus: waiting ? 'pending' : 'admitted',
    accessToken: token.accessToken,
    displayName: participant.displayName,
    isHost: false,
  }
}

async function findParticipantForToken(meeting, accessToken) {
  if (typeof accessToken !== 'string' || !accessToken) {
    throw new ApiError(401, 'MEETING_ACCESS_REQUIRED', 'Join this meeting before opening its lobby.')
  }

  const accessTokenHash = crypto.createHash('sha256').update(accessToken).digest('hex')
  const participant = await Participant.findOne({
    meetingId: meeting._id,
    accessTokenHash,
  }).select('+accessTokenExpiresAt')
  if (!participant || !participant.accessTokenExpiresAt || participant.accessTokenExpiresAt <= new Date()) {
    throw new ApiError(401, 'MEETING_ACCESS_EXPIRED', 'Your meeting access has expired. Join the meeting again.')
  }
  return participant
}

async function getMeetingForAccess(meetingId, { user, accessToken }) {
  const meeting = await Meeting.findOne({ meetingId }).select('+passwordHash')
  if (!meeting) throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
  if (user && meeting.hostId.equals(user._id)) return { meeting, isHost: true }
  if (user && !accessToken) {
    throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
  }

  await assertMeetingJoinable(meeting)
  const participant = await findParticipantForToken(meeting, accessToken)
  if (participant.admissionStatus === 'pending') {
    throw new ApiError(403, 'WAITING_ROOM_PENDING', 'Wait for the host to admit you.')
  }
  if (participant.admissionStatus === 'denied') {
    throw new ApiError(403, 'WAITING_ROOM_DENIED', 'The host did not admit you to this meeting.')
  }
  return { meeting, isHost: false, participant }
}

async function getJoinStatus(meetingId, accessToken) {
  const meeting = await Meeting.findOne({ meetingId }).select('+passwordHash')
  if (!meeting) throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
  await assertMeetingJoinable(meeting)
  const participant = await findParticipantForToken(meeting, accessToken)
  return { admissionStatus: participant.admissionStatus, meeting }
}

async function getWaitingParticipants(meetingId, hostId) {
  const meeting = await Meeting.findOne({ meetingId, hostId })
  if (!meeting) throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
  const participants = await Participant.find({
    meetingId: meeting._id,
    admissionStatus: 'pending',
  })
    .sort({ requestedAt: 1 })
    .select('displayName requestedAt')

  return participants.map((participant) => ({
    id: participant._id.toString(),
    displayName: participant.displayName,
    requestedAt: participant.requestedAt,
  }))
}

async function updateParticipantAdmission(meetingId, hostId, participantId, admissionStatus) {
  const meeting = await Meeting.findOne({ meetingId, hostId })
  if (!meeting) throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
  await assertMeetingJoinable(meeting)

  const participant = await Participant.findOne({
    _id: participantId,
    meetingId: meeting._id,
    admissionStatus: 'pending',
  })
  if (!participant) {
    throw new ApiError(404, 'PARTICIPANT_NOT_FOUND', 'Waiting-room request was not found.')
  }

  participant.admissionStatus = admissionStatus
  participant.connectionStatus = 'disconnected'
  await participant.save()
  return { id: participant._id.toString(), admissionStatus: participant.admissionStatus }
}

async function startMeeting(meetingId, hostId) {
  const meeting = await getMeeting(meetingId, hostId)
  if (!meeting) return null

  if (meeting.status === 'active') {
    await assertMeetingJoinable(meeting)
    return meeting
  }
  if (meeting.status !== 'scheduled') {
    throw new ApiError(409, 'MEETING_CANNOT_START', 'This meeting can no longer be started.')
  }

  await assertMeetingJoinable(meeting)
  meeting.status = 'active'
  meeting.startedAt = new Date()
  await meeting.save()
  return meeting
}

module.exports = {
  assertMeetingJoinable,
  createInvitationUrl,
  createMeeting,
  findParticipantForToken,
  generateMeetingId,
  getMeeting,
  getMeetingForAccess,
  getJoinStatus,
  getWaitingParticipants,
  joinMeeting,
  startMeeting,
  updateParticipantAdmission,
}
