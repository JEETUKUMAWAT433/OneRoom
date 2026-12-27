const ApiError = require('../utils/ApiError')
const { sendSuccess } = require('../utils/apiResponse')
const { getMeetingForAccess } = require('../services/meetingService')
const { getMeetingMessages } = require('../services/chatService')

async function listMeetingMessages(request, response) {
  const { meeting } = await getMeetingForAccess(request.params.meetingId, {
    user: request.user,
    accessToken: request.get('x-meeting-access-token'),
  })
  if (meeting.status !== 'active') {
    throw new ApiError(409, 'MEETING_NOT_ACTIVE', 'Chat history is only available for an active meeting.')
  }
  const messages = await getMeetingMessages(meeting._id)
  return sendSuccess(response, { messages })
}

module.exports = { listMeetingMessages }
