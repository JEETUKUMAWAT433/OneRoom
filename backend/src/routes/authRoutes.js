const express = require('express')
const { body } = require('express-validator')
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

router.post('/register', registrationValidation, validateRequest, authController.register)
router.post('/login', loginValidation, validateRequest, authController.login)
router.post('/logout', authController.logout)
router.get('/me', authenticate, authController.getCurrentUser)

module.exports = router
