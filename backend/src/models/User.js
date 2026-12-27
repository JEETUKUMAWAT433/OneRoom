const mongoose = require('mongoose')
const { comparePassword, hashPassword } = require('../services/passwordService')

function removeSensitiveFields(_document, result) {
  delete result.password
  delete result.__v
  return result
}

const userPreferencesSchema = new mongoose.Schema(
  {
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light',
    },
    devices: {
      audioDeviceId: { type: String, maxlength: 512, default: '' },
      videoDeviceId: { type: String, maxlength: 512, default: '' },
    },
    notifications: {
      upcomingMeetings: { type: Boolean, default: true },
      meetingInvitations: { type: Boolean, default: true },
      waitingRoom: { type: Boolean, default: true },
      meetingEvents: { type: Boolean, default: true },
    },
    privacy: {
      allowMeetingInvitations: { type: Boolean, default: true },
      shareProfilePicture: { type: Boolean, default: true },
    },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      unique: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      maxlength: 72,
      select: false,
    },
    avatar: {
      type: String,
      trim: true,
      maxlength: 700_000,
      default: '',
      validate: {
        validator(value) {
          if (!value) return true
          if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
            return true
          }
          try {
            return ['http:', 'https:'].includes(new URL(value).protocol)
          } catch {
            return false
          }
        },
        message: 'Avatar must be a valid HTTP or HTTPS URL.',
      },
    },
    preferences: {
      type: userPreferencesSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    toJSON: { transform: removeSensitiveFields },
    toObject: { transform: removeSensitiveFields },
  },
)

userSchema.pre('save', async function hashModifiedPassword() {
  if (this.isModified('password')) {
    this.password = await hashPassword(this.password)
  }
})

userSchema.pre('insertMany', async function hashInsertedPasswords(documents) {
  await Promise.all(
    documents.map(async (document) => {
      if (
        typeof document.password !== 'string' ||
        document.password.length < 8 ||
        Buffer.byteLength(document.password, 'utf8') > 72
      ) {
        throw new TypeError('Password must be at least 8 characters and no more than 72 UTF-8 bytes.')
      }
      document.password = await hashPassword(document.password)
    }),
  )
})

function containsPassword(update) {
  if (!update || typeof update !== 'object') return false
  if (Object.prototype.hasOwnProperty.call(update, 'password')) return true
  return Object.values(update).some(
    (value) =>
      value &&
      typeof value === 'object' &&
      Object.prototype.hasOwnProperty.call(value, 'password'),
  )
}

for (const method of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace']) {
  userSchema.pre(method, function preventPlaintextPasswordUpdate() {
    if (containsPassword(this.getUpdate())) {
      throw new Error('Password changes must be made on a User document and saved.')
    }
  })
}

userSchema.methods.comparePassword = function compareUserPassword(password) {
  return comparePassword(password, this.password)
}

module.exports = mongoose.models.User || mongoose.model('User', userSchema)
