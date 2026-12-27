const {
  COOKIE_NAME,
  getClearCookieOptions,
  getSessionCookieOptions,
} = require('../config/auth')
const {
  getUserNotifications,
  getMeetingParticipantAvatar,
  loginUser,
  markNotificationRead,
  registerUser,
  updateUserPreferences,
  updateUserProfile,
} = require('../services/authService')
const { sendSuccess } = require('../utils/apiResponse')

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    preferences: user.preferences,
  }
}

function setSessionCookie(response, token) {
  response.cookie(COOKIE_NAME, token, {
    ...getSessionCookieOptions(),
    signed: true,
  })
}

async function register(request, response) {
  const { user, token } = await registerUser(request.body)
  setSessionCookie(response, token)
  return sendSuccess(response, { user: serializeUser(user) }, 201)
}

async function login(request, response) {
  const { user, token } = await loginUser(request.body)
  setSessionCookie(response, token)
  return sendSuccess(response, { user: serializeUser(user) })
}

function logout(_request, response) {
  response.clearCookie(COOKIE_NAME, getClearCookieOptions())
  return sendSuccess(response, { message: 'Logged out successfully.' })
}

function getCurrentUser(request, response) {
  return sendSuccess(response, { user: serializeUser(request.user) })
}

async function updateProfile(request, response) {
  const user = await updateUserProfile(request.user._id, request.body)
  return sendSuccess(response, { user: serializeUser(user) })
}

async function updatePreferences(request, response) {
  const user = await updateUserPreferences(request.user._id, request.body)
  return sendSuccess(response, { user: serializeUser(user) })
}

async function notifications(request, response) {
  const items = await getUserNotifications(request.user._id)
  return sendSuccess(response, { notifications: items })
}

async function readNotification(request, response) {
  const notification = await markNotificationRead(request.user._id, request.params.notificationId)
  return sendSuccess(response, {
    notification: {
      id: notification._id.toString(),
      type: notification.type,
      title: notification.title,
      message: notification.message,
      meetingId: notification.meetingId,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    },
  })
}

async function meetingParticipantAvatar(request, response) {
  const { contentType, image } = await getMeetingParticipantAvatar(
    request.user._id,
    request.params.meetingId,
    request.params.userId,
  )
  response.set({
    'Cache-Control': 'private, max-age=300',
    'Content-Length': image.length,
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  })
  return response.status(200).send(image)
}

module.exports = {
  getCurrentUser,
  login,
  logout,
  meetingParticipantAvatar,
  notifications,
  readNotification,
  register,
  updatePreferences,
  updateProfile,
}
