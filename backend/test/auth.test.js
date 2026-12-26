const assert = require('node:assert/strict')
const { createHmac, randomBytes } = require('node:crypto')
const path = require('node:path')
const { after, before, test } = require('node:test')
const dotenv = require('dotenv')
const jwt = require('jsonwebtoken')

dotenv.config({ path: path.resolve(__dirname, '../.env') })

const testDatabaseName = `meetsphere_auth_test_${process.pid}_${Date.now()}`
const databaseUrl = new URL(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')
databaseUrl.pathname = `/${testDatabaseName}`
process.env.MONGODB_URI = databaseUrl.toString()
process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.COOKIE_SECRET = randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const mongoose = require('mongoose')
const { User } = require('../src/models')
const { getSessionCookieOptions } = require('../src/config/auth')
const app = require('../src/app')

let server
let apiUrl

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI)
  await User.init()
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  apiUrl = `http://127.0.0.1:${server.address().port}/api/auth`
})

after(async () => {
  if (server?.listening) {
    await new Promise((resolve) => server.close(resolve))
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }
})

async function request(pathname, { method = 'GET', body, cookie } = {}) {
  return fetch(`${apiUrl}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

function readCookie(response) {
  const setCookie = response.headers.get('set-cookie')
  assert.ok(setCookie, 'Expected a session cookie')
  return setCookie.split(';', 1)[0]
}

function createSignedCookie(token) {
  const signature = createHmac('sha256', process.env.COOKIE_SECRET)
    .update(token)
    .digest('base64')
    .replace(/=+$/, '')
  return `${'meetsphere_session'}=${encodeURIComponent(`s:${token}.${signature}`)}`
}

test('registration, login, session protection, and logout work securely', async () => {
  assert.equal(getSessionCookieOptions('production').secure, true)
  assert.equal(getSessionCookieOptions('production').httpOnly, true)

  const unauthorized = await request('/me')
  assert.equal(unauthorized.status, 401)
  assert.equal((await unauthorized.json()).error.code, 'AUTHENTICATION_REQUIRED')

  const mismatch = await request('/register', {
    method: 'POST',
    body: {
      name: 'Alex Morgan',
      email: 'alex@example.test',
      password: 'valid-password',
      confirmPassword: 'different-password',
    },
  })
  assert.equal(mismatch.status, 400)

  const registration = await request('/register', {
    method: 'POST',
    body: {
      name: 'Alex Morgan',
      email: 'Alex@Example.test',
      password: 'valid-password',
      confirmPassword: 'valid-password',
    },
  })
  assert.equal(registration.status, 201)
  const registrationBody = await registration.json()
  assert.equal(registrationBody.success, true)
  assert.equal(registrationBody.data.user.email, 'alex@example.test')
  assert.equal(Object.hasOwn(registrationBody.data.user, 'password'), false)
  assert.equal(Object.hasOwn(registrationBody.data, 'token'), false)
  const sessionCookie = readCookie(registration)
  const setCookieHeader = registration.headers.get('set-cookie')
  assert.match(setCookieHeader, /HttpOnly/i)
  assert.match(setCookieHeader, /SameSite=Lax/i)
  assert.doesNotMatch(setCookieHeader, /;\s*Secure/i)

  const storedUser = await User.findOne({ email: 'alex@example.test' }).select('+password')
  assert.notEqual(storedUser.password, 'valid-password')
  assert.match(storedUser.password, /^\$2[aby]\$/)
  assert.equal(await storedUser.comparePassword('valid-password'), true)

  const currentUserResponse = await request('/me', { cookie: sessionCookie })
  assert.equal(currentUserResponse.status, 200)
  const currentUserBody = await currentUserResponse.json()
  assert.equal(currentUserBody.data.user.id, registrationBody.data.user.id)
  assert.equal(Object.hasOwn(currentUserBody.data.user, 'password'), false)

  const duplicate = await request('/register', {
    method: 'POST',
    body: {
      name: 'Another Alex',
      email: 'alex@example.test',
      password: 'valid-password',
      confirmPassword: 'valid-password',
    },
  })
  assert.equal(duplicate.status, 409)
  assert.equal((await duplicate.json()).error.code, 'EMAIL_ALREADY_REGISTERED')

  const invalidLogin = await request('/login', {
    method: 'POST',
    body: { email: 'alex@example.test', password: 'incorrect-password' },
  })
  assert.equal(invalidLogin.status, 401)
  assert.equal((await invalidLogin.json()).error.code, 'INVALID_CREDENTIALS')

  const invalidCookie = sessionCookie.replace(/.$/, 'x')
  const invalidSession = await request('/me', { cookie: invalidCookie })
  assert.equal(invalidSession.status, 401)
  assert.equal((await invalidSession.json()).error.code, 'INVALID_TOKEN')

  const expiredToken = jwt.sign(
    {},
    process.env.JWT_SECRET,
    {
      subject: registrationBody.data.user.id,
      issuer: 'meetsphere-api',
      expiresIn: -1,
    },
  )
  const expiredSession = await request('/me', { cookie: createSignedCookie(expiredToken) })
  assert.equal(expiredSession.status, 401)
  assert.equal((await expiredSession.json()).error.code, 'TOKEN_EXPIRED')

  const login = await request('/login', {
    method: 'POST',
    body: { email: 'ALEX@example.test', password: 'valid-password' },
  })
  assert.equal(login.status, 200)
  assert.equal((await login.json()).data.user.id, registrationBody.data.user.id)
  const loginCookie = readCookie(login)

  const logout = await request('/logout', { method: 'POST', cookie: loginCookie })
  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i)
  const afterLogout = await request('/me')
  assert.equal(afterLogout.status, 401)
})
