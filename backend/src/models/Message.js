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
    maxlength: 4000,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
  },
})

messageSchema.index({ meetingId: 1, createdAt: 1 })

module.exports = mongoose.models.Message || mongoose.model('Message', messageSchema)
