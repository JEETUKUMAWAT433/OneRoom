import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { RiEyeLine, RiEyeOffLine, RiMailLine, RiUserLine } from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Input from '../components/common/Input.jsx'
import Loader from '../components/common/Loader.jsx'
import Toast from '../components/common/Toast.jsx'
import AuthLayout from '../components/layout/AuthLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

export default function Register() {
  const { register, loading: authLoading, user } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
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
    if (name.trim().length < 2) nextErrors.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (password.length < 8) nextErrors.password = 'Use at least 8 characters.'
    if (new TextEncoder().encode(password).length > 72) {
      nextErrors.password = 'Password must not exceed 72 UTF-8 bytes.'
    }
    if (!confirmPassword) nextErrors.confirmPassword = 'Confirm your password.'
    else if (confirmPassword !== password) nextErrors.confirmPassword = 'Passwords do not match.'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      })
      navigate('/dashboard', { replace: true, state: { notice: 'Your account is ready.' } })
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to create your account. Please try again.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  function passwordToggle(visible, setVisible, label) {
    return (
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={`${visible ? 'Hide' : 'Show'} ${label}`}
        aria-pressed={visible}
        className="ui-focus inline-flex size-8 items-center justify-center rounded-lg text-ink-muted transition hover:text-ink"
      >
        {visible ? (
          <RiEyeOffLine className="size-5" aria-hidden="true" />
        ) : (
          <RiEyeLine className="size-5" aria-hidden="true" />
        )}
      </button>
    )
  }

  return (
    <AuthLayout
      eyebrow="Create your account"
      title="Get started with OneRoom"
      description="Create an account to access your OneRoom workspace."
    >
      <Toast
        open={Boolean(formError)}
        variant="error"
        message={formError}
        onDismiss={() => setFormError('')}
        className="mb-5"
      />
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Full name"
          type="text"
          name="name"
          autoComplete="name"
          placeholder="Alex Morgan"
          value={name}
          onChange={(event) => setName(event.target.value)}
          icon={RiUserLine}
          error={errors.name}
          required
        />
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
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          trailing={passwordToggle(showPassword, setShowPassword, 'password')}
          error={errors.password}
          required
        />
        <Input
          label="Confirm password"
          type={showConfirmPassword ? 'text' : 'password'}
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          trailing={passwordToggle(showConfirmPassword, setShowConfirmPassword, 'confirm password')}
          error={errors.confirmPassword}
          required
        />
        <Button type="submit" size="lg" loading={isSubmitting} className="w-full !mt-6">
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to="/login" className="ui-focus rounded font-semibold text-brand-700 hover:text-brand-800">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
