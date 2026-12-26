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
  validateAuthSecrets()
  await connectDatabase()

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
      } else {
        logger.error(`MeetSphere API startup failed (${error.name}). Check server configuration and MongoDB availability.`)
      }
      process.exitCode = 1
    })
}

module.exports = { app, io, server, startServer, shutdown }
