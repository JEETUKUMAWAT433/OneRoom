import { io } from 'socket.io-client'
import meetingService from './meetingService.js'

function getSocketOrigin() {
  return new URL(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').origin
}

export function createMeetingSocket(meetingId) {
  return io(getSocketOrigin(), {
    autoConnect: false,
    withCredentials: true,
    reconnection: true,
    auth: (callback) => {
      const accessToken = meetingService.getAccessToken(meetingId)
      callback({ meetingId, ...(accessToken ? { meetingAccessToken: accessToken } : {}) })
    },
  })
}
