import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { RiEyeLine, RiEyeOffLine, RiMailLine } from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Input from '../components/common/Input.jsx'
import Loader from '../components/common/Loader.jsx'
import Toast from '../components/common/Toast.jsx'
import AuthLayout from '../components/layout/AuthLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

export default function Login() {
  const { login, loading: authLoading, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')

  if (authLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-surface px-4">
        <Loader label="Checking your session..." />
      </main>
    )
  }
  if (user) return <Navigate to="/dashboard" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (!password) nextErrors.password = 'Enter your password.'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      const destination = location.state?.from
      navigate(
        destination?.pathname?.startsWith('/') && !destination.pathname.startsWith('//')
          ? destination
          : '/dashboard',
        { replace: true, state: { notice: 'Welcome back.' } },
      )
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to sign in. Please try again.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const visibilityToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((visible) => !visible)}
      aria-label={showPassword ? 'Hide password' : 'Show password'}
      aria-pressed={showPassword}
      className="ui-focus inline-flex size-8 items-center justify-center rounded-lg text-ink-muted transition hover:text-ink"
    >
      {showPassword ? (
        <RiEyeOffLine className="size-5" aria-hidden="true" />
      ) : (
        <RiEyeLine className="size-5" aria-hidden="true" />
      )}
    </button>
  )

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to OneRoom"
      description="Enter your account details to continue to your workspace."
    >
      <Toast
        open={Boolean(formError)}
        variant="error"
        message={formError}
        onDismiss={() => setFormError('')}
        className="mb-5"
      />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Input
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          icon={RiMailLine}
          error={errors.email}
          required
        />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          trailing={visibilityToggle}
          error={errors.password}
          required
        />
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        New to OneRoom?{' '}
        <Link to="/signup" className="ui-focus rounded font-semibold text-brand-700 hover:text-brand-800">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  )
}
