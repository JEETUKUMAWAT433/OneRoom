const mongoose = require('mongoose')

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: ['meeting-invitation', 'upcoming-meeting', 'waiting-room', 'meeting-event'],
    required: true,
  },
  title: {
    type: String,
    required: true,
    maxlength: 120,
  },
  message: {
    type: String,
    required: true,
    maxlength: 300,
  },
  meetingId: {
    type: String,
    default: '',
    maxlength: 64,
  },
  readAt: {
    type: Date,
    default: null,
  },
  dedupeKey: {
    type: String,
    default: undefined,
    unique: true,
    sparse: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
})

notificationSchema.index({ userId: 1, createdAt: -1 })

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
