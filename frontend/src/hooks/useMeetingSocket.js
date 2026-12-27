import { useCallback, useEffect, useRef, useState } from 'react'
import { createMeetingSocket } from '../services/socketService.js'

function toSocketError(response) {
  const error = new Error(response?.error?.message || 'The meeting event could not be completed.')
  error.code = response?.error?.code || 'SOCKET_EVENT_FAILED'
  return error
}

function mergeMessages(current, incoming) {
  const messagesById = new Map(current.map((message) => [message.id, message]))
  incoming.forEach((message) => messagesById.set(message.id, message))
  return [...messagesById.values()].sort((first, second) => {
    const timeDifference = Date.parse(first.createdAt) - Date.parse(second.createdAt)
    return timeDifference || first.id.localeCompare(second.id)
  })
}

export default function useMeetingSocket({
  meetingId,
  mode = 'member',
  enabled = false,
  onAdmissionRequested,
  onWaitingRoomUpdated,
  onParticipantJoined,
  onParticipantLeft,
  onParticipantRemoved,
  onMeetingLockChanged,
  onAdmissionApproved,
  onAdmissionRejected,
  onMeetingEnded,
}) {
  const socketRef = useRef(null)
  const callbacksRef = useRef({})
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')
  const [participants, setParticipants] = useState([])
  const [messages, setMessages] = useState([])

  callbacksRef.current = {
    onAdmissionRequested,
    onWaitingRoomUpdated,
    onParticipantJoined,
    onParticipantLeft,
    onParticipantRemoved,
    onMeetingLockChanged,
    onAdmissionApproved,
    onAdmissionRejected,
    onMeetingEnded,
  }

  useEffect(() => {
    if (!enabled || !meetingId) return undefined

    setMessages([])
    setParticipants([])
    setConnected(false)
    let active = true
    const socket = createMeetingSocket(meetingId)
    socketRef.current = socket

    const handleConnect = () => {
      if (!active) return
      setConnected(false)
      setError('')
      const eventName = mode === 'waiting' ? 'request-admission' : 'join-meeting'
      socket.timeout(8000).emit(eventName, { meetingId }, (timeoutError, response) => {
        if (!active) return
        if (timeoutError) {
          setConnected(false)
          setError('The meeting connection timed out. Reconnecting...')
          return
        }
        if (!response?.ok) {
          setConnected(false)
          setError(response?.error?.message || 'Unable to connect to this meeting.')
          return
        }
        setConnected(true)
        if (mode === 'member') {
          setParticipants(response.data.participants || [])
          return
        }
        if (response.data.admissionStatus === 'admitted') {
          callbacksRef.current.onAdmissionApproved?.()
        } else if (response.data.admissionStatus === 'denied') {
          callbacksRef.current.onAdmissionRejected?.()
        }
      })
    }

    const handleDisconnect = () => {
      if (active) setConnected(false)
    }
    const handleConnectError = (socketError) => {
      if (!active) return
      setConnected(false)
      setError(socketError.data?.message || socketError.message || 'Unable to connect to the meeting.')
    }
    const handleParticipantJoined = (event) => {
      if (event.meetingId !== meetingId) return
      setParticipants((current) => {
        const participant = event.participant
        return current.some((item) => item.id === participant.id)
          ? current
          : [...current, participant]
      })
      callbacksRef.current.onParticipantJoined?.(event.participant)
    }
    const handleParticipantUpdated = (event) => {
      if (event.meetingId !== meetingId) return
      setParticipants((current) => {
        const participant = event.participant
        const exists = current.some((item) => item.id === participant.id)
        return exists
          ? current.map((item) => (item.id === participant.id ? participant : item))
          : [...current, participant]
      })
    }
    const handleParticipantLeft = (event) => {
      if (event.meetingId !== meetingId) return
      setParticipants((current) => current.filter((item) => item.id !== event.participantId))
      callbacksRef.current.onParticipantLeft?.(event)
    }
    const handleReceiveMessage = (message) => {
      if (message.meetingId !== meetingId) return
      setMessages((current) => mergeMessages(current, [message]))
    }
    const handleAdmissionRequested = (event) => {
      if (event.meetingId !== meetingId) return
      callbacksRef.current.onAdmissionRequested?.(event.participant)
      callbacksRef.current.onWaitingRoomUpdated?.(event)
    }
    const handleWaitingRoomUpdated = (event) => {
      if (event.meetingId === meetingId) callbacksRef.current.onWaitingRoomUpdated?.(event)
    }
    const handleParticipantRemoved = (event) => {
      if (event.meetingId === meetingId) callbacksRef.current.onParticipantRemoved?.(event)
    }
    const handleMeetingLockChanged = (event) => {
      if (event.meetingId === meetingId) callbacksRef.current.onMeetingLockChanged?.(event)
    }
    const handleAdmissionApproved = (event) => {
      if (event.meetingId === meetingId) callbacksRef.current.onAdmissionApproved?.(event)
    }
    const handleAdmissionRejected = (event) => {
      if (event.meetingId === meetingId) callbacksRef.current.onAdmissionRejected?.(event)
    }
    const handleMeetingEnded = (event) => {
      if (event.meetingId === meetingId) callbacksRef.current.onMeetingEnded?.(event)
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('connect_error', handleConnectError)
    socket.on('participant-joined', handleParticipantJoined)
    socket.on('participant-updated', handleParticipantUpdated)
    socket.on('participant-left', handleParticipantLeft)
    socket.on('participant-removed', handleParticipantRemoved)
    socket.on('receive-message', handleReceiveMessage)
    socket.on('admission-requested', handleAdmissionRequested)
    socket.on('waiting-room-updated', handleWaitingRoomUpdated)
    socket.on('meeting-lock-changed', handleMeetingLockChanged)
    socket.on('admission-approved', handleAdmissionApproved)
    socket.on('admission-rejected', handleAdmissionRejected)
    socket.on('meeting-ended', handleMeetingEnded)
    socket.connect()

    return () => {
      active = false
      socket.removeAllListeners()
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [enabled, meetingId, mode])

  const emit = useCallback(
    (eventName, payload = {}) => {
      const socket = socketRef.current
      if (!socket?.connected) return Promise.reject(new Error('The meeting is not connected.'))

      return new Promise((resolve, reject) => {
        socket.timeout(8000).emit(eventName, { ...payload, meetingId }, (timeoutError, response) => {
          if (timeoutError) {
            reject(new Error('The meeting connection timed out. Please try again.'))
          } else if (!response?.ok) {
            reject(toSocketError(response))
          } else {
            resolve(response.data)
          }
        })
      })
    },
    [meetingId],
  )

  const sendMessage = useCallback(
    async ({ message, clientMessageId }) => {
      const savedMessage = await emit('send-message', { message, clientMessageId })
      setMessages((current) => mergeMessages(current, [savedMessage]))
      return savedMessage
    },
    [emit],
  )

  return { connected, error, emit, messages, participants, sendMessage }
}
