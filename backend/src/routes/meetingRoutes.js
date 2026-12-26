const express = require('express')
const { body, checkExact, param } = require('express-validator')
const meetingController = require('../controllers/meetingController')
const authenticate = require('../middleware/authMiddleware')
const optionalAuthenticate = require('../middleware/optionalAuthMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()

const createMeetingValidation = [
  body('title')
    .isString()
    .withMessage('Meeting title is required.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Meeting title must be between 2 and 120 characters.'),
  body('description')
    .optional({ values: 'undefined' })
    .isString()
    .withMessage('Meeting description must be text.')
    .bail()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Meeting description must not exceed 2000 characters.'),
  body('password')
    .optional({ values: 'undefined' })
    .isString()
    .withMessage('Meeting password must be text.')
    .bail()
    .isLength({ min: 8 })
    .withMessage('Meeting password must be at least 8 characters.')
    .bail()
    .isByteLength({ max: 72 })
    .withMessage('Meeting password must not exceed 72 UTF-8 bytes.'),
  body('waitingRoomEnabled')
    .isBoolean({ strict: true })
    .withMessage('Waiting-room setting must be true or false.'),
  body('guestAccessEnabled')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('Guest-access setting must be true or false.'),
  body('scheduledAt')
    .optional({ values: 'undefined' })
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('Scheduled time must be a valid ISO 8601 date.')
    .bail()
    .custom((value) => new Date(value).getTime() > Date.now())
    .withMessage('Scheduled time must be in the future.'),
]

const meetingIdValidation = [
  param('meetingId')
    .matches(/^[A-Za-z0-9_-]{16,64}$/)
    .withMessage('Meeting ID is invalid.'),
]

const joinValidation = [
  body('displayName')
    .optional({ values: 'undefined' })
    .isString()
    .withMessage('Display name must be text.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage('Display name must be between 1 and 80 characters.'),
  body('password')
    .optional({ values: 'undefined' })
    .isString()
    .withMessage('Meeting password must be text.')
    .bail()
    .isByteLength({ min: 8, max: 72 })
    .withMessage('Meeting password must be between 8 and 72 UTF-8 bytes.'),
]

const participantIdValidation = [
  param('participantId').isMongoId().withMessage('Participant ID is invalid.'),
]

router.post(
  '/',
  authenticate,
  createMeetingValidation,
  checkExact(undefined, { locations: ['body'] }),
  validateRequest,
  meetingController.create,
)
router.post(
  '/:meetingId/join',
  optionalAuthenticate,
  meetingIdValidation,
  joinValidation,
  checkExact(undefined, { locations: ['body'] }),
  validateRequest,
  meetingController.join,
)
router.get(
  '/:meetingId/join-status',
  meetingIdValidation,
  validateRequest,
  meetingController.joinStatus,
)
router.post(
  '/:meetingId/livekit-token',
  optionalAuthenticate,
  meetingIdValidation,
  validateRequest,
  meetingController.livekitToken,
)
router.get(
  '/:meetingId/waiting-participants',
  authenticate,
  meetingIdValidation,
  validateRequest,
  meetingController.waitingParticipants,
)
router.post(
  '/:meetingId/participants/:participantId/admit',
  authenticate,
  meetingIdValidation,
  participantIdValidation,
  validateRequest,
  meetingController.admitParticipant,
)
router.post(
  '/:meetingId/participants/:participantId/deny',
  authenticate,
  meetingIdValidation,
  participantIdValidation,
  validateRequest,
  meetingController.denyParticipant,
)
router.get(
  '/:meetingId',
  optionalAuthenticate,
  meetingIdValidation,
  validateRequest,
  meetingController.get,
)
router.post(
  '/:meetingId/start',
  authenticate,
  meetingIdValidation,
  validateRequest,
  meetingController.start,
)

module.exports = router
