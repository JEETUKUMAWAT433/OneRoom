import { useEffect, useState } from 'react'
import { RiMoonLine, RiSaveLine, RiSunLine } from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import Loader from '../components/common/Loader.jsx'
import Toast from '../components/common/Toast.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import authService from '../services/authService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

const DEFAULT_PREFERENCES = {
  theme: 'light',
  devices: { audioDeviceId: '', videoDeviceId: '' },
  notifications: {
    upcomingMeetings: true,
    meetingInvitations: true,
    waitingRoom: true,
    meetingEvents: true,
  },
  privacy: {
    allowMeetingInvitations: true,
    shareProfilePicture: true,
  },
}

function Toggle({ id, label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
        <p className="mt-1 text-sm leading-5 text-ink-muted">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`ui-focus relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-600'}`}
      >
        <span className={`inline-block size-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
}

function getInitialPreferences(user) {
  const saved = user.preferences || {}
  return {
    theme: saved.theme || 'light',
    devices: { ...DEFAULT_PREFERENCES.devices, ...saved.devices },
    notifications: { ...DEFAULT_PREFERENCES.notifications, ...saved.notifications },
    privacy: { ...DEFAULT_PREFERENCES.privacy, ...saved.privacy },
  }
}

function deviceLabel(device, kind, index) {
  return device.label || `${kind} ${index + 1}`
}

export default function Settings() {
  const { user, updateUser } = useAuth()
  const [preferences, setPreferences] = useState(() => getInitialPreferences(user))
  const [devices, setDevices] = useState({ audio: [], video: [] })
  const [deviceLoading, setDeviceLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    async function loadDevices() {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) {
          if (active) setError('This browser does not support audio and video device selection.')
          return
        }
        const available = await navigator.mediaDevices.enumerateDevices()
        if (!active) return
        setDevices({
          audio: available.filter((device) => device.kind === 'audioinput'),
          video: available.filter((device) => device.kind === 'videoinput'),
        })
      } catch {
        if (active) setError('Unable to list media devices. You can still save other settings.')
      } finally {
        if (active) setDeviceLoading(false)
      }
    }
    loadDevices()
    return () => {
      active = false
    }
  }, [])

  function updateSection(section, key, value) {
    setPreferences((current) => ({
      ...current,
      [section]: { ...current[section], [key]: value },
    }))
    setNotice('')
  }

  async function saveSettings(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const updatedUser = await authService.updatePreferences(preferences)
      updateUser(updatedUser)
      setNotice('Your settings have been saved.')
    } catch (saveError) {
      setError(getApiErrorMessage(saveError, 'Unable to save settings. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout className="max-w-4xl">
      <header className="mb-7">
        <p className="text-sm font-medium text-brand-600">Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Settings</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">Manage appearance, meeting devices, notifications, and privacy.</p>
      </header>

      {error && <Toast variant="error" message={error} onDismiss={() => setError('')} className="mb-5" />}
      {notice && <Toast variant="success" message={notice} onDismiss={() => setNotice('')} className="mb-5" />}

      <form onSubmit={saveSettings} className="space-y-5">
        <Card>
          <h2 className="text-base font-semibold text-ink">Appearance</h2>
          <p className="mt-1 text-sm text-ink-muted">Your theme preference is saved to your account.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Button
              type="button"
              variant={preferences.theme === 'light' ? 'primary' : 'secondary'}
              icon={RiSunLine}
              aria-pressed={preferences.theme === 'light'}
              onClick={() => setPreferences((current) => ({ ...current, theme: 'light' }))}
            >
              Light theme
            </Button>
            <Button
              type="button"
              variant={preferences.theme === 'dark' ? 'primary' : 'secondary'}
              icon={RiMoonLine}
              aria-pressed={preferences.theme === 'dark'}
              onClick={() => setPreferences((current) => ({ ...current, theme: 'dark' }))}
            >
              Dark theme
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-ink">Meeting devices</h2>
          <p className="mt-1 text-sm text-ink-muted">Default devices are selected in the pre-meeting setup.</p>
          {deviceLoading ? (
            <div className="mt-5"><Loader label="Loading available devices..." /></div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                ['audio', 'Microphone', devices.audio],
                ['video', 'Camera', devices.video],
              ].map(([kind, label, options]) => (
                <label key={kind} className="block">
                  <span className="mb-1.5 block text-sm font-medium text-ink">Default {label.toLowerCase()}</span>
                  <select
                    value={preferences.devices[`${kind === 'audio' ? 'audio' : 'video'}DeviceId`]}
                    onChange={(event) => updateSection(
                      'devices',
                      `${kind === 'audio' ? 'audio' : 'video'}DeviceId`,
                      event.target.value,
                    )}
                    className="ui-focus min-h-11 w-full rounded-xl border border-line bg-surface-card px-3.5 text-sm text-ink"
                  >
                    <option value="">Browser default {label.toLowerCase()}</option>
                    {options.map((device, index) => (
                      <option key={device.deviceId || `${kind}-${index}`} value={device.deviceId}>
                        {deviceLabel(device, label, index)}
                      </option>
                    ))}
                  </select>
                  {options.length === 0 && (
                    <span className="mt-1 block text-xs text-ink-muted">No device detected. Browser defaults will be used.</span>
                  )}
                </label>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-ink">Notifications</h2>
          <p className="mt-1 text-sm text-ink-muted">Choose which meeting updates appear in your notification panel.</p>
          <div className="mt-5 space-y-5">
            <Toggle
              id="notify-upcoming"
              label="Upcoming meetings"
              description="Show reminders for meetings starting in the next 24 hours."
              checked={preferences.notifications.upcomingMeetings}
              onChange={(value) => updateSection('notifications', 'upcomingMeetings', value)}
            />
            <Toggle
              id="notify-invitations"
              label="Meeting invitations"
              description="Notify me when another member invites me to a meeting."
              checked={preferences.notifications.meetingInvitations}
              onChange={(value) => updateSection('notifications', 'meetingInvitations', value)}
            />
            <Toggle
              id="notify-waiting-room"
              label="Waiting-room updates"
              description="Notify me when a host admits me to a meeting."
              checked={preferences.notifications.waitingRoom}
              onChange={(value) => updateSection('notifications', 'waitingRoom', value)}
            />
            <Toggle
              id="notify-events"
              label="Meeting events"
              description="Notify me when a meeting I joined ends."
              checked={preferences.notifications.meetingEvents}
              onChange={(value) => updateSection('notifications', 'meetingEvents', value)}
            />
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-ink">Privacy</h2>
          <p className="mt-1 text-sm text-ink-muted">Control invitations and profile-picture sharing.</p>
          <div className="mt-5 space-y-5">
            <Toggle
              id="allow-invitations"
              label="Allow meeting invitations"
              description="Let other OneRoom members send meeting invitations to this account."
              checked={preferences.privacy.allowMeetingInvitations}
              onChange={(value) => updateSection('privacy', 'allowMeetingInvitations', value)}
            />
            <Toggle
              id="share-profile-picture"
              label="Share profile picture in meetings"
              description="Allow your meeting profile to use your account picture where supported."
              checked={preferences.privacy.shareProfilePicture}
              onChange={(value) => updateSection('privacy', 'shareProfilePicture', value)}
            />
          </div>
        </Card>

        <div className="flex justify-end pb-3">
          <Button type="submit" icon={RiSaveLine} loading={saving}>Save settings</Button>
        </div>
      </form>
    </DashboardLayout>
  )
}
