import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { RiRefreshLine, RiShieldKeyholeLine } from '@remixicon/react'
import Button from './Button.jsx'
import Card from './Card.jsx'
import Loader from './Loader.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

export default function ProtectedRoute() {
  const { user, loading, error, refreshCurrentUser } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-surface px-4">
        <Loader label="Verifying your account..." />
      </main>
    )
  }

  if (error) {
    return (
      <main className="grid min-h-screen place-items-center bg-surface px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <span className="mx-auto inline-flex size-12 items-center justify-center rounded-xl bg-warning-50 text-warning-700">
            <RiShieldKeyholeLine className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-semibold text-ink">Unable to verify your session</h1>
          <p className="mt-2 text-sm leading-6 text-ink-muted">{error}</p>
          <Button
            className="mt-5"
            icon={RiRefreshLine}
            onClick={refreshCurrentUser}
          >
            Try again
          </Button>
        </Card>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
