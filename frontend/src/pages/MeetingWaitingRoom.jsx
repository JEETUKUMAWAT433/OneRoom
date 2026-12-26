import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RiTimeLine } from '@remixicon/react'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import Loader from '../components/common/Loader.jsx'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import useMeetingSocket from '../hooks/useMeetingSocket.js'
import meetingService from '../services/meetingService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

export default function MeetingWaitingRoom() {
  const { meetingId } = useParams()
  const navigate = useNavigate()
  const [meetingTitle, setMeetingTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [denied, setDenied] = useState(false)
  const [meetingEnded, setMeetingEnded] = useState(false)
  const [retry, setRetry] = useState(0)

  const handleAdmissionApproved = useCallback(() => {
    navigate(`/meetings/${encodeURIComponent(meetingId)}/lobby`, { replace: true })
  }, [meetingId, navigate])
  const handleAdmissionRejected = useCallback(() => {
    meetingService.clearAccessToken(meetingId)
    setDenied(true)
    setLoading(false)
  }, [meetingId])
  const handleMeetingEnded = useCallback(() => {
    meetingService.clearAccessToken(meetingId)
    setMeetingEnded(true)
    setLoading(false)
  }, [meetingId])
  const meetingSocket = useMeetingSocket({
    meetingId,
    mode: 'waiting',
    enabled: Boolean(meetingService.getAccessToken(meetingId)) && !denied,
    onAdmissionApproved: handleAdmissionApproved,
    onAdmissionRejected: handleAdmissionRejected,
    onMeetingEnded: handleMeetingEnded,
  })

  useEffect(() => {
    if (denied || meetingEnded) return undefined
    let cancelled = false
    let timer

    async function checkAdmission() {
      try {
        const result = await meetingService.getJoinStatus(meetingId)
        if (cancelled) return
        setMeetingTitle(result.meetingTitle)
        setLoading(false)
        if (result.admissionStatus === 'admitted') {
          navigate(`/meetings/${encodeURIComponent(meetingId)}/lobby`, { replace: true })
        } else if (result.admissionStatus === 'denied') {
          meetingService.clearAccessToken(meetingId)
          setDenied(true)
        } else {
          timer = window.setTimeout(checkAdmission, 3000)
        }
      } catch (requestError) {
        if (cancelled) return
        if (requestError.response?.status === 401 || requestError.response?.status === 410) {
          meetingService.clearAccessToken(meetingId)
        }
        setError(getApiErrorMessage(requestError, 'Unable to check your admission status.'))
        setLoading(false)
      }
    }

    if (!meetingService.getAccessToken(meetingId)) {
      setError('Your meeting access session is missing. Join the meeting again.')
      setLoading(false)
    } else {
      setError('')
      setLoading(true)
      checkAdmission()
    }

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [denied, meetingEnded, meetingId, navigate, retry])

  return (
    <PublicLayout className="grid place-items-center">
      <Card className="w-full max-w-xl">
        {loading ? (
          <div className="grid min-h-56 place-items-center">
            <Loader label="Checking waiting-room status..." />
          </div>
        ) : meetingEnded ? (
          <EmptyState
            icon={RiTimeLine}
            title="This meeting has ended"
            description="The host ended the meeting before admitting you."
            action={
              <Button onClick={() => navigate('/meetings/join', { replace: true })}>
                Join another meeting
              </Button>
            }
          />
        ) : denied ? (
          <EmptyState
            icon={RiTimeLine}
            title="The host could not admit you"
            description="You can contact the host or try joining another meeting."
            action={
              <Button
                onClick={() => {
                  meetingService.clearAccessToken(meetingId)
                  navigate('/meetings/join', { replace: true })
                }}
              >
                Join another meeting
              </Button>
            }
          />
        ) : error ? (
          <EmptyState
            icon={RiTimeLine}
            title="Unable to check admission"
            description={error}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>
                  Try again
                </Button>
                <Link
                  to="/meetings/join"
                  className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-line px-4 text-sm font-medium text-ink transition hover:bg-surface-muted"
                >
                  Join another meeting
                </Link>
              </div>
            }
          />
        ) : (
          <EmptyState
            icon={RiTimeLine}
            title="Waiting for the host"
            description={`Your request to join${meetingTitle ? ` ${meetingTitle}` : ' this meeting'} is pending. ${meetingSocket.connected ? 'The host response will appear immediately.' : 'This page will check for the host response automatically.'}`}
          />
        )}
      </Card>
    </PublicLayout>
  )
}
