import { useEffect, useState } from 'react'
import { useRoomContext } from '@livekit/components-react'
import Toast from '../common/Toast.jsx'

function getDeviceLabel(device, kind, index) {
  if (device.label) return device.label
  return `${kind === 'audioinput' ? 'Microphone' : 'Camera'} ${index + 1}`
}

export default function MeetingSettingsPanel() {
  const room = useRoomContext()
  const [devices, setDevices] = useState({ audio: [], video: [] })
  const [selected, setSelected] = useState({ audio: '', video: '' })
  const [switching, setSwitching] = useState('')
  const [error, setError] = useState('')
  const [unsupported, setUnsupported] = useState(false)

  useEffect(() => {
    let active = true
    const mediaDevices = globalThis.navigator?.mediaDevices

    if (!mediaDevices?.enumerateDevices) {
      setUnsupported(true)
      return () => {
        active = false
      }
    }

    async function refreshDevices() {
      try {
        const available = await mediaDevices.enumerateDevices()
        if (!active) return

        const audio = available
          .filter((device) => device.kind === 'audioinput')
          .map((device, index) => ({
            id: device.deviceId,
            label: getDeviceLabel(device, 'audioinput', index),
          }))
        const video = available
          .filter((device) => device.kind === 'videoinput')
          .map((device, index) => ({
            id: device.deviceId,
            label: getDeviceLabel(device, 'videoinput', index),
          }))
        setDevices({ audio, video })
        setSelected((current) => ({
          audio: room.getActiveDevice('audioinput') || current.audio || audio[0]?.id || '',
          video: room.getActiveDevice('videoinput') || current.video || video[0]?.id || '',
        }))
        setError('')
      } catch {
        if (active) setError('Unable to list available audio and video devices.')
      }
    }

    refreshDevices()
    mediaDevices.addEventListener?.('devicechange', refreshDevices)
    return () => {
      active = false
      mediaDevices.removeEventListener?.('devicechange', refreshDevices)
    }
  }, [room])

  async function changeDevice(kind, deviceId) {
    if (!deviceId) return
    const deviceType = kind === 'audio' ? 'audioinput' : 'videoinput'
    setSwitching(kind)
    setError('')
    try {
      const switched = await room.switchActiveDevice(deviceType, deviceId, true)
      if (!switched) {
        throw new Error('The selected device is unavailable.')
      }
      setSelected((current) => ({ ...current, [kind]: deviceId }))
    } catch (switchError) {
      setError(switchError.message || 'Unable to switch to the selected device.')
    } finally {
      setSwitching('')
    }
  }

  function renderDeviceSelect(kind, label, options) {
    const value = selected[kind]
    return (
      <label className="block">
        <span className="mb-2 block text-sm font-medium text-ink">{label}</span>
        <select
          className="ui-focus min-h-11 w-full rounded-xl border border-line bg-surface-card px-3 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60"
          value={value}
          disabled={unsupported || options.length === 0 || switching === kind}
          onChange={(event) => changeDevice(kind, event.target.value)}
        >
          {options.length === 0 ? (
            <option value="">No device available</option>
          ) : (
            options.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
              </option>
            ))
          )}
        </select>
        {switching === kind && (
          <span className="mt-1 block text-xs text-ink-muted" role="status">
            Switching device...
          </span>
        )}
      </label>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-ink">Device settings</h2>
        <p className="mt-1 text-sm leading-5 text-ink-muted">
          Changes apply directly to your meeting media.
        </p>
      </div>
      {error && <Toast variant="error" message={error} className="mb-4" />}
      {unsupported && (
        <p role="alert" className="mb-4 rounded-xl bg-warning-50 p-3 text-sm text-warning-700">
          This browser does not support audio and video device selection.
        </p>
      )}
      <div className="space-y-5">
        {renderDeviceSelect('audio', 'Microphone', devices.audio)}
        {renderDeviceSelect('video', 'Camera', devices.video)}
      </div>
    </div>
  )
}
