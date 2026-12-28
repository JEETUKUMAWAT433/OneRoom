const env = require('../config/env')
const ApiError = require('../utils/ApiError')

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS'])

function originGuard(request, _response, next) {
  const origin = request.get('origin')
  if (!safeMethods.has(request.method) && origin && origin !== env.clientUrl) {
    throw new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'This request origin is not allowed.')
  }
  return next()
}

module.exports = originGuard
