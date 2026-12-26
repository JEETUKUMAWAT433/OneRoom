import { useCallback, useState } from 'react'
import {
  RiCalendarScheduleLine,
  RiDashboardLine,
  RiHistoryLine,
  RiLoginBoxLine,
  RiLogoutBoxRLine,
  RiNotification3Line,
  RiSettings3Line,
  RiUserLine,
  RiVideoChatLine,
} from '@remixicon/react'
import { useNavigate } from 'react-router-dom'
import Avatar from '../common/Avatar.jsx'
import Dropdown from '../common/Dropdown.jsx'
import Toast from '../common/Toast.jsx'
import Footer from './Footer.jsx'
import Navbar from './Navbar.jsx'
import Sidebar from './Sidebar.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

const dashboardNavigation = [
  { to: '/dashboard', label: 'Dashboard', icon: RiDashboardLine, end: true },
  { to: '/meetings/new', label: 'New Meeting', icon: RiVideoChatLine, end: true },
  { to: '/meetings/join', label: 'Join Meeting', icon: RiLoginBoxLine, end: true },
  { to: '/meetings/schedule', label: 'Schedule Meeting', icon: RiCalendarScheduleLine, end: true },
  { to: '/meetings/history', label: 'Meeting History', icon: RiHistoryLine, end: true },
  { to: '/profile', label: 'Profile', icon: RiUserLine, end: true },
  { to: '/settings', label: 'Settings', icon: RiSettings3Line, end: true },
]

export default function DashboardLayout({
  children,
  navigation = dashboardNavigation,
  headerActions,
  footerContent,
  className = '',
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const closeSidebar = useCallback(() => setSidebarOpen(false), [])

  async function handleLogout() {
    setLogoutLoading(true)
    setLogoutError('')
    try {
      await logout()
    } catch {
      setLogoutError('Unable to log out. Please try again.')
    } finally {
      setLogoutLoading(false)
    }
  }

  const accountMenuItems = [
    { id: 'profile', label: 'Profile', icon: RiUserLine, onSelect: () => navigate('/profile') },
    { id: 'settings', label: 'Settings', icon: RiSettings3Line, onSelect: () => navigate('/settings') },
    { id: 'logout', label: 'Log out', icon: RiLogoutBoxRLine, onSelect: handleLogout, disabled: logoutLoading },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Navbar
        brandHref="/dashboard"
        navigation={[]}
        onMenuClick={() => setSidebarOpen(true)}
        actions={
          <div className="flex items-center gap-1.5 sm:gap-2">
            {headerActions}
            <Dropdown
              label="Notifications"
              showArrow={false}
              triggerClassName="size-10 min-h-10 justify-center !border-transparent !bg-transparent !p-0 !shadow-none hover:bg-surface-muted"
              trigger={<RiNotification3Line className="size-5" aria-hidden="true" />}
              items={[
                {
                  id: 'notifications-unavailable',
                  label: "Notifications aren't available yet.",
                  disabled: true,
                },
              ]}
            />
            <Dropdown
              label="User account menu"
              triggerClassName="min-h-10 !border-transparent !bg-transparent !px-1.5 !shadow-none hover:bg-surface-muted sm:!px-2"
              trigger={
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar name={user.name} src={user.avatar} size="sm" />
                  <span className="hidden max-w-32 truncate text-sm font-medium text-ink sm:inline">
                    {user.name}
                  </span>
                </span>
              }
              items={accountMenuItems}
            />
          </div>
        }
      />
      <div className="flex min-h-0 flex-1">
        <Sidebar
          items={navigation}
          open={sidebarOpen}
          onClose={closeSidebar}
          onLogout={handleLogout}
          logoutLoading={logoutLoading}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className={`mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 ${className}`}>
            {logoutError && (
              <Toast
                variant="error"
                message={logoutError}
                onDismiss={() => setLogoutError('')}
                className="mb-6"
              />
            )}
            {children}
          </main>
          <Footer>{footerContent}</Footer>
        </div>
      </div>
    </div>
  )
}
