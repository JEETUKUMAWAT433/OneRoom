const bcrypt = require('bcryptjs')

const SALT_ROUNDS = 12

async function hashPassword(password) {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new TypeError('Password must be at least 8 characters and no more than 72 UTF-8 bytes.')
  }
  return bcrypt.hash(password, SALT_ROUNDS)
}

async function comparePassword(password, passwordHash) {
  if (typeof password !== 'string' || typeof passwordHash !== 'string') {
    return false
  }
  return bcrypt.compare(password, passwordHash)
}

module.exports = { hashPassword, comparePassword }
