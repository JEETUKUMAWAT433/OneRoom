const ApiError = require('../utils/ApiError')
const logger = require('../utils/logger')

const MEETING_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

function assertPayload(payload, allowedKeys) {
  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    Object.keys(payload).some((key) => !allowedKeys.includes(key))
  ) {
    throw new ApiError(400, 'INVALID_SOCKET_PAYLOAD', 'The socket event payload is invalid.')
  }
}

function getMeetingId(payload) {
  if (typeof payload.meetingId !== 'string' || !MEETING_ID_PATTERN.test(payload.meetingId)) {
    throw new ApiError(400, 'INVALID_MEETING_ID', 'Meeting ID is invalid.')
  }
  return payload.meetingId
}

function registerSocketRequest(socket, eventName, handler) {
  socket.on(eventName, (payload, acknowledge) => {
    Promise.resolve()
      .then(() => handler(payload))
      .then((data) => {
        if (typeof acknowledge === 'function') acknowledge({ ok: true, data })
      })
      .catch((error) => {
        if (!(error instanceof ApiError)) {
          logger.error(`Socket event ${eventName} failed (${error?.name || 'Error'}).`)
        }
        const response = {
          ok: false,
          error: {
            code: error instanceof ApiError ? error.code : 'SOCKET_EVENT_FAILED',
            message:
              error instanceof ApiError
                ? error.message
                : 'The event could not be completed. Please try again.',
          },
        }
        if (typeof acknowledge === 'function') acknowledge(response)
        else socket.emit('socket-error', response.error)
      })
  })
}

function meetingRoom(meetingId) {
  return `meeting:${meetingId}`
}

function hostRoom(meetingId) {
  return `meeting:${meetingId}:hosts`
}

function waitingRoom(meetingId) {
  return `meeting:${meetingId}:waiting`
}

function participantRoom(participantId) {
  return `participant:${participantId}`
}

module.exports = {
  assertPayload,
  getMeetingId,
  hostRoom,
  meetingRoom,
  participantRoom,
  registerSocketRequest,
  waitingRoom,
}
