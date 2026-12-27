const crypto = require('crypto')
const mongoose = require('mongoose')

function removeSensitiveFields(_document, result) {
  delete result.passwordHash
  delete result.__v
  return result
}

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    meetingId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      default: () => crypto.randomBytes(32).toString('base64url'),
      minlength: 16,
      maxlength: 64,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    passwordHash: {
      type: String,
      select: false,
      maxlength: 60,
      match: /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/,
    },
    scheduledAt: {
      type: Date,
      default: null,
    },
    timeZone: {
      type: String,
      required: true,
      default: 'UTC',
      maxlength: 100,
    },
    duration: {
      type: Number,
      min: 1,
      max: 1440,
      default: 60,
      validate: {
        validator: Number.isInteger,
        message: 'Duration must be a whole number of minutes.',
      },
    },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'ended', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    waitingRoomEnabled: {
      type: Boolean,
      default: false,
    },
    guestAccessEnabled: {
      type: Boolean,
      default: false,
    },
    locked: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    toJSON: { transform: removeSensitiveFields },
    toObject: { transform: removeSensitiveFields },
  },
)

meetingSchema.index({ hostId: 1, scheduledAt: -1 })

module.exports = mongoose.models.Meeting || mongoose.model('Meeting', meetingSchema)
