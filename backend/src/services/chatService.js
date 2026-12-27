const { Message } = require('../models')
const ApiError = require('../utils/ApiError')

function serializeMessage(message) {
  return {
    id: message._id.toString(),
    meetingId: message.meetingId.toString(),
    senderId: message.senderId?.toString() || null,
    senderName: message.senderName,
    message: message.message,
    createdAt: message.createdAt.toISOString(),
  }
}

async function getMeetingMessages(meetingId) {
  const messages = await Message.find({ meetingId }).sort({ createdAt: 1, _id: 1 }).lean()
  return messages.map(serializeMessage)
}

async function createMeetingMessage({ meeting, participant, message, clientMessageId }) {
  if (typeof message !== 'string') {
    throw new ApiError(400, 'INVALID_MESSAGE', 'Message must be text.')
  }
  const content = message.trim()
  if (!content || content.length > 1000) {
    throw new ApiError(400, 'INVALID_MESSAGE', 'Message must contain between 1 and 1000 characters.')
  }
  if (
    typeof clientMessageId !== 'string' ||
    !/^[A-Za-z0-9_-]{16,100}$/.test(clientMessageId)
  ) {
    throw new ApiError(400, 'INVALID_MESSAGE_ID', 'Message submission ID is invalid.')
  }

  const duplicate = await Message.findOne({
    meetingId: meeting._id,
    senderParticipantId: participant._id,
    clientMessageId,
  })
  if (duplicate) {
    if (duplicate.message !== content) {
      throw new ApiError(409, 'MESSAGE_ID_REUSED', 'This message submission ID was already used.')
    }
    return { message: serializeMessage(duplicate), duplicate: true }
  }

  let savedMessage
  try {
    savedMessage = await Message.create({
      meetingId: meeting._id,
      senderId: participant.userId || null,
      senderParticipantId: participant._id,
      clientMessageId,
      senderName: participant.displayName,
      message: content,
    })
  } catch (error) {
    if (error.code !== 11000) throw error
    const concurrentDuplicate = await Message.findOne({
      meetingId: meeting._id,
      senderParticipantId: participant._id,
      clientMessageId,
    })
    if (!concurrentDuplicate) throw error
    if (concurrentDuplicate.message !== content) {
      throw new ApiError(409, 'MESSAGE_ID_REUSED', 'This message submission ID was already used.')
    }
    return { message: serializeMessage(concurrentDuplicate), duplicate: true }
  }

  return { message: serializeMessage(savedMessage), duplicate: false }
}

module.exports = { createMeetingMessage, getMeetingMessages }
