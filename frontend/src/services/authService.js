import api from './api.js'

const authService = {
  async register(credentials) {
    const response = await api.post('/auth/register', credentials)
    return response.data.data.user
  },

  async login(credentials) {
    const response = await api.post('/auth/login', credentials)
    return response.data.data.user
  },

  async logout() {
    await api.post('/auth/logout')
  },

  async getCurrentUser() {
    const response = await api.get('/auth/me')
    return response.data.data.user
  },

  async updateProfile(details) {
    const response = await api.patch('/auth/profile', details)
    return response.data.data.user
  },

  async updatePreferences(preferences) {
    const response = await api.put('/auth/settings', preferences)
    return response.data.data.user
  },

  async getNotifications() {
    const response = await api.get('/auth/notifications')
    return response.data.data.notifications
  },

  async markNotificationRead(notificationId) {
    const response = await api.patch(
      `/auth/notifications/${encodeURIComponent(notificationId)}/read`,
    )
    return response.data.data.notification
  },
}

export default authService
