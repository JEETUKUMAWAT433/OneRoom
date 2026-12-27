const mongoose = require('mongoose')
const { Meeting, Participant } = require('../models')
const {
  assertMeetingJoinable,
  findParticipantForToken,
  updateParticipantAdmission,
} = require('../services/meetingService')
const ApiError = require('../utils/ApiError')
const {
  assertPayload,
  getMeetingId,
  hostRoom,
  meetingRoom,
  participantRoom,
  registerSocketRequest,
  waitingRoom,
} = require('./socketUtils')
const logger = require('../utils/logger')
const { createUserNotification } = require('../services/authService')
const {
  muteMeetingParticipant,
  removeMeetingParticipant,
} = require('../services/livekitService')

const disconnectCleanup = new Map()

function participantDetails(participant, status) {
  return {
    id: participant._id.toString(),
    displayName: participant.displayName,
    role: participant.role,
    connectionStatus: participant.connectionStatus,
    joinedAt: participant.joinedAt,
    ...(status ? { status } : {}),
  }
}

async function createHostParticipant(meeting, user) {
  let participant = await Participant.findOne({ meetingId: meeting._id, userId: user.id })
  if (!participant) {
    participant = new Participant({
      meetingId: meeting._id,
      userId: user.id,
      displayName: user.name,
      role: 'host',
      admissionStatus: 'admitted',
      connectionStatus: 'disconnected',
    })
    try {
      await participant.save()
    } catch (error) {
      if (error.code !== 11000) throw error
      participant = await Participant.findOne({ meetingId: meeting._id, userId: user.id })
      if (!participant) throw error
    }
  }

  participant.displayName = user.name
  participant.role = 'host'
  participant.admissionStatus = 'admitted'
  participant.leftAt = null
  await participant.save()
  return participant
}

async function getMeetingMember(socket, meetingId, { allowPending = false, requireActive = false } = {}) {
  const meeting = await Meeting.findOne({ meetingId })
  if (!meeting) throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')

  const user = socket.data.user
  if (user && meeting.hostId.equals(user.id)) {
    await assertMeetingJoinable(meeting)
    if (requireActive && meeting.status !== 'active') {
      throw new ApiError(409, 'MEETING_NOT_ACTIVE', 'The host has not started this meeting.')
    }
    const participant = await createHostParticipant(meeting, user)
    return { meeting, participant, isHost: true }
  }

  const access = socket.data.meetingAccess
  if (!access || access.meetingId !== meetingId) {
    throw new ApiError(403, 'MEETING_MEMBERSHIP_REQUIRED', 'You are not a member of this meeting.')
  }

  const participant = await findParticipantForToken(meeting, access.token)
  if (user && participant.userId && !participant.userId.equals(user.id)) {
    throw new ApiError(403, 'MEETING_MEMBERSHIP_REQUIRED', 'You are not a member of this meeting.')
  }
  await assertMeetingJoinable(meeting)
  if (participant.admissionStatus === 'denied') {
    throw new ApiError(403, 'WAITING_ROOM_DENIED', 'The host did not admit you to this meeting.')
  }
  if (participant.admissionStatus === 'pending' && !allowPending) {
    throw new ApiError(403, 'WAITING_ROOM_PENDING', 'Wait for the host to admit you.')
  }
  if (participant.admissionStatus !== 'admitted' && participant.admissionStatus !== 'pending') {
    throw new ApiError(403, 'MEETING_MEMBERSHIP_REQUIRED', 'You are not a member of this meeting.')
  }
  if (meeting.locked && participant.connectionStatus !== 'connected') {
    throw new ApiError(423, 'MEETING_LOCKED', 'The host has locked this meeting to new participants.')
  }
  if (requireActive && meeting.status !== 'active') {
    throw new ApiError(409, 'MEETING_NOT_ACTIVE', 'The host has not started this meeting.')
  }

  return { meeting, participant, isHost: false }
}

async function getJoinedMeetingMember(socket, meetingId, options) {
  const membership = socket.data.meetings?.[meetingId]
  if (!membership || !socket.rooms.has(meetingRoom(meetingId))) {
    throw new ApiError(403, 'MEETING_NOT_JOINED', 'Join this meeting before sending events.')
  }

  const member = await getMeetingMember(socket, meetingId, options)
  if (member.participant._id.toString() !== membership.participantId) {
    throw new ApiError(403, 'MEETING_MEMBERSHIP_REQUIRED', 'You are not a member of this meeting.')
  }
  return member
}

async function getConnectedParticipants(meetingId) {
  const participants = await Participant.find({
    meetingId,
    admissionStatus: 'admitted',
    connectionStatus: 'connected',
  }).select('displayName role connectionStatus joinedAt')
  return participants.map((participant) => participantDetails(participant))
}

async function setParticipantConnected(participant) {
  participant.connectionStatus = 'connected'
  participant.joinedAt = participant.joinedAt || new Date()
  participant.leftAt = null
  await participant.save()
}

function cancelPendingDisconnect(meetingId, participantId) {
  const key = `${meetingId}:${participantId}`
  const timer = disconnectCleanup.get(key)
  if (timer) {
    clearTimeout(timer)
    disconnectCleanup.delete(key)
  }
}

async function finalizeDisconnect(io, meetingId, participantId) {
  const room = participantRoom(participantId)
  const sockets = await io.in(room).fetchSockets()
  if (sockets.length > 0) return

  const participant = await Participant.findOneAndUpdate(
    { _id: participantId, connectionStatus: 'connected' },
    { $set: { connectionStatus: 'disconnected', leftAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!participant) return

  io.to(meetingRoom(meetingId)).emit('participant-left', {
    meetingId,
    participantId,
    displayName: participant.displayName,
    role: participant.role,
    leftAt: participant.leftAt,
  })
}

function scheduleDisconnectCleanup(io, meetingId, participantId) {
  cancelPendingDisconnect(meetingId, participantId)
  const key = `${meetingId}:${participantId}`
  const timer = setTimeout(() => {
    disconnectCleanup.delete(key)
    finalizeDisconnect(io, meetingId, participantId).catch((error) => {
      logger.error(`Socket disconnect cleanup failed (${error?.name || 'Error'}).`)
    })
  }, 1500)
  timer.unref()
  disconnectCleanup.set(key, timer)
}

async function leaveMembership(io, socket, meetingId) {
  const membership = socket.data.meetings?.[meetingId]
  if (!membership) return false

  const id = membership.participantId
  socket.leave(meetingRoom(meetingId))
  socket.leave(hostRoom(meetingId))
  socket.leave(waitingRoom(meetingId))
  socket.leave(participantRoom(id))
  delete socket.data.meetings[meetingId]
  cancelPendingDisconnect(meetingId, id)
  await finalizeDisconnect(io, meetingId, id)
  return true
}

function registerMeetingSocket(io, socket) {
  registerSocketRequest(socket, 'join-meeting', async (payload) => {
    assertPayload(payload, ['meetingId'])
    const id = getMeetingId(payload)
    const { meeting, participant, isHost } = await getMeetingMember(socket, id)
    if (!isHost && meeting.status !== 'active') {
      throw new ApiError(409, 'MEETING_NOT_ACTIVE', 'The host has not started this meeting.')
    }
    if (!socket.data.meetings) socket.data.meetings = {}
    const currentMembership = socket.data.meetings[id]

    if (currentMembership) {
      await setParticipantConnected(participant)
      cancelPendingDisconnect(id, participant._id.toString())
      return {
        participant: participantDetails(participant, currentMembership.status),
        participants: await getConnectedParticipants(meeting._id),
      }
    }

    const participantId = participant._id.toString()
    const targetRoom = participantRoom(participantId)
    const existingConnections = await io.in(targetRoom).fetchSockets()
    cancelPendingDisconnect(id, participantId)
    await socket.join(meetingRoom(id))
    await socket.join(targetRoom)
    if (isHost) await socket.join(hostRoom(id))
    socket.data.meetings[id] = { participantId, status: {} }
    await setParticipantConnected(participant)

    const details = participantDetails(participant, {})
    if (existingConnections.length === 0) {
      socket.to(meetingRoom(id)).emit('participant-joined', { meetingId: id, participant: details })
    }
    return {
      participant: details,
      participants: await getConnectedParticipants(meeting._id),
    }
  })

  registerSocketRequest(socket, 'leave-meeting', async (payload) => {
    assertPayload(payload, ['meetingId'])
    const id = getMeetingId(payload)
    const membership = socket.data.meetings?.[id]
    if (!membership) {
      throw new ApiError(403, 'MEETING_NOT_JOINED', 'You are not connected to this meeting.')
    }
    await leaveMembership(io, socket, id)
    return { meetingId: id, left: true }
  })

  registerSocketRequest(socket, 'participant-status', async (payload) => {
    assertPayload(payload, ['meetingId', 'status'])
    const id = getMeetingId(payload)
    const { participant } = await getJoinedMeetingMember(socket, id, { requireActive: true })
    const allowedStatus = ['audioEnabled', 'videoEnabled', 'screenSharing']
    if (
      !payload.status ||
      typeof payload.status !== 'object' ||
      Array.isArray(payload.status) ||
      Object.keys(payload.status).length === 0 ||
      Object.keys(payload.status).some(
        (key) => !allowedStatus.includes(key) || typeof payload.status[key] !== 'boolean',
      )
    ) {
      throw new ApiError(400, 'INVALID_PARTICIPANT_STATUS', 'Participant status is invalid.')
    }

    const membership = socket.data.meetings[id]
    membership.status = { ...membership.status, ...payload.status }
    const details = participantDetails(participant, membership.status)
    socket.to(meetingRoom(id)).emit('participant-updated', { meetingId: id, participant: details })
    return { participant: details }
  })

  registerSocketRequest(socket, 'request-admission', async (payload) => {
    assertPayload(payload, ['meetingId'])
    const id = getMeetingId(payload)
    const { meeting, participant, isHost } = await getMeetingMember(socket, id, { allowPending: true })
    if (isHost) {
      throw new ApiError(400, 'HOST_CANNOT_REQUEST_ADMISSION', 'The meeting host is already admitted.')
    }

    const participantId = participant._id.toString()
    await socket.join(participantRoom(participantId))
    if (participant.admissionStatus !== 'pending') {
      const event = participant.admissionStatus === 'admitted' ? 'admission-approved' : 'admission-rejected'
      socket.emit(event, { meetingId: id, participantId })
      return { admissionStatus: participant.admissionStatus }
    }

    await socket.join(waitingRoom(id))
    const currentParticipant = await Participant.findById(participantId)
    if (!currentParticipant || currentParticipant.admissionStatus === 'denied') {
      socket.emit('admission-rejected', { meetingId: id, participantId })
      return { admissionStatus: 'denied' }
    }
    if (currentParticipant.admissionStatus === 'admitted') {
      socket.leave(waitingRoom(id))
      socket.emit('admission-approved', { meetingId: id, participantId })
      return { admissionStatus: 'admitted' }
    }

    io.to(hostRoom(id)).emit('admission-requested', {
      meetingId: id,
      participant: {
        id: participantId,
        displayName: currentParticipant.displayName,
        requestedAt: currentParticipant.requestedAt,
      },
    })
    return { admissionStatus: 'pending' }
  })

  async function decideAdmission(payload, admissionStatus) {
    assertPayload(payload, ['meetingId', 'participantId'])
    const id = getMeetingId(payload)
    const { meeting, isHost } = await getJoinedMeetingMember(socket, id)
    if (!isHost) {
      throw new ApiError(403, 'HOST_PERMISSION_REQUIRED', 'Only the meeting host can manage admission.')
    }
    if (typeof payload.participantId !== 'string' || !mongoose.isValidObjectId(payload.participantId)) {
      throw new ApiError(400, 'INVALID_PARTICIPANT_ID', 'Participant ID is invalid.')
    }

    const result = await updateParticipantAdmission(
      id,
      socket.data.user.id,
      payload.participantId,
      admissionStatus,
    )
    const event = admissionStatus === 'admitted' ? 'admission-approved' : 'admission-rejected'
    io.to(participantRoom(result.id)).emit(event, {
      meetingId: id,
      participantId: result.id,
      admissionStatus: result.admissionStatus,
    })
    io.to(hostRoom(id)).emit('waiting-room-updated', {
      meetingId: id,
      participantId: result.id,
      admissionStatus: result.admissionStatus,
    })
    return { participant: result }
  }

  registerSocketRequest(socket, 'admit-participant', (payload) => decideAdmission(payload, 'admitted'))
  registerSocketRequest(socket, 'reject-participant', (payload) => decideAdmission(payload, 'denied'))

  registerSocketRequest(socket, 'set-meeting-lock', async (payload) => {
    assertPayload(payload, ['meetingId', 'locked'])
    const id = getMeetingId(payload)
    const { meeting, isHost } = await getJoinedMeetingMember(socket, id, { requireActive: true })
    if (!isHost) {
      throw new ApiError(403, 'HOST_PERMISSION_REQUIRED', 'Only the meeting host can lock this meeting.')
    }
    if (typeof payload.locked !== 'boolean') {
      throw new ApiError(400, 'INVALID_MEETING_LOCK', 'Meeting lock must be true or false.')
    }
    meeting.locked = payload.locked
    await meeting.save()
    const eventData = { meetingId: id, locked: meeting.locked }
    io.to(meetingRoom(id)).emit('meeting-lock-changed', eventData)
    io.to(waitingRoom(id)).emit('meeting-lock-changed', eventData)
    return eventData
  })

  async function moderateParticipant(payload, action) {
    assertPayload(payload, ['meetingId', 'participantIdentity'])
    const id = getMeetingId(payload)
    const { meeting, isHost } = await getJoinedMeetingMember(socket, id, { requireActive: true })
    if (!isHost) {
      throw new ApiError(403, 'HOST_PERMISSION_REQUIRED', 'Only the meeting host can manage participants.')
    }
    if (
      typeof payload.participantIdentity !== 'string' ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(payload.participantIdentity)
    ) {
      throw new ApiError(400, 'INVALID_PARTICIPANT_IDENTITY', 'Participant identity is invalid.')
    }

    const result = action === 'mute'
      ? await muteMeetingParticipant(meeting, payload.participantIdentity)
      : await removeMeetingParticipant(meeting, payload.participantIdentity)
    if (action === 'mute') return result

    const participant = await Participant.findOne({
      _id: result.participantId,
      meetingId: meeting._id,
      admissionStatus: 'admitted',
      role: { $ne: 'host' },
    })
    if (!participant) {
      throw new ApiError(404, 'PARTICIPANT_NOT_FOUND', 'The participant is no longer in this meeting.')
    }
    if (!participant.userId) {
      meeting.guestAccessEnabled = false
      await meeting.save()
    }
    participant.admissionStatus = 'denied'
    participant.removedAt = new Date()
    await participant.save()

    const eventData = {
      meetingId: id,
      participantId: participant._id.toString(),
      displayName: participant.displayName,
    }
    const targetSockets = await io.in(participantRoom(eventData.participantId)).fetchSockets()
    for (const targetSocket of targetSockets) {
      targetSocket.emit('participant-removed', eventData)
      await leaveMembership(io, targetSocket, id)
    }
    return eventData
  }

  registerSocketRequest(socket, 'mute-participant', (payload) => moderateParticipant(payload, 'mute'))
  registerSocketRequest(socket, 'remove-participant', (payload) => moderateParticipant(payload, 'remove'))

  registerSocketRequest(socket, 'end-meeting', async (payload) => {
    assertPayload(payload, ['meetingId'])
    const id = getMeetingId(payload)
    const { meeting, isHost } = await getJoinedMeetingMember(socket, id)
    if (!isHost) {
      throw new ApiError(403, 'HOST_PERMISSION_REQUIRED', 'Only the meeting host can end this meeting.')
    }
    if (meeting.status !== 'active') {
      throw new ApiError(409, 'MEETING_NOT_ACTIVE', 'Only an active meeting can be ended.')
    }

    const endedAt = new Date()
    meeting.status = 'ended'
    meeting.endedAt = endedAt
    await meeting.save()
    const participantUserIds = await Participant.distinct('userId', {
      meetingId: meeting._id,
      userId: { $ne: null },
    })
    const notificationUserIds = new Map(
      [...participantUserIds, meeting.hostId].map((userId) => [userId.toString(), userId]),
    )
    const notificationResults = await Promise.allSettled(
      [...notificationUserIds.values()].map((userId) => createUserNotification(userId, {
        type: 'meeting-event',
        title: 'Meeting ended',
        message: `${meeting.title} has ended.`,
        meetingId: meeting.meetingId,
        dedupeKey: `ended:${meeting._id}:${userId}`,
      })),
    )
    notificationResults
      .filter((result) => result.status === 'rejected')
      .forEach((result) => logger.error(`Meeting end notification failed (${result.reason?.name || 'Error'}).`))
    const eventData = { meetingId: id, endedAt }
    io.to(meetingRoom(id)).emit('meeting-ended', eventData)
    io.to(waitingRoom(id)).emit('meeting-ended', eventData)
    return eventData
  })

  socket.on('disconnect', () => {
    const memberships = socket.data.meetings || {}
    for (const [meetingId, membership] of Object.entries(memberships)) {
      scheduleDisconnectCleanup(io, meetingId, membership.participantId)
    }
  })
}

function clearDisconnectCleanup() {
  for (const timer of disconnectCleanup.values()) clearTimeout(timer)
  disconnectCleanup.clear()
}

module.exports = { clearDisconnectCleanup, getJoinedMeetingMember, registerMeetingSocket }
