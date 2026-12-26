const mongoose = require('mongoose')
const ApiError = require('../utils/ApiError')
const { sendFailure } = require('../utils/apiResponse')
const logger = require('../utils/logger')

function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error)
  }

  let statusCode = error.statusCode || error.status || 500
  let code = error.code || 'INTERNAL_SERVER_ERROR'
  let message = error.message
  let details = error.details

  if (error.type === 'entity.parse.failed') {
    statusCode = 400
    code = 'INVALID_JSON'
    message = 'Request body contains invalid JSON.'
    details = undefined
  } else if (error.type === 'entity.too.large') {
    statusCode = 413
    code = 'PAYLOAD_TOO_LARGE'
    message = 'Request body exceeds the allowed size.'
    details = undefined
  } else if (error.code === 11000) {
    statusCode = 409
    code = 'DUPLICATE_RESOURCE'
    message = 'A record with this value already exists.'
    details = undefined
  } else if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    statusCode = 400
    code = 'VALIDATION_ERROR'
    message = 'Request data is invalid.'
    details = undefined
  } else if (!(error instanceof ApiError)) {
    statusCode = statusCode >= 400 && statusCode < 500 ? statusCode : 500
    code = statusCode === 404 ? 'NOT_FOUND' : statusCode === 400 ? 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR'
    message = statusCode < 500 ? message : 'An unexpected error occurred.'
    details = undefined
  }

  if (statusCode >= 500) {
    logger.error(`${request.method} ${request.path} failed with ${error.name || 'Error'}.`)
  }

  return sendFailure(response, statusCode, code, message || 'An unexpected error occurred.', details)
}

module.exports = errorHandler
