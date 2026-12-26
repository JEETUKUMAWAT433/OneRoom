const { COOKIE_NAME } = require('../config/auth')
const { getAuthenticatedUser } = require('../services/authService')
const ApiError = require('../utils/ApiError')

async function authenticate(request, _response, next) {
  const token = request.signedCookies?.[COOKIE_NAME]
  if (token === false) {
    throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
  }
  if (typeof token !== 'string') {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required.')
  }

  request.user = await getAuthenticatedUser(token)
  return next()
}

module.exports = authenticate
