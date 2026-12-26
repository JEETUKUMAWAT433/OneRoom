const authenticate = require('./authMiddleware')
const { COOKIE_NAME } = require('../config/auth')

async function optionalAuthenticate(request, response, next) {
  const token = request.signedCookies?.[COOKIE_NAME]
  if (token === undefined) return next()
  return authenticate(request, response, next)
}

module.exports = optionalAuthenticate
