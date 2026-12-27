import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RiNotification3Line } from '@remixicon/react'
import authService from '../../services/authService.js'
import getApiErrorMessage from '../../utils/getApiErrorMessage.js'
import Button from '../common/Button.jsx'
import Loader from '../common/Loader.jsx'

function formatNotificationTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function NotificationPanel() {
  const navigate = useNavigate()
  const containerRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    function closeOutside(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  useEffect(() => {
    if (!open) return undefined
    let active = true

    async function loadNotifications() {
      try {
        const result = await authService.getNotifications()
        if (active) {
          setNotifications(result)
          setError('')
        }
      } catch (loadError) {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load notifications.'))
      } finally {
        if (active) setLoading(false)
      }
    }

    setLoading(true)
    loadNotifications()
    const interval = window.setInterval(loadNotifications, 60_000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [open])

  const unreadCount = notifications.filter((item) => !item.readAt).length

  async function openNotification(notification) {
    if (!notification.readAt && !notification.id.startsWith('upcoming:')) {
      setBusyId(notification.id)
      try {
        const updated = await authService.markNotificationRead(notification.id)
        setNotifications((current) => current.map((item) =>
          item.id === updated.id ? { ...item, readAt: updated.readAt } : item,
        ))
      } catch (readError) {
        setError(getApiErrorMessage(readError, 'Unable to update this notification.'))
        setBusyId('')
        return
      }
      setBusyId('')
    }

    setOpen(false)
    if (notification.meetingId) {
      navigate(`/meetings/join?meetingId=${encodeURIComponent(notification.meetingId)}`)
    } else {
      navigate('/meetings/history')
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="ui-focus relative inline-flex size-10 min-h-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink"
      >
        <RiNotification3Line className="size-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 min-w-4 rounded-full bg-danger-600 px-1 text-[10px] font-semibold leading-4 text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section
          aria-label="Notifications"
          className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface-card shadow-card"
        >
          <header className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Notifications</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {unreadCount ? `${unreadCount} unread` : 'Meeting updates for your account'}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false)
                navigate('/settings')
              }}
            >
              Settings
            </Button>
          </header>
          <div className="max-h-[min(65vh,28rem)] overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="flex min-h-24 items-center justify-center"><Loader label="Loading notifications..." /></div>
            ) : error ? (
              <p role="alert" className="px-4 py-5 text-sm text-danger-600">{error}</p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-muted">You’re all caught up.</p>
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      disabled={busyId === notification.id}
                      onClick={() => openNotification(notification)}
                      className={`ui-focus block w-full px-4 py-3 text-left transition hover:bg-surface-muted ${notification.readAt ? '' : 'bg-brand-50/50 dark:bg-brand-900/10'}`}
                    >
                      <span className="flex items-start gap-2">
                        <span className={`mt-1.5 size-2 shrink-0 rounded-full ${notification.readAt ? 'bg-transparent' : 'bg-brand-600'}`} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-ink">{notification.title}</span>
                          <span className="mt-1 block text-sm leading-5 text-ink-muted">{notification.message}</span>
                          <span className="mt-1.5 block text-xs text-ink-muted">{formatNotificationTime(notification.createdAt)}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
