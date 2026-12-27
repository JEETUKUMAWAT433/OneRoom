const mongoose = require('mongoose')

const messageSchema = new mongoose.Schema({
  meetingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Meeting',
    required: true,
    index: true,
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true,
  },
  senderParticipantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Participant',
    required: true,
  },
  clientMessageId: {
    type: String,
    required: true,
    minlength: 16,
    maxlength: 100,
  },
  senderName: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 80,
  },
  message: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 1000,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
  },
})

messageSchema.index({ meetingId: 1, createdAt: 1, _id: 1 })
messageSchema.index(
  { meetingId: 1, senderParticipantId: 1, clientMessageId: 1 },
  { unique: true, partialFilterExpression: { clientMessageId: { $type: 'string' } } },
)

module.exports = mongoose.models.Message || mongoose.model('Message', messageSchema)
