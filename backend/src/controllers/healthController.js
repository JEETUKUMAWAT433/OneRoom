const mongoose = require('mongoose')
const ApiError = require('../utils/ApiError')
const { sendSuccess } = require('../utils/apiResponse')

function getHealth(_request, response, next) {
  if (mongoose.connection.readyState !== 1) {
    return next(new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database connection is not available.'))
  }

  return sendSuccess(response, {
    status: 'ok',
    service: 'MeetSphere API',
    database: 'connected',
  })
}

module.exports = { getHealth }
