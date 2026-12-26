const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const env = require('../config/env')
const { JWT_ISSUER, SESSION_TTL_SECONDS } = require('../config/auth')
const ApiError = require('../utils/ApiError')
const { User } = require('../models')

function createSessionToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    subject: userId.toString(),
    issuer: JWT_ISSUER,
    expiresIn: SESSION_TTL_SECONDS,
  })
}

async function getAuthenticatedUser(token) {
  let payload
  try {
    payload = jwt.verify(token, env.jwtSecret, { issuer: JWT_ISSUER })
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'Your session has expired. Please log in again.')
    }
    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
    }
    throw error
  }

  if (typeof payload === 'string' || !mongoose.isValidObjectId(payload.sub)) {
    throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
  }

  const user = await getUserById(payload.sub)
  if (!user) throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
  return user
}

async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase()
  if (await User.exists({ email: normalizedEmail })) {
    throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
  }

  const user = new User({ name, email: normalizedEmail, password })
  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
    }
    throw error
  }

  return { user, token: createSessionToken(user._id) }
}

async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase()
  const user = await User.findOne({ email: normalizedEmail }).select('+password')
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }

  return { user, token: createSessionToken(user._id) }
}

async function getUserById(userId) {
  if (!mongoose.isValidObjectId(userId)) return null
  return User.findById(userId)
}

module.exports = { getAuthenticatedUser, getUserById, loginUser, registerUser }
