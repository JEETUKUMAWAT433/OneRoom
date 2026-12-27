const express = require('express')
const { body, checkExact, param, query } = require('express-validator')
const meetingController = require('../controllers/meetingController')
const messageController = require('../controllers/messageController')
const authenticate = require('../middleware/authMiddleware')
const optionalAuthenticate = require('../middleware/optionalAuthMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()

function timeZoneValidation(field, optional = false) {
  const validation = body(field)
  if (optional) validation.optional({ values: 'undefined' })
  return validation
    .isString()
    .withMessage('Time zone must be a valid IANA time zone.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .bail()
    .custom((timeZone) => {
      try {
        new Intl.DateTimeFormat('en-US', { timeZone })
        return true
      } catch {
        return false
      }
    })
    .withMessage('Time zone must be a valid IANA time zone.')
}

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
  body('duration')
    .optional({ values: 'undefined' })
    .isInt({ min: 1, max: 1440 })
    .withMessage('Meeting duration must be between 1 and 1440 minutes.')
    .toInt(),
  timeZoneValidation('timeZone', true),
]

const updateScheduledMeetingValidation = [
  body('title')
    .isString()
    .withMessage('Meeting title is required.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Meeting title must be between 2 and 120 characters.'),
  body('description')
    .isString()
    .withMessage('Meeting description must be text.')
    .bail()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Meeting description must not exceed 2000 characters.'),
  body('password')
    .optional({ nullable: true, values: 'undefined' })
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
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('Scheduled time must be a valid ISO 8601 date.')
    .bail()
    .custom((value) => new Date(value).getTime() > Date.now())
    .withMessage('Scheduled time must be in the future.'),
  body('duration')
    .isInt({ min: 1, max: 1440 })
    .withMessage('Meeting duration must be between 1 and 1440 minutes.')
    .toInt(),
  timeZoneValidation('timeZone'),
]

const historyQueryValidation = [
  query('search')
    .optional({ values: 'undefined' })
    .isString()
    .withMessage('Search must be text.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search must not exceed 100 characters.'),
  query('status')
    .optional({ values: 'undefined' })
    .isIn(['scheduled', 'active', 'ended', 'cancelled'])
    .withMessage('Meeting status filter is invalid.'),
  query('from')
    .optional({ values: 'undefined' })
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('Start date filter must be a valid ISO 8601 date.'),
  query('to')
    .optional({ values: 'undefined' })
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('End date filter must be a valid ISO 8601 date.')
    .bail()
    .custom((value, { req }) => !req.query.from || new Date(value) >= new Date(req.query.from))
    .withMessage('End date filter must not be before the start date.'),
  query('page')
    .optional({ values: 'undefined' })
    .isInt({ min: 1, max: 1000000 })
    .withMessage('Page must be a positive integer.')
    .toInt(),
  query('limit')
    .optional({ values: 'undefined' })
    .isInt({ min: 1, max: 50 })
    .withMessage('Page size must be between 1 and 50.')
    .toInt(),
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
router.get(
  '/history',
  authenticate,
  historyQueryValidation,
  checkExact(undefined, { locations: ['query'] }),
  validateRequest,
  meetingController.history,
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
router.patch(
  '/:meetingId',
  authenticate,
  meetingIdValidation,
  updateScheduledMeetingValidation,
  checkExact(undefined, { locations: ['body'] }),
  validateRequest,
  meetingController.updateScheduled,
)
router.post(
  '/:meetingId/cancel',
  authenticate,
  meetingIdValidation,
  validateRequest,
  meetingController.cancelScheduled,
)
router.post(
  '/:meetingId/invitations',
  authenticate,
  meetingIdValidation,
  body('email')
    .isString()
    .withMessage('Invitee email is required.')
    .bail()
    .trim()
    .isEmail()
    .withMessage('Enter a valid invitee email address.')
    .bail()
    .isLength({ max: 254 })
    .withMessage('Invitee email address is too long.'),
  checkExact(undefined, { locations: ['body'] }),
  validateRequest,
  meetingController.invite,
)
router.post(
  '/:meetingId/livekit-token',
  optionalAuthenticate,
  meetingIdValidation,
  validateRequest,
  meetingController.livekitToken,
)
router.get(
  '/:meetingId/messages',
  optionalAuthenticate,
  meetingIdValidation,
  validateRequest,
  messageController.listMeetingMessages,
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
