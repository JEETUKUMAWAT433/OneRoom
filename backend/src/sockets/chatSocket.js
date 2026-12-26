const { Message } = require('../models')
const ApiError = require('../utils/ApiError')
const { assertPayload, getMeetingId, meetingRoom, registerSocketRequest } = require('./socketUtils')
const { getJoinedMeetingMember } = require('./meetingSocket')

function registerChatSocket(io, socket) {
  registerSocketRequest(socket, 'send-message', async (payload) => {
    assertPayload(payload, ['meetingId', 'message'])
    const id = getMeetingId(payload)
    const { meeting, participant } = await getJoinedMeetingMember(socket, id, { requireActive: true })
    if (typeof payload.message !== 'string') {
      throw new ApiError(400, 'INVALID_MESSAGE', 'Message must be text.')
    }
    const message = payload.message.trim()
    if (!message || message.length > 1000) {
      throw new ApiError(400, 'INVALID_MESSAGE', 'Message must contain between 1 and 1000 characters.')
    }

    const savedMessage = await Message.create({
      meetingId: meeting._id,
      senderId: participant.userId || null,
      senderName: participant.displayName,
      message,
    })
    const response = {
      id: savedMessage._id.toString(),
      meetingId: id,
      senderId: savedMessage.senderId?.toString() || null,
      senderName: savedMessage.senderName,
      message: savedMessage.message,
      createdAt: savedMessage.createdAt,
    }
    io.to(meetingRoom(id)).emit('receive-message', response)
    return response
  })
}

module.exports = registerChatSocket
