const ApiError = require('../utils/ApiError')
const { sendSuccess } = require('../utils/apiResponse')
const {
  createInvitationUrl,
  cancelScheduledMeeting,
  createMeeting,
  getMeetingForAccess,
  getMeetingHistory,
  getJoinStatus,
  inviteMeetingParticipant,
  getWaitingParticipants,
  joinMeeting,
  startMeeting,
  updateScheduledMeeting,
  updateParticipantAdmission,
} = require('../services/meetingService')
const { createLiveKitToken } = require('../services/livekitService')

function serializeMeeting(meeting, isHost = false, displayName = '') {
  return {
    id: meeting._id.toString(),
    title: meeting.title,
    description: meeting.description,
    meetingId: meeting.meetingId,
    hostId: meeting.hostId.toString(),
    passwordProtected: Boolean(meeting.passwordHash),
    scheduledAt: meeting.scheduledAt,
    duration: meeting.duration,
    timeZone: meeting.timeZone,
    status: meeting.status,
    startedAt: meeting.startedAt,
    endedAt: meeting.endedAt,
    waitingRoomEnabled: meeting.waitingRoomEnabled,
    guestAccessEnabled: meeting.guestAccessEnabled,
    locked: meeting.locked,
    isHost,
    displayName,
    createdAt: meeting.createdAt,
    invitationUrl: createInvitationUrl(meeting.meetingId),
  }
}

async function create(request, response) {
  const {
    title,
    description,
    password,
    waitingRoomEnabled,
    guestAccessEnabled,
    scheduledAt,
    duration,
    timeZone,
  } = request.body
  const { meeting } = await createMeeting({
    title,
    description,
    password,
    waitingRoomEnabled,
    guestAccessEnabled,
    scheduledAt,
    duration,
    timeZone,
    hostId: request.user._id,
  })

  return sendSuccess(response, { meeting: serializeMeeting(meeting, true, request.user.name) }, 201)
}

async function get(request, response) {
  const { meeting, isHost, participant } = await getMeetingForAccess(request.params.meetingId, {
    user: request.user,
    accessToken: request.get('x-meeting-access-token'),
  })
  return sendSuccess(response, {
    meeting: serializeMeeting(meeting, isHost, isHost ? request.user.name : participant.displayName),
  })
}

async function join(request, response) {
  const body = request.body || {}
  const result = await joinMeeting(request.params.meetingId, {
    user: request.user,
    displayName: body.displayName,
    password: body.password,
  })
  return sendSuccess(
    response,
    {
      meeting: serializeMeeting(result.meeting, result.isHost, result.displayName),
      admissionStatus: result.admissionStatus,
      accessToken: result.accessToken,
    },
    result.admissionStatus === 'pending' ? 202 : 200,
  )
}

async function joinStatus(request, response) {
  const result = await getJoinStatus(request.params.meetingId, request.get('x-meeting-access-token'))
  return sendSuccess(response, {
    admissionStatus: result.admissionStatus,
    meetingTitle: result.meeting.title,
  })
}

async function waitingParticipants(request, response) {
  const participants = await getWaitingParticipants(request.params.meetingId, request.user._id)
  return sendSuccess(response, { participants })
}

async function admitParticipant(request, response) {
  const participant = await updateParticipantAdmission(
    request.params.meetingId,
    request.user._id,
    request.params.participantId,
    'admitted',
  )
  return sendSuccess(response, { participant })
}

async function denyParticipant(request, response) {
  const participant = await updateParticipantAdmission(
    request.params.meetingId,
    request.user._id,
    request.params.participantId,
    'denied',
  )
  return sendSuccess(response, { participant })
}

async function start(request, response) {
  const meeting = await startMeeting(request.params.meetingId, request.user._id)
  if (!meeting) {
    throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
  }
  return sendSuccess(response, { meeting: serializeMeeting(meeting, true, request.user.name) })
}

async function updateScheduled(request, response) {
  const meeting = await updateScheduledMeeting(
    request.params.meetingId,
    request.user._id,
    request.body,
  )
  return sendSuccess(response, {
    meeting: serializeMeeting(meeting, true, request.user.name),
  })
}

async function cancelScheduled(request, response) {
  const meeting = await cancelScheduledMeeting(request.params.meetingId, request.user._id)
  return sendSuccess(response, {
    meeting: serializeMeeting(meeting, true, request.user.name),
  })
}

async function invite(request, response) {
  const result = await inviteMeetingParticipant(
    request.params.meetingId,
    request.user._id,
    request.body.email,
  )
  return sendSuccess(response, { invitation: result }, 201)
}

async function history(request, response) {
  const { search, status, from, to, page, limit } = request.query
  const result = await getMeetingHistory(request.user._id, {
    search,
    status,
    from: from ? new Date(from) : undefined,
    to: to ? new Date(to) : undefined,
    page: page === undefined ? 1 : Number(page),
    limit: limit === undefined ? 20 : Number(limit),
  })
  return sendSuccess(response, result)
}

async function livekitToken(request, response) {
  const token = await createLiveKitToken(request.params.meetingId, {
    user: request.user,
    accessToken: request.get('x-meeting-access-token'),
  })
  return sendSuccess(response, token)
}

module.exports = {
  admitParticipant,
  cancelScheduled,
  create,
  denyParticipant,
  get,
  history,
  invite,
  join,
  joinStatus,
  livekitToken,
  start,
  updateScheduled,
  waitingParticipants,
}
