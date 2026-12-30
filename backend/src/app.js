const cors = require('cors')
const cookieParser = require('cookie-parser')
const express = require('express')
const helmet = require('helmet')
const morgan = require('morgan')
const corsOptions = require('./config/cors')
const env = require('./config/env')
const errorHandler = require('./middleware/errorHandler')
const notFound = require('./middleware/notFound')
const originGuard = require('./middleware/originGuard')
const apiRoutes = require('./routes')

const app = express()
app.set('trust proxy', 1)

morgan.token('safe-url', (request) => request.originalUrl.split('?')[0])

app.disable('x-powered-by')
app.use(helmet())
app.use(cors(corsOptions))
app.use(originGuard)
app.use(cookieParser(env.cookieSecret || undefined))

if (env.nodeEnv === 'development') {
  app.use(
    morgan(':method :safe-url :status :response-time ms', {
      skip: () => env.nodeEnv !== 'development',
    }),
  )
}

app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '1mb' }))
app.use('/api', apiRoutes)
app.use(notFound)
app.use(errorHandler)

module.exports = app
