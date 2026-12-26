const express = require('express')
const authRoutes = require('./authRoutes')
const healthRoutes = require('./healthRoutes')
const meetingRoutes = require('./meetingRoutes')

const router = express.Router()

router.use('/health', healthRoutes)
router.use('/auth', authRoutes)
router.use('/meetings', meetingRoutes)

module.exports = router
