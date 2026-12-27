import api from './api.js'

function accessTokenKey(meetingId) {
  return `meetsphere:meeting-access:${meetingId}`
}

function joinPreferencesKey(meetingId) {
  return `meetsphere:meeting-join:${meetingId}`
}

function getAccessToken(meetingId) {
  return sessionStorage.getItem(accessTokenKey(meetingId))
}

function saveAccessToken(meetingId, token) {
  if (token) sessionStorage.setItem(accessTokenKey(meetingId), token)
}

function clearAccessToken(meetingId) {
  sessionStorage.removeItem(accessTokenKey(meetingId))
}

function saveJoinPreferences(meetingId, preferences) {
  sessionStorage.setItem(
    joinPreferencesKey(meetingId),
    JSON.stringify({
      audioEnabled: preferences.audioEnabled === true,
      videoEnabled: preferences.videoEnabled === true,
      audioDeviceId: preferences.audioDeviceId || '',
      videoDeviceId: preferences.videoDeviceId || '',
    }),
  )
}

function consumeJoinPreferences(meetingId) {
  const key = joinPreferencesKey(meetingId)
  const rawPreferences = sessionStorage.getItem(key)
  sessionStorage.removeItem(key)
  if (!rawPreferences) return null

  try {
    const preferences = JSON.parse(rawPreferences)
    if (
      typeof preferences.audioEnabled !== 'boolean' ||
      typeof preferences.videoEnabled !== 'boolean'
    ) {
      return null
    }
    return {
      audioEnabled: preferences.audioEnabled,
      videoEnabled: preferences.videoEnabled,
      audioDeviceId: typeof preferences.audioDeviceId === 'string' ? preferences.audioDeviceId : '',
      videoDeviceId: typeof preferences.videoDeviceId === 'string' ? preferences.videoDeviceId : '',
    }
  } catch {
    return null
  }
}

function accessHeaders(meetingId) {
  const token = getAccessToken(meetingId)
  return token ? { 'X-Meeting-Access-Token': token } : {}
}

const meetingService = {
  async createMeeting(details) {
    const response = await api.post('/meetings', details)
    return response.data.data.meeting
  },

  async updateScheduledMeeting(meetingId, details) {
    const response = await api.patch(
      `/meetings/${encodeURIComponent(meetingId)}`,
      details,
    )
    return response.data.data.meeting
  },

  async cancelScheduledMeeting(meetingId) {
    const response = await api.post(`/meetings/${encodeURIComponent(meetingId)}/cancel`)
    return response.data.data.meeting
  },

  async inviteMeetingParticipant(meetingId, email) {
    const response = await api.post(
      `/meetings/${encodeURIComponent(meetingId)}/invitations`,
      { email },
    )
    return response.data.data.invitation
  },

  async getMeetingHistory(filters = {}, signal) {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.set(key, String(value))
      }
    })
    const response = await api.get(`/meetings/history?${params.toString()}`, { signal })
    return response.data.data
  },

  async getMeeting(meetingId) {
    const response = await api.get(`/meetings/${encodeURIComponent(meetingId)}`, {
      headers: accessHeaders(meetingId),
    })
    return response.data.data.meeting
  },

  async joinMeeting(meetingId, details) {
    const response = await api.post(`/meetings/${encodeURIComponent(meetingId)}/join`, details)
    const result = response.data.data
    saveAccessToken(meetingId, result.accessToken)
    return result
  },

  async getJoinStatus(meetingId) {
    const response = await api.get(`/meetings/${encodeURIComponent(meetingId)}/join-status`, {
      headers: accessHeaders(meetingId),
    })
    return response.data.data
  },

  async getWaitingParticipants(meetingId) {
    const response = await api.get(
      `/meetings/${encodeURIComponent(meetingId)}/waiting-participants`,
    )
    return response.data.data.participants
  },

  async updateParticipantAdmission(meetingId, participantId, decision) {
    const response = await api.post(
      `/meetings/${encodeURIComponent(meetingId)}/participants/${encodeURIComponent(participantId)}/${decision}`,
    )
    return response.data.data.participant
  },

  async startMeeting(meetingId) {
    const response = await api.post(`/meetings/${encodeURIComponent(meetingId)}/start`)
    return response.data.data.meeting
  },

  async getLiveKitToken(meetingId, signal) {
    const response = await api.post(
      `/meetings/${encodeURIComponent(meetingId)}/livekit-token`,
      {},
      { headers: accessHeaders(meetingId), signal },
    )
    return response.data.data
  },

  async getChatHistory(meetingId, signal) {
    const response = await api.get(
      `/meetings/${encodeURIComponent(meetingId)}/messages`,
      { headers: accessHeaders(meetingId), signal },
    )
    return response.data.data.messages
  },

  getAccessToken,
  clearAccessToken,
  saveJoinPreferences,
  consumeJoinPreferences,
}

export default meetingService
