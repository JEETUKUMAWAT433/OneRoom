const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const env = require('../config/env')
const { JWT_ISSUER, SESSION_TTL_SECONDS } = require('../config/auth')
const ApiError = require('../utils/ApiError')
const { User } = require('../models')
const { Notification, Meeting, Participant } = require('../models')

function createSessionToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    subject: userId.toString(),
    issuer: JWT_ISSUER,
    expiresIn: SESSION_TTL_SECONDS,
  })
}

async function getAuthenticatedUser(token) {
  let payload
  try {
    payload = jwt.verify(token, env.jwtSecret, { issuer: JWT_ISSUER })
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'Your session has expired. Please log in again.')
    }
    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
    }
    throw error
  }

  if (typeof payload === 'string' || !mongoose.isValidObjectId(payload.sub)) {
    throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
  }

  const user = await getUserById(payload.sub)
  if (!user) throw new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid.')
  return user
}

async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase()
  if (await User.exists({ email: normalizedEmail })) {
    throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
  }

  const user = new User({ name, email: normalizedEmail, password })
  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
    }
    throw error
  }

  return { user, token: createSessionToken(user._id) }
}

async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase()
  const user = await User.findOne({ email: normalizedEmail }).select('+password')
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }

  return { user, token: createSessionToken(user._id) }
}

async function getUserById(userId) {
  if (!mongoose.isValidObjectId(userId)) return null
  return User.findById(userId)
}

async function updateUserProfile(userId, { name, email, avatar, currentPassword }) {
  const user = await User.findById(userId).select('+password')
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User account was not found.')

  if (name !== undefined) user.name = name.trim()
  if (email !== undefined) {
    const normalizedEmail = email.trim().toLowerCase()
    if (normalizedEmail !== user.email && !(await user.comparePassword(currentPassword || ''))) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Enter your current password to change your email address.')
    }
    if (await User.exists({ email: normalizedEmail, _id: { $ne: user._id } })) {
      throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
    }
    user.email = normalizedEmail
  }
  if (avatar !== undefined) {
    if (avatar === '' || avatar === null) {
      user.avatar = ''
    } else {
      const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(avatar)
      if (!match) {
        throw new ApiError(400, 'INVALID_PROFILE_IMAGE', 'Upload a JPEG, PNG, or WebP profile image.')
      }
      const image = Buffer.from(match[2], 'base64')
      if (
        image.length === 0 ||
        image.length > 512 * 1024 ||
        image.toString('base64') !== match[2] ||
        !hasImageSignature(match[1], image)
      ) {
        throw new ApiError(
          400,
          'INVALID_PROFILE_IMAGE',
          'The profile image is invalid or exceeds the 512 KB limit.',
        )
      }
      user.avatar = avatar
    }
  }

  await user.save()
  return user
}

function hasImageSignature(type, image) {
  if (type === 'jpeg') return image.length > 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff
  if (type === 'png') {
    return image.length > 8 &&
      image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  }
  return image.length > 12 &&
    image.toString('ascii', 0, 4) === 'RIFF' &&
    image.toString('ascii', 8, 12) === 'WEBP'
}

async function updateUserPreferences(userId, updates) {
  const user = await User.findById(userId)
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User account was not found.')
  for (const section of ['devices', 'notifications', 'privacy']) {
    if (updates[section]) {
      user.preferences[section] = {
        ...user.preferences[section]?.toObject?.(),
        ...updates[section],
      }
    }
  }
  if (updates.theme !== undefined) user.preferences.theme = updates.theme
  await user.save()
  return user
}

async function getUserNotifications(userId) {
  const user = await User.findById(userId).select('preferences')
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User account was not found.')

  if (user.preferences.notifications.upcomingMeetings) {
    await getUpcomingMeetingNotifications(userId)
  }
  const storedNotifications = await Notification.find({ userId }).sort({ createdAt: -1 }).limit(30).lean()
  return [
    ...storedNotifications.map((notification) => ({
      id: notification._id.toString(),
      type: notification.type,
      title: notification.title,
      message: notification.message,
      meetingId: notification.meetingId,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    })),
  ]
    .filter((notification) =>
      (notification.type !== 'meeting-invitation' ||
        user.preferences.notifications.meetingInvitations !== false) &&
      (notification.type !== 'upcoming-meeting' ||
        user.preferences.notifications.upcomingMeetings !== false),
    )
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
    .slice(0, 30)
}

async function getMeetingParticipantAvatar(viewerId, meetingId, targetUserId) {
  const meeting = await Meeting.findOne({ meetingId }).select('_id hostId')
  if (!meeting) throw new ApiError(404, 'PROFILE_IMAGE_NOT_FOUND', 'Profile image was not found.')

  const viewerIsHost = meeting.hostId.equals(viewerId)
  const viewerParticipant = viewerIsHost
    ? null
    : await Participant.exists({
      meetingId: meeting._id,
      userId: viewerId,
      admissionStatus: 'admitted',
      joinedAt: { $ne: null },
    })
  if (!viewerIsHost && !viewerParticipant) {
    throw new ApiError(404, 'PROFILE_IMAGE_NOT_FOUND', 'Profile image was not found.')
  }

  const targetIsHost = meeting.hostId.equals(targetUserId)
  const targetParticipant = targetIsHost
    ? null
    : await Participant.exists({
      meetingId: meeting._id,
      userId: targetUserId,
      admissionStatus: 'admitted',
      joinedAt: { $ne: null },
    })
  if (!targetIsHost && !targetParticipant) {
    throw new ApiError(404, 'PROFILE_IMAGE_NOT_FOUND', 'Profile image was not found.')
  }

  const target = await User.findById(targetUserId).select('avatar preferences.privacy.shareProfilePicture')
  if (
    !target ||
    target.preferences.privacy.shareProfilePicture === false ||
    !target.avatar.startsWith('data:image/')
  ) {
    throw new ApiError(404, 'PROFILE_IMAGE_NOT_FOUND', 'Profile image was not found.')
  }
  const [, contentType, encoded] = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(target.avatar) || []
  if (!contentType || !encoded) {
    throw new ApiError(404, 'PROFILE_IMAGE_NOT_FOUND', 'Profile image was not found.')
  }
  return { contentType, image: Buffer.from(encoded, 'base64') }
}

async function getUpcomingMeetingNotifications(userId) {
  const now = new Date()
  const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000)
  const participantMeetingIds = await Participant.distinct('meetingId', { userId })
  const meetingInvitations = await Notification.find({
    userId,
    type: 'meeting-invitation',
    meetingId: { $ne: '' },
  }).distinct('meetingId')
  const meetings = await Meeting.find({
    status: 'scheduled',
    scheduledAt: { $gte: now, $lte: soon },
    $or: [
      { hostId: userId },
      { _id: { $in: participantMeetingIds } },
      { meetingId: { $in: meetingInvitations } },
    ],
  }).select('meetingId title scheduledAt timeZone')

  await Promise.all(meetings.map((meeting) => createUserNotification(userId, {
    type: 'upcoming-meeting',
    title: 'Meeting coming up',
    message: `${meeting.title} starts ${new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: meeting.timeZone || 'UTC',
    }).format(meeting.scheduledAt)}.`,
    meetingId: meeting.meetingId,
    dedupeKey: `upcoming:${meeting._id}:${meeting.scheduledAt.getTime()}`,
  })))
}

async function markNotificationRead(userId, notificationId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { readAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!notification) {
    throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification was not found.')
  }
  return notification
}

async function createUserNotification(userId, { type, title, message, meetingId, dedupeKey }) {
  if (!userId) return null
  const user = await User.findById(userId).select('preferences.notifications')
  if (!user) return null
  const preferenceKey = {
    'meeting-invitation': 'meetingInvitations',
    'upcoming-meeting': 'upcomingMeetings',
    'waiting-room': 'waitingRoom',
    'meeting-event': 'meetingEvents',
  }[type]
  if (preferenceKey && user.preferences.notifications[preferenceKey] === false) return null

  const notification = new Notification({
    userId,
    type,
    title,
    message,
    meetingId,
    dedupeKey,
  })
  try {
    await notification.save()
    return notification
  } catch (error) {
    if (error.code === 11000 && dedupeKey) {
      return Notification.findOne({ dedupeKey })
    }
    throw error
  }
}

module.exports = {
  createUserNotification,
  getAuthenticatedUser,
  getUserById,
  getMeetingParticipantAvatar,
  getUserNotifications,
  loginUser,
  markNotificationRead,
  registerUser,
  updateUserPreferences,
  updateUserProfile,
}
