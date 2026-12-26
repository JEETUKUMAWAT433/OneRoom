const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const parsedPort = process.env.PORT ? Number(process.env.PORT) : 5000
const nodeEnv = process.env.NODE_ENV || 'development'

if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

const configuredClientUrl = process.env.CLIENT_URL || 'http://localhost:5173'
let clientUrl
const livekitUrl = process.env.LIVEKIT_URL?.trim() || ''
const livekitApiKey = process.env.LIVEKIT_API_KEY?.trim() || ''
const livekitApiSecret = process.env.LIVEKIT_API_SECRET?.trim() || ''

try {
  const parsedClientUrl = new URL(configuredClientUrl)
  if (
    !['http:', 'https:'].includes(parsedClientUrl.protocol) ||
    parsedClientUrl.username ||
    parsedClientUrl.password ||
    parsedClientUrl.pathname !== '/' ||
    parsedClientUrl.search ||
    parsedClientUrl.hash
  ) {
    throw new Error()
  }
  clientUrl = parsedClientUrl.origin
} catch {
  throw new Error('CLIENT_URL must be an HTTP or HTTPS origin without credentials, path, query, or fragment.')
}

if ([livekitUrl, livekitApiKey, livekitApiSecret].some(Boolean) &&
  ![livekitUrl, livekitApiKey, livekitApiSecret].every(Boolean)) {
  throw new Error('LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET must be configured together.')
}

if (livekitUrl) {
  try {
    const parsedLivekitUrl = new URL(livekitUrl)
    if (
      !['ws:', 'wss:'].includes(parsedLivekitUrl.protocol) ||
      (nodeEnv === 'production' && parsedLivekitUrl.protocol !== 'wss:') ||
      parsedLivekitUrl.username ||
      parsedLivekitUrl.password ||
      parsedLivekitUrl.pathname !== '/' ||
      parsedLivekitUrl.search ||
      parsedLivekitUrl.hash
    ) {
      throw new Error()
    }
  } catch {
    throw new Error('LIVEKIT_URL must be a WebSocket origin (wss:// in production) without credentials, path, query, or fragment.')
  }
}

module.exports = Object.freeze({
  port: parsedPort,
  nodeEnv,
  mongoUri: process.env.MONGODB_URI?.trim() || '',
  clientUrl,
  jwtSecret: process.env.JWT_SECRET || '',
  cookieSecret: process.env.COOKIE_SECRET || '',
  livekitUrl,
  livekitApiKey,
  livekitApiSecret,
})
