const {
  COOKIE_NAME,
  getClearCookieOptions,
  getSessionCookieOptions,
} = require('../config/auth')
const { loginUser, registerUser } = require('../services/authService')
const { sendSuccess } = require('../utils/apiResponse')

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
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

module.exports = { getCurrentUser, login, logout, register }
