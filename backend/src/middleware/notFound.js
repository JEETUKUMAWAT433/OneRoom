const ApiError = require('../utils/ApiError')

function notFound(_request, _response, next) {
  next(new ApiError(404, 'NOT_FOUND', 'The requested endpoint was not found.'))
}

module.exports = notFound
