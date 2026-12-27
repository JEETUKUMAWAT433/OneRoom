import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import authService from '../services/authService.js'
import { useTheme } from './ThemeContext.jsx'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

const AuthContext = createContext(null)

function syncDevicePreferences(user) {
  try {
    localStorage.setItem(
      'meetsphere:device-preferences',
      JSON.stringify(user.preferences?.devices || {}),
    )
  } catch {
    // The API remains the source of truth when browser storage is unavailable.
  }
}

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { setTheme } = useTheme()
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [logoutPending, setLogoutPending] = useState(false)
  const authOperationId = useRef(0)

  const refreshCurrentUser = useCallback(async () => {
    const operationId = ++authOperationId.current
    setStatus('loading')
    setError('')
    try {
      const currentUser = await authService.getCurrentUser()
      if (operationId !== authOperationId.current) return null
      setUser(currentUser)
      if (currentUser.preferences?.theme) setTheme(currentUser.preferences.theme)
      syncDevicePreferences(currentUser)
      setStatus('authenticated')
      return currentUser
    } catch (requestError) {
      if (operationId !== authOperationId.current) return null
      if (requestError.response?.status === 401) {
        setUser(null)
        setStatus('unauthenticated')
        return null
      }
      setUser(null)
      setStatus('error')
      setError(getApiErrorMessage(requestError, 'Unable to verify your session. Please try again.'))
      return null
    }
  }, [setTheme])

  useEffect(() => {
    refreshCurrentUser()
  }, [refreshCurrentUser])

  useEffect(() => {
    if (logoutPending && location.pathname === '/') {
      setUser(null)
      setStatus('unauthenticated')
      setError('')
      setLogoutPending(false)
    }
  }, [location.pathname, logoutPending])

  const login = useCallback(async (credentials) => {
    const operationId = ++authOperationId.current
    const authenticatedUser = await authService.login(credentials)
    if (operationId !== authOperationId.current) return authenticatedUser
    setUser(authenticatedUser)
    if (authenticatedUser.preferences?.theme) setTheme(authenticatedUser.preferences.theme)
    syncDevicePreferences(authenticatedUser)
    setStatus('authenticated')
    setError('')
    setLogoutPending(false)
    return authenticatedUser
  }, [setTheme])

  const register = useCallback(async (credentials) => {
    const operationId = ++authOperationId.current
    const authenticatedUser = await authService.register(credentials)
    if (operationId !== authOperationId.current) return authenticatedUser
    setUser(authenticatedUser)
    if (authenticatedUser.preferences?.theme) setTheme(authenticatedUser.preferences.theme)
    syncDevicePreferences(authenticatedUser)
    setStatus('authenticated')
    setError('')
    setLogoutPending(false)
    return authenticatedUser
  }, [setTheme])

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser)
    if (updatedUser.preferences?.theme) setTheme(updatedUser.preferences.theme)
    syncDevicePreferences(updatedUser)
  }, [setTheme])

  const logout = useCallback(async () => {
    const operationId = ++authOperationId.current
    await authService.logout()
    if (operationId !== authOperationId.current) return
    setLogoutPending(true)
    navigate('/', { replace: true })
  }, [navigate])

  const value = useMemo(
    () => ({
      user,
      loading: status === 'loading',
      error,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshCurrentUser,
      updateUser,
    }),
    [user, status, error, login, register, logout, refreshCurrentUser, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return context
}
