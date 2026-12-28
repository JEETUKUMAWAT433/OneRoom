const mongoose = require('mongoose')
const env = require('./env')
const logger = require('../utils/logger')

async function connectDatabase() {
  if (!env.mongoUri) {
    const error = new Error('MONGODB_URI is required.')
    error.code = 'MONGODB_URI_MISSING'
    throw error
  }
  logger.info('Connecting to MongoDB... database ')

  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 })
  logger.info('Connected to MongoDB.')
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
    logger.info('Disconnected from MongoDB.')
  }
}

module.exports = { connectDatabase, disconnectDatabase }
