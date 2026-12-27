const { assertPayload, getMeetingId, meetingRoom, registerSocketRequest } = require('./socketUtils')
const { getJoinedMeetingMember } = require('./meetingSocket')
const { createMeetingMessage } = require('../services/chatService')

function registerChatSocket(io, socket) {
  registerSocketRequest(socket, 'send-message', async (payload) => {
    assertPayload(payload, ['meetingId', 'message', 'clientMessageId'])
    const id = getMeetingId(payload)
    const { meeting, participant } = await getJoinedMeetingMember(socket, id, { requireActive: true })
    const result = await createMeetingMessage({
      meeting,
      participant,
      message: payload.message,
      clientMessageId: payload.clientMessageId,
    })
    if (!result.duplicate) io.to(meetingRoom(id)).emit('receive-message', result.message)
    return result.message
  })
}

module.exports = registerChatSocket
