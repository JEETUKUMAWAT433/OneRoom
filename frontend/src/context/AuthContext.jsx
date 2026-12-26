import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import authService from '../services/authService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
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
  }, [])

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
    setStatus('authenticated')
    setError('')
    setLogoutPending(false)
    return authenticatedUser
  }, [])

  const register = useCallback(async (credentials) => {
    const operationId = ++authOperationId.current
    const authenticatedUser = await authService.register(credentials)
    if (operationId !== authOperationId.current) return authenticatedUser
    setUser(authenticatedUser)
    setStatus('authenticated')
    setError('')
    setLogoutPending(false)
    return authenticatedUser
  }, [])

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
    }),
    [user, status, error, login, register, logout, refreshCurrentUser],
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
