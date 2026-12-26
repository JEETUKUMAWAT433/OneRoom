const { validationResult } = require('express-validator')
const ApiError = require('../utils/ApiError')

function validateRequest(request, _response, next) {
  const errors = validationResult(request)
    .array({ onlyFirstError: true })
    .map((error) => ({
      field:
        error.type === 'unknown_fields'
          ? error.fields.map((field) => field.path).join(', ')
          : error.path,
      location: error.location || error.fields?.[0]?.location,
      message: error.msg,
    }))

  if (errors.length > 0) {
    return next(new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed.', errors))
  }

  return next()
}

module.exports = validateRequest
