import { useEffect, useState } from 'react'
import { RiImageAddLine, RiSaveLine } from '@remixicon/react'
import Avatar from '../components/common/Avatar.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import Input from '../components/common/Input.jsx'
import Toast from '../components/common/Toast.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import authService from '../services/authService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

const MAX_AVATAR_BYTES = 512 * 1024
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Unable to read the selected image.'))
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(file)
  })
}

export default function Profile() {
  const { user, updateUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [currentPassword, setCurrentPassword] = useState('')
  const [avatar, setAvatar] = useState(user.avatar || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setName(user.name)
    setEmail(user.email)
    setCurrentPassword('')
    setAvatar(user.avatar || '')
  }, [user])

  async function selectImage(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError('Profile images must be 512 KB or smaller.')
      return
    }
    try {
      setAvatar(await readImage(file))
    } catch (readError) {
      setError(readError.message)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    const cleanName = name.trim()
    const cleanEmail = email.trim()
    if (cleanName.length < 2 || cleanName.length > 80) {
      setError('Full name must be between 2 and 80 characters.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
      setError('Enter a valid email address.')
      return
    }

    setLoading(true)
    try {
      const updatedUser = await authService.updateProfile({
        name: cleanName,
        email: cleanEmail,
        avatar,
        ...(cleanEmail !== user.email ? { currentPassword } : {}),
      })
      updateUser(updatedUser)
      setNotice('Profile updated successfully.')
    } catch (saveError) {
      setError(getApiErrorMessage(saveError, 'Unable to update your profile. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  const createdAt = user.createdAt
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(user.createdAt))
    : 'Not available'

  return (
    <DashboardLayout className="max-w-4xl">
      <header className="mb-7">
        <p className="text-sm font-medium text-brand-600">Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Profile</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">Manage your account information and profile picture.</p>
      </header>

      <Card className="max-w-3xl">
        {error && <Toast variant="error" message={error} onDismiss={() => setError('')} className="mb-5" />}
        {notice && <Toast variant="success" message={notice} onDismiss={() => setNotice('')} className="mb-5" />}
        <form onSubmit={saveProfile} className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar name={name || user.name} src={avatar} size="xl" />
            <div>
              <label
                htmlFor="profile-image"
                className="ui-focus inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-medium text-ink hover:bg-surface-muted"
              >
                <RiImageAddLine className="size-4" aria-hidden="true" />
                Choose profile picture
              </label>
              <input
                id="profile-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={selectImage}
                className="sr-only"
              />
              {avatar && (
                <button
                  type="button"
                  onClick={() => setAvatar('')}
                  className="ui-focus ml-3 rounded text-sm text-danger-600 hover:text-danger-700"
                >
                  Remove picture
                </button>
              )}
              <p className="mt-2 text-xs text-ink-muted">JPEG, PNG, or WebP; maximum 512 KB.</p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="Full name"
              name="name"
              autoComplete="name"
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <Input
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          {email.trim().toLowerCase() !== user.email && (
            <Input
              label="Current password"
              type="password"
              name="currentPassword"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              hint="Confirm your password to change your account email."
              required
            />
          )}

          <div className="border-t border-line pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Account created</p>
            <p className="mt-1 text-sm font-medium text-ink">{createdAt}</p>
          </div>

          <div className="flex justify-end border-t border-line pt-5">
            <Button type="submit" icon={RiSaveLine} loading={loading}>Save profile</Button>
          </div>
        </form>
      </Card>
    </DashboardLayout>
  )
}
