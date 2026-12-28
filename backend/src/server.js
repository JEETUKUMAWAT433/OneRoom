const http = require('http')
const app = require('./app')
const { connectDatabase, disconnectDatabase } = require('./config/database')
const { validateAuthSecrets } = require('./config/auth')
const env = require('./config/env')
const logger = require('./utils/logger')
const { configureSocketServer } = require('./sockets/socket')

require('./models')

const server = http.createServer(app)
const io = configureSocketServer(server)

async function startServer() {
  let startupStage = 'authentication configuration'
  validateAuthSecrets()

  startupStage = 'MongoDB connection'
  await connectDatabase()

  startupStage = 'HTTP server startup'
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(env.port, () => {
      server.removeListener('error', reject)
      resolve()
    })
  })

  logger.info(`MeetSphere API listening on port ${env.port}.`)
}

async function shutdown(signal) {
  logger.info(`Received ${signal}; shutting down MeetSphere API.`)
  await new Promise((resolve) => io.close(resolve))
  await disconnectDatabase()
  process.exitCode = 0
}

if (require.main === module) {
  startServer()
    .then(() => {
      process.once('SIGINT', () => shutdown('SIGINT').catch(() => { process.exitCode = 1 }))
      process.once('SIGTERM', () => shutdown('SIGTERM').catch(() => { process.exitCode = 1 }))
    })
    .catch((error) => {
      if (error.code === 'AUTH_CONFIGURATION_INVALID') {
        logger.error(error.message)
      } else if (error.code === 'MONGODB_URI_MISSING') {
        logger.error('MONGODB_URI is missing. Configure it in the backend environment.')
      } else if (error.name === 'MongooseServerSelectionError') {
        logger.error(
          'MongoDB server selection failed. Check the connection string, database-user credentials, Atlas IP access list, and network access.',
        )
      } else if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${env.port} is already in use. Set PORT to an available port or stop the other process.`)
      } else {
        logger.error(`MeetSphere API startup failed during ${startupStage} (${error.name}${error.code ? `, code ${error.code}` : ''}).`)
      }
      process.exitCode = 1
    })
}

module.exports = { app, io, server, startServer, shutdown }
