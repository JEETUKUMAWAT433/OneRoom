const assert = require('node:assert/strict')
const { createHmac, randomBytes } = require('node:crypto')
const path = require('node:path')
const { after, before, test } = require('node:test')
const dotenv = require('dotenv')
const jwt = require('jsonwebtoken')

dotenv.config({ path: path.resolve(__dirname, '../.env') })

const testDatabaseName = `ms_auth_${process.pid}_${Date.now()}`
const databaseUrl = new URL(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')
databaseUrl.pathname = `/${testDatabaseName}`
process.env.MONGODB_URI = databaseUrl.toString()
process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.COOKIE_SECRET = randomBytes(48).toString('hex')
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const mongoose = require('mongoose')
const { Notification, User } = require('../src/models')
const { getSessionCookieOptions } = require('../src/config/auth')
const app = require('../src/app')

let server
let apiUrl

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all([User.init(), Notification.init()])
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

async function request(pathname, { method = 'GET', body, cookie, origin } = {}) {
  return fetch(`${apiUrl}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(origin ? { Origin: origin } : {}),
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
  return `${'OneRoom_session'}=${encodeURIComponent(`s:${token}.${signature}`)}`
}

test('registration, login, session protection, and logout work securely', async () => {
  assert.equal(getSessionCookieOptions('production').secure, true)
  assert.equal(getSessionCookieOptions('production').httpOnly, true)
  assert.equal(getSessionCookieOptions('production').sameSite, 'none')

  const rejectedOrigin = await request('/login', {
    method: 'POST',
    origin: 'https://attacker.example',
    body: { email: 'alex@example.test', password: 'valid-password' },
  })
  assert.equal(rejectedOrigin.status, 403)
  assert.equal((await rejectedOrigin.json()).error.code, 'ORIGIN_NOT_ALLOWED')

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
    origin: 'http://localhost:5173',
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
      issuer: 'OneRoom-api',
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

test('profile uploads, settings, and notifications are validated and restricted to their owner', async () => {
  const first = await request('/register', {
    method: 'POST',
    body: {
      name: 'Account Owner',
      email: 'account-owner@example.test',
      password: 'account-password-42',
      confirmPassword: 'account-password-42',
    },
  })
  assert.equal(first.status, 201)
  const ownerCookie = readCookie(first)
  const owner = (await first.json()).data.user
  assert.equal(owner.preferences.theme, 'light')
  assert.equal(owner.preferences.notifications.upcomingMeetings, true)

  const second = await request('/register', {
    method: 'POST',
    body: {
      name: 'Other Account',
      email: 'other-account@example.test',
      password: 'account-password-42',
      confirmPassword: 'account-password-42',
    },
  })
  assert.equal(second.status, 201)
  const otherCookie = readCookie(second)

  const unauthorizedProfile = await request('/profile', {
    method: 'PATCH',
    body: { name: 'Changed Name' },
  })
  assert.equal(unauthorizedProfile.status, 401)

  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
  const profileUpdate = await request('/profile', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: {
      name: 'Updated Owner',
      email: 'updated-owner@example.test',
      avatar: `data:image/png;base64,${pngBytes.toString('base64')}`,
      currentPassword: 'account-password-42',
    },
  })
  assert.equal(profileUpdate.status, 200)
  const updatedOwner = (await profileUpdate.json()).data.user
  assert.equal(updatedOwner.name, 'Updated Owner')
  assert.equal(updatedOwner.email, 'updated-owner@example.test')
  assert.match(updatedOwner.avatar, /^data:image\/png;base64,/)
  assert.ok(updatedOwner.createdAt)
  assert.equal(Object.hasOwn(updatedOwner, 'password'), false)

  const unconfirmedEmailChange = await request('/profile', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: { email: 'unconfirmed@example.test' },
  })
  assert.equal(unconfirmedEmailChange.status, 401)
  const incorrectPasswordChange = await request('/profile', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: { email: 'unconfirmed@example.test', currentPassword: 'wrong-password' },
  })
  assert.equal(incorrectPasswordChange.status, 401)

  const duplicateEmail = await request('/profile', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: { email: 'other-account@example.test', currentPassword: 'account-password-42' },
  })
  assert.equal(duplicateEmail.status, 409)
  const invalidImage = await request('/profile', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: { avatar: `data:image/png;base64,${Buffer.from('not an image').toString('base64')}` },
  })
  assert.equal(invalidImage.status, 400)
  const tooLongName = await request('/profile', {
    method: 'PATCH',
    cookie: ownerCookie,
    body: { name: 'x'.repeat(81) },
  })
  assert.equal(tooLongName.status, 400)

  const settings = await request('/settings', {
    method: 'PUT',
    cookie: ownerCookie,
    body: {
      theme: 'dark',
      devices: { audioDeviceId: 'mic-device-id', videoDeviceId: 'camera-device-id' },
      notifications: {
        upcomingMeetings: false,
        meetingInvitations: true,
        waitingRoom: false,
        meetingEvents: true,
      },
      privacy: { allowMeetingInvitations: false, shareProfilePicture: false },
    },
  })
  assert.equal(settings.status, 200)
  const savedPreferences = (await settings.json()).data.user.preferences
  assert.equal(savedPreferences.theme, 'dark')
  assert.equal(savedPreferences.devices.audioDeviceId, 'mic-device-id')
  assert.equal(savedPreferences.devices.videoDeviceId, 'camera-device-id')
  assert.equal(savedPreferences.notifications.upcomingMeetings, false)
  assert.equal(savedPreferences.notifications.waitingRoom, false)
  assert.equal(savedPreferences.privacy.allowMeetingInvitations, false)
  assert.equal(savedPreferences.privacy.shareProfilePicture, false)

  const persistedSettings = await request('/me', { cookie: ownerCookie })
  assert.equal((await persistedSettings.json()).data.user.preferences.theme, 'dark')
  const unauthorizedSettings = await request('/settings', {
    method: 'PUT',
    body: { theme: 'light' },
  })
  assert.equal(unauthorizedSettings.status, 401)
  const invalidSettings = await request('/settings', {
    method: 'PUT',
    cookie: ownerCookie,
    body: { theme: 'system' },
  })
  assert.equal(invalidSettings.status, 400)

  const invitation = await Notification.create({
    userId: owner.id,
    type: 'meeting-invitation',
    title: 'Meeting invitation',
    message: 'You have been invited.',
    meetingId: 'meeting_1234567890',
  })
  const invitationNotice = await request('/notifications', { cookie: ownerCookie })
  assert.equal(invitationNotice.status, 200)
  const invitationItems = (await invitationNotice.json()).data.notifications
  assert.equal(invitationItems.length, 1)
  assert.equal(invitationItems[0].type, 'meeting-invitation')

  const unauthorizedRead = await request(`/notifications/${invitation.id}/read`, {
    method: 'PATCH',
    cookie: otherCookie,
  })
  assert.equal(unauthorizedRead.status, 404)
  const authorizedRead = await request(`/notifications/${invitation.id}/read`, {
    method: 'PATCH',
    cookie: ownerCookie,
  })
  assert.equal(authorizedRead.status, 200)
  assert.ok((await authorizedRead.json()).data.notification.readAt)
})
