const env = require('./env')

const COOKIE_NAME = 'OneRoom_session'
const JWT_ISSUER = 'OneRoom-api'
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
const SESSION_COOKIE_MAX_AGE = SESSION_TTL_SECONDS * 1000

function validateAuthSecrets() {
  if (
    !env.jwtSecret.trim() ||
    !env.cookieSecret.trim() ||
    Buffer.byteLength(env.jwtSecret, 'utf8') < 32 ||
    Buffer.byteLength(env.cookieSecret, 'utf8') < 32
  ) {
    const error = new Error('JWT_SECRET and COOKIE_SECRET must each contain at least 32 bytes.')
    error.code = 'AUTH_CONFIGURATION_INVALID'
    throw error
  }
}

function getSessionCookieOptions(nodeEnv = env.nodeEnv) {
  return {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: nodeEnv === 'production' ? 'none' : 'lax',
    path: '/',
    signed: true,
    maxAge: SESSION_COOKIE_MAX_AGE,
  }
}

function getClearCookieOptions(nodeEnv = env.nodeEnv) {
  const { maxAge: _maxAge, ...options } = getSessionCookieOptions(nodeEnv)
  return options
}

module.exports = {
  COOKIE_NAME,
  JWT_ISSUER,
  SESSION_TTL_SECONDS,
  getClearCookieOptions,
  getSessionCookieOptions,
  validateAuthSecrets,
}
