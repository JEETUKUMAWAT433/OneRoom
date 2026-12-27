import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/common/ProtectedRoute.jsx'
import Loader from './components/common/Loader.jsx'
import Dashboard from './pages/Dashboard.jsx'
import DashboardSection from './pages/DashboardSection.jsx'
import CreateMeeting from './pages/CreateMeeting.jsx'
import ScheduleMeeting from './pages/ScheduleMeeting.jsx'
import MeetingHistory from './pages/MeetingHistory.jsx'
import Profile from './pages/Profile.jsx'
import Settings from './pages/Settings.jsx'
import LandingPage from './pages/LandingPage.jsx'
import JoinMeeting from './pages/JoinMeeting.jsx'
import Login from './pages/Login.jsx'
import MeetingLobby from './pages/MeetingLobby.jsx'
import MeetingWaitingRoom from './pages/MeetingWaitingRoom.jsx'
import Register from './pages/Register.jsx'

const Guide = lazy(() => import('./pages/Guide.jsx'))
const Contact = lazy(() => import('./pages/Contact.jsx'))
const MeetingRoom = lazy(() => import('./pages/MeetingRoom.jsx'))

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      
      <Route
        path="/guide"
        element={
          <Suspense fallback={<div className="grid min-h-screen place-items-center"><Loader label="Opening guide..." /></div>}>
            <Guide />
          </Suspense>
        }
      />

      <Route
        path="/contact"
        element={
          <Suspense fallback={<div className="grid min-h-screen place-items-center"><Loader label="Opening contact page..." /></div>}>
            <Contact />
          </Suspense>
        }
      />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Register />} />
      <Route path="/meetings/join" element={<JoinMeeting />} />
      <Route path="/meetings/:meetingId/lobby" element={<MeetingLobby />} />
      <Route path="/meetings/:meetingId/waiting-room" element={<MeetingWaitingRoom />} />
      <Route
        path="/meetings/:meetingId/room"
        element={
          <Suspense fallback={<div className="grid min-h-screen place-items-center"><Loader label="Opening meeting..." /></div>}>
            <MeetingRoom />
          </Suspense>
        }
      />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/meetings/new" element={<CreateMeeting />} />
        <Route path="/meetings/schedule" element={<ScheduleMeeting />} />
        <Route path="/meetings/:meetingId/edit" element={<ScheduleMeeting />} />
        <Route path="/meetings/history" element={<MeetingHistory />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
