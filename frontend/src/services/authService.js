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
}

export default authService
