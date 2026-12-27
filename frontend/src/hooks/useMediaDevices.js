import { useCallback, useEffect, useRef, useState } from 'react'

function stopStream(stream) {
  stream?.getTracks().forEach((track) => track.stop())
}

function getDeviceError(error, deviceName) {
  if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
    return `${deviceName} permission was denied. Allow access in your browser and try again.`
  }
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') {
    return `No available ${deviceName.toLowerCase()} device matches your selection.`
  }
  if (error?.name === 'NotReadableError' || error?.name === 'AbortError') {
    return `The ${deviceName.toLowerCase()} device could not be opened. Check that it is not being used by another app.`
  }
  return `Unable to access the ${deviceName.toLowerCase()}. Try another device or check your browser settings.`
}

function getConstraints(kind, deviceId) {
  const deviceConstraint = deviceId ? { deviceId: { exact: deviceId } } : true
  return kind === 'audio'
    ? { audio: deviceConstraint, video: false }
    : { audio: false, video: deviceConstraint }
}

function getSavedDevicePreferences() {
  try {
    return JSON.parse(localStorage.getItem('meetsphere:device-preferences') || '{}')
  } catch {
    return {}
  }
}

export default function useMediaDevices() {
  const mediaDevices =
    typeof navigator === 'undefined' ? undefined : navigator.mediaDevices
  const supported = Boolean(mediaDevices?.getUserMedia && mediaDevices?.enumerateDevices)
  const [audioDevices, setAudioDevices] = useState([])
  const [videoDevices, setVideoDevices] = useState([])
  const [audioDeviceId, setAudioDeviceId] = useState(
    () => getSavedDevicePreferences().audioDeviceId || '',
  )
  const [videoDeviceId, setVideoDeviceId] = useState(
    () => getSavedDevicePreferences().videoDeviceId || '',
  )
  const [audioStream, setAudioStream] = useState(null)
  const [videoStream, setVideoStream] = useState(null)
  const [audioOn, setAudioOn] = useState(false)
  const [videoOn, setVideoOn] = useState(false)
  const [audioStatus, setAudioStatus] = useState('not-requested')
  const [videoStatus, setVideoStatus] = useState('not-requested')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const streams = useRef({ audio: null, video: null })
  const requestIds = useRef({ audio: 0, video: 0 })
  const mounted = useRef(false)

  const refreshDevices = useCallback(async () => {
    if (!supported) return
    try {
      const devices = await mediaDevices.enumerateDevices()
      if (!mounted.current) return
      const audioInputs = devices.filter((device) => device.kind === 'audioinput')
      const videoInputs = devices.filter((device) => device.kind === 'videoinput')
      setAudioDevices(audioInputs)
      setVideoDevices(videoInputs)
      setAudioDeviceId((current) =>
        audioInputs.some((device) => device.deviceId === current) ? current : '',
      )
      setVideoDeviceId((current) =>
        videoInputs.some((device) => device.deviceId === current) ? current : '',
      )
    } catch {
      if (mounted.current) {
        setError('Unable to list media devices. Check your browser permissions and try again.')
      }
    }
  }, [mediaDevices, supported])

  const replaceStream = useCallback((kind, stream) => {
    if (!mounted.current) {
      stopStream(stream)
      return
    }
    const previous = streams.current[kind]
    streams.current[kind] = stream
    stopStream(previous)
    if (kind === 'audio') setAudioStream(stream)
    else setVideoStream(stream)
  }, [])

  const acquireStream = useCallback(
    async (kind, deviceId = '') => {
      if (!supported) {
        throw new Error('Camera and microphone access are not supported by this browser.')
      }
      const requestId = ++requestIds.current[kind]
      const stream = await mediaDevices.getUserMedia(getConstraints(kind, deviceId))
      if (!mounted.current || requestId !== requestIds.current[kind]) {
        stopStream(stream)
        return null
      }
      replaceStream(kind, stream)
      if (kind === 'audio') setAudioOn(true)
      else setVideoOn(true)
      return stream
    },
    [mediaDevices, replaceStream, supported],
  )

  const requestPermissions = useCallback(async () => {
    if (!supported) {
      setError('Camera and microphone access are not supported by this browser.')
      return
    }

    setBusy(true)
    setError('')
    setAudioStatus('requesting')
    setVideoStatus('requesting')
    const results = await Promise.allSettled([
      acquireStream('audio', audioDeviceId),
      acquireStream('video', videoDeviceId),
    ])
    if (!mounted.current) return
    const errors = []

    results.forEach((result, index) => {
      const kind = index === 0 ? 'audio' : 'video'
      const deviceName = kind === 'audio' ? 'Microphone' : 'Camera'
      const setStatus = kind === 'audio' ? setAudioStatus : setVideoStatus
      if (result.status === 'fulfilled' && result.value) {
        setStatus('ready')
      } else if (result.status === 'rejected') {
        setStatus('unavailable')
        errors.push(getDeviceError(result.reason, deviceName))
      } else {
        setStatus('unavailable')
      }
    })

    setError(errors.join(' '))
    await refreshDevices()
    if (mounted.current) setBusy(false)
  }, [acquireStream, audioDeviceId, refreshDevices, supported, videoDeviceId])

  const toggleAudio = useCallback(async () => {
    if (audioOn) {
      requestIds.current.audio += 1
      replaceStream('audio', null)
      setAudioOn(false)
      setAudioStatus('off')
      setError('')
      return
    }

    setBusy(true)
    setError('')
    setAudioStatus('requesting')
    try {
      await acquireStream('audio', audioDeviceId)
      if (!mounted.current) return
      setAudioStatus('ready')
      await refreshDevices()
    } catch (requestError) {
      if (mounted.current) {
        setAudioStatus('unavailable')
        setError(getDeviceError(requestError, 'Microphone'))
      }
    } finally {
      if (mounted.current) setBusy(false)
    }
  }, [acquireStream, audioDeviceId, audioOn, refreshDevices, replaceStream])

  const toggleVideo = useCallback(async () => {
    if (videoOn) {
      requestIds.current.video += 1
      replaceStream('video', null)
      setVideoOn(false)
      setVideoStatus('off')
      setError('')
      return
    }

    setBusy(true)
    setError('')
    setVideoStatus('requesting')
    try {
      await acquireStream('video', videoDeviceId)
      if (!mounted.current) return
      setVideoStatus('ready')
      await refreshDevices()
    } catch (requestError) {
      if (mounted.current) {
        setVideoStatus('unavailable')
        setError(getDeviceError(requestError, 'Camera'))
      }
    } finally {
      if (mounted.current) setBusy(false)
    }
  }, [acquireStream, refreshDevices, replaceStream, videoDeviceId, videoOn])

  const selectAudioDevice = useCallback(
    async (deviceId) => {
      const previousDeviceId = audioDeviceId
      setAudioDeviceId(deviceId)
      if (!audioOn) return
      setBusy(true)
      setError('')
      try {
        await acquireStream('audio', deviceId)
        if (!mounted.current) return
        setAudioStatus('ready')
      } catch (requestError) {
        if (mounted.current) {
          setAudioDeviceId(previousDeviceId)
          setError(getDeviceError(requestError, 'Microphone'))
        }
      } finally {
        if (mounted.current) setBusy(false)
      }
    },
    [acquireStream, audioDeviceId, audioOn],
  )

  const selectVideoDevice = useCallback(
    async (deviceId) => {
      const previousDeviceId = videoDeviceId
      setVideoDeviceId(deviceId)
      if (!videoOn) return
      setBusy(true)
      setError('')
      try {
        await acquireStream('video', deviceId)
        if (!mounted.current) return
        setVideoStatus('ready')
      } catch (requestError) {
        if (mounted.current) {
          setVideoDeviceId(previousDeviceId)
          setError(getDeviceError(requestError, 'Camera'))
        }
      } finally {
        if (mounted.current) setBusy(false)
      }
    },
    [acquireStream, videoDeviceId, videoOn],
  )

  useEffect(() => {
    mounted.current = true
    if (!supported) {
      setError('This browser does not support camera and microphone access.')
      return () => {
        mounted.current = false
      }
    }

    refreshDevices()
    mediaDevices.addEventListener?.('devicechange', refreshDevices)
    return () => {
      mounted.current = false
      requestIds.current.audio += 1
      requestIds.current.video += 1
      stopStream(streams.current.audio)
      stopStream(streams.current.video)
      streams.current = { audio: null, video: null }
      mediaDevices.removeEventListener?.('devicechange', refreshDevices)
    }
  }, [mediaDevices, refreshDevices, supported])

  return {
    supported,
    audioDevices,
    videoDevices,
    audioDeviceId,
    videoDeviceId,
    audioStream,
    videoStream,
    audioOn,
    videoOn,
    audioStatus,
    videoStatus,
    busy,
    error,
    requestPermissions,
    toggleAudio,
    toggleVideo,
    selectAudioDevice,
    selectVideoDevice,
  }
}
