const cookieParser = require('cookie-parser')
const { Server } = require('socket.io')
const { COOKIE_NAME } = require('../config/auth')
const corsOptions = require('../config/cors')
const env = require('../config/env')
const { Meeting } = require('../models')
const { getAuthenticatedUser } = require('../services/authService')
const { findParticipantForToken } = require('../services/meetingService')
const ApiError = require('../utils/ApiError')
const logger = require('../utils/logger')
const registerChatSocket = require('./chatSocket')
const { clearDisconnectCleanup, registerMeetingSocket } = require('./meetingSocket')

const parseCookies = cookieParser(env.cookieSecret || undefined)
const MEETING_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

function parseSignedCookies(request) {
  return new Promise((resolve, reject) => {
    parseCookies(request, {}, (error) => {
      if (error) reject(error)
      else resolve(request.signedCookies || {})
    })
  })
}

function toSocketAuthError(error) {
  const response = new Error(
    error instanceof ApiError ? error.message : 'Socket authentication failed.',
  )
  response.data = {
    code: error instanceof ApiError ? error.code : 'SOCKET_AUTHENTICATION_FAILED',
  }
  return response
}

async function authenticateSocket(socket, next) {
  socket.data.user = null
  delete socket.data.meetingAccess
  try {
    const signedCookies = await parseSignedCookies(socket.request)
    const sessionToken = signedCookies[COOKIE_NAME]
    let user = null
    if (sessionToken === false) {
      throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
    }
    if (typeof sessionToken === 'string') user = await getAuthenticatedUser(sessionToken)

    const auth = socket.handshake.auth || {}
    const { meetingId, meetingAccessToken } = auth
    let participant = null
    if (meetingAccessToken !== undefined) {
      if (
        typeof meetingId !== 'string' ||
        !MEETING_ID_PATTERN.test(meetingId) ||
        typeof meetingAccessToken !== 'string' ||
        !meetingAccessToken
      ) {
        throw new ApiError(401, 'MEETING_ACCESS_REQUIRED', 'Meeting access is invalid.')
      }
      const meeting = await Meeting.findOne({ meetingId })
      if (!meeting) throw new ApiError(404, 'MEETING_NOT_FOUND', 'Meeting was not found.')
      participant = await findParticipantForToken(meeting, meetingAccessToken)
      if (participant.admissionStatus === 'denied') {
        throw new ApiError(403, 'WAITING_ROOM_DENIED', 'The host did not admit you to this meeting.')
      }
      socket.data.meetingAccess = { meetingId, token: meetingAccessToken }
    }

    if (!user && !participant) {
      throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required.')
    }
    socket.data.user = user
      ? { id: user._id.toString(), name: user.name }
      : null
    next()
  } catch (error) {
    next(toSocketAuthError(error))
  }
}

function configureSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: corsOptions,
    maxHttpBufferSize: 64 * 1024,
    allowRequest: (request, callback) => {
      const origin = request.headers.origin
      callback(null, !origin || origin === env.clientUrl)
    },
    connectionStateRecovery: {
      maxDisconnectionDuration: 120_000,
      skipMiddlewares: false,
    },
  })
  io.use(authenticateSocket)
  io.on('connection', (socket) => {
    registerMeetingSocket(io, socket)
    registerChatSocket(io, socket)
    logger.info('Authenticated Socket.IO client connected.')
  })

  httpServer.once('close', clearDisconnectCleanup)

  return io
}

module.exports = { authenticateSocket, configureSocketServer }
