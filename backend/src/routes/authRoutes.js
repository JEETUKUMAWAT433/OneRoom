const express = require('express')
const { body, checkExact, param } = require('express-validator')
const authController = require('../controllers/authController')
const authenticate = require('../middleware/authMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()

const registrationValidation = [
  body('name')
    .isString()
    .withMessage('Full name is required.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters.'),
  body('email')
    .isString()
    .withMessage('A valid email address is required.')
    .bail()
    .trim()
    .isEmail()
    .withMessage('A valid email address is required.'),
  body('password')
    .isString()
    .withMessage('Password is required.')
    .bail()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters.')
    .bail()
    .isByteLength({ max: 72 })
    .withMessage('Password must not exceed 72 UTF-8 bytes.'),
  body('confirmPassword')
    .isString()
    .withMessage('Please confirm your password.')
    .bail()
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Passwords do not match.'),
]

const loginValidation = [
  body('email')
    .isString()
    .withMessage('A valid email address is required.')
    .bail()
    .trim()
    .isEmail()
    .withMessage('A valid email address is required.'),
  body('password')
    .isString()
    .withMessage('Password is required.')
    .bail()
    .notEmpty()
    .withMessage('Password is required.')
    .bail()
    .isByteLength({ max: 72 })
    .withMessage('Password must not exceed 72 UTF-8 bytes.'),
]

const profileValidation = [
  body().custom((value) => value && Object.keys(value).length > 0)
    .withMessage('Provide at least one profile field to update.'),
  body('name')
    .optional()
    .isString()
    .withMessage('Full name must be text.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters.'),
  body('email')
    .optional()
    .isString()
    .withMessage('Email address must be text.')
    .bail()
    .trim()
    .isEmail()
    .withMessage('Enter a valid email address.')
    .bail()
    .isLength({ max: 254 })
    .withMessage('Email address is too long.'),
  body('avatar')
    .optional({ nullable: true })
    .isString()
    .withMessage('Profile image must be an image upload.')
    .bail()
    .isLength({ max: 700_000 })
    .withMessage('Profile image must not exceed 512 KB.'),
  body('currentPassword')
    .optional()
    .isString()
    .withMessage('Current password must be text.')
    .bail()
    .isByteLength({ max: 72 })
    .withMessage('Current password is too long.'),
]

const preferenceValidation = [
  body('theme').optional().isIn(['light', 'dark']).withMessage('Theme must be light or dark.'),
  body('devices')
    .optional()
    .isObject({ strict: true })
    .withMessage('Device preferences must be an object.')
    .bail()
    .custom((devices) => Object.keys(devices).every((key) => ['audioDeviceId', 'videoDeviceId'].includes(key)))
    .withMessage('Device preferences contain an unsupported field.'),
  body('devices.audioDeviceId')
    .optional()
    .isString()
    .withMessage('Microphone device ID must be text.')
    .bail()
    .isLength({ max: 512 })
    .withMessage('Microphone device ID is too long.'),
  body('devices.videoDeviceId')
    .optional()
    .isString()
    .withMessage('Camera device ID must be text.')
    .bail()
    .isLength({ max: 512 })
    .withMessage('Camera device ID is too long.'),
  body('notifications')
    .optional()
    .isObject({ strict: true })
    .withMessage('Notification preferences must be an object.')
    .bail()
    .custom((options) => Object.keys(options).every((key) =>
      ['upcomingMeetings', 'meetingInvitations', 'waitingRoom', 'meetingEvents'].includes(key),
    ))
    .withMessage('Notification preferences contain an unsupported field.'),
  ...['upcomingMeetings', 'meetingInvitations', 'waitingRoom', 'meetingEvents'].map((key) =>
    body(`notifications.${key}`)
      .optional()
      .isBoolean({ strict: true })
      .withMessage('Notification preferences must be true or false.'),
  ),
  body('privacy')
    .optional()
    .isObject({ strict: true })
    .withMessage('Privacy preferences must be an object.')
    .bail()
    .custom((options) => Object.keys(options).every((key) =>
      ['allowMeetingInvitations', 'shareProfilePicture'].includes(key),
    ))
    .withMessage('Privacy preferences contain an unsupported field.'),
  ...['allowMeetingInvitations', 'shareProfilePicture'].map((key) =>
    body(`privacy.${key}`)
      .optional()
      .isBoolean({ strict: true })
      .withMessage('Privacy preferences must be true or false.'),
  ),
]

router.post('/register', registrationValidation, validateRequest, authController.register)
router.post('/login', loginValidation, validateRequest, authController.login)
router.post('/logout', authController.logout)
router.get('/me', authenticate, authController.getCurrentUser)
router.patch(
  '/profile',
  authenticate,
  profileValidation,
  checkExact(undefined, { locations: ['body'] }),
  validateRequest,
  authController.updateProfile,
)
router.put(
  '/settings',
  authenticate,
  preferenceValidation,
  checkExact(undefined, { locations: ['body'] }),
  validateRequest,
  authController.updatePreferences,
)
router.get('/notifications', authenticate, authController.notifications)
router.get(
  '/meetings/:meetingId/participants/:userId/avatar',
  authenticate,
  param('meetingId').matches(/^[A-Za-z0-9_-]{16,64}$/).withMessage('Meeting ID is invalid.'),
  param('userId').isMongoId().withMessage('User ID is invalid.'),
  validateRequest,
  authController.meetingParticipantAvatar,
)
router.patch(
  '/notifications/:notificationId/read',
  authenticate,
  param('notificationId').isMongoId().withMessage('Notification ID is invalid.'),
  validateRequest,
  authController.readNotification,
)

module.exports = router
