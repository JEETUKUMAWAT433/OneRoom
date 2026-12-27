const mongoose = require('mongoose')

const participantSchema = new mongoose.Schema({
  meetingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Meeting',
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true,
  },
  displayName: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 80,
  },
  role: {
    type: String,
    enum: ['host', 'moderator', 'participant'],
    default: 'participant',
    required: true,
  },
  admissionStatus: {
    type: String,
    enum: ['pending', 'admitted', 'denied'],
    default: 'pending',
    required: true,
    index: true,
  },
  requestedAt: {
    type: Date,
    default: Date.now,
    required: true,
  },
  joinedAt: {
    type: Date,
    default: null,
  },
  leftAt: {
    type: Date,
    default: null,
    validate: {
      validator(value) {
        return !value || !this.joinedAt || value >= this.joinedAt
      },
      message: 'leftAt cannot be earlier than joinedAt.',
    },
  },
  removedAt: {
    type: Date,
    default: null,
  },
  connectionStatus: {
    type: String,
    enum: ['waiting', 'connected', 'disconnected'],
    default: 'waiting',
    required: true,
  },
  accessTokenHash: {
    type: String,
    select: false,
  },
  accessTokenExpiresAt: {
    type: Date,
    select: false,
  },
})

participantSchema.index({ meetingId: 1, joinedAt: -1 })
participantSchema.index(
  { meetingId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: 'objectId' } } },
)

module.exports = mongoose.models.Participant || mongoose.model('Participant', participantSchema)
