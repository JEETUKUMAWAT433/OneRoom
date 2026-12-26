function sendSuccess(response, data, statusCode = 200) {
  return response.status(statusCode).json({
    success: true,
    data,
  })
}

function sendFailure(response, statusCode, code, message, details) {
  return response.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  })
}

module.exports = { sendSuccess, sendFailure }
