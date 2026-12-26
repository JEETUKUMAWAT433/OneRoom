import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RiChat3Line, RiCloseLine, RiSendPlane2Line, RiVideoChatLine } from '@remixicon/react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import Input from '../components/common/Input.jsx'
import Loader from '../components/common/Loader.jsx'
import Toast from '../components/common/Toast.jsx'
import DashboardLayout from '../components/layout/DashboardLayout.jsx'
import PublicLayout from '../components/layout/PublicLayout.jsx'
import MeetingParticipantsPanel from '../components/meeting/MeetingParticipantsPanel.jsx'
import MeetingProvider from '../components/meeting/MeetingProvider.jsx'
import MeetingSettingsPanel from '../components/meeting/MeetingSettingsPanel.jsx'
import MeetingStage from '../components/meeting/MeetingStage.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import useMeeting from '../hooks/useMeeting.js'
import useMeetingSocket from '../hooks/useMeetingSocket.js'
import meetingService from '../services/meetingService.js'

function formatMessageTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

export default function MeetingRoom() {
  const { meetingId } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { meeting, loading, error } = useMeeting(meetingId)
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [sending, setSending] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [ending, setEnding] = useState(false)
  const [meetingEnded, setMeetingEnded] = useState(false)
  const [activePanel, setActivePanel] = useState(null)
  const [endDialogOpen, setEndDialogOpen] = useState(false)
  const messageEndRef = useRef(null)
  const Layout = isAuthenticated ? DashboardLayout : PublicLayout
  const handleMeetingEnded = () => {
    setMeetingEnded(true)
    setActivePanel(null)
  }
  const meetingSocket = useMeetingSocket({
    meetingId,
    mode: 'member',
    enabled: Boolean(meeting?.status === 'active' && (!meetingEnded || ending)),
    onMeetingEnded: handleMeetingEnded,
  })

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [meetingSocket.messages])

  async function sendMessage(event) {
    event.preventDefault()
    const content = message.trim()
    if (!content || sending) return
    setSending(true)
    setActionError('')
    try {
      await meetingSocket.emit('send-message', { message: content })
      setMessage('')
    } catch (sendError) {
      setActionError(sendError.message)
    } finally {
      setSending(false)
    }
  }

  async function leaveMeeting() {
    if (leaving) return
    setLeaving(true)
    try {
      if (meetingSocket.connected) {
        await meetingSocket.emit('leave-meeting')
      }
    } catch (leaveError) {
      console.warn(
        'The meeting leave event failed; socket disconnection will complete participant cleanup.',
        leaveError,
      )
    } finally {
      meetingService.clearAccessToken(meetingId)
      navigate(isAuthenticated ? '/dashboard' : '/meetings/join', { replace: true })
    }
  }

  async function endMeeting() {
    setActionError('')
    setEnding(true)
    try {
      await meetingSocket.emit('end-meeting')
      setMeetingEnded(true)
      setEndDialogOpen(false)
    } catch (endError) {
      setActionError(endError.message)
    } finally {
      setEnding(false)
    }
  }

  function togglePanel(panel) {
    setActivePanel((current) => (current === panel ? null : panel))
  }

  const ended = meetingEnded || meeting?.status === 'ended'

  return (
    <Layout className="max-w-screen-2xl">
      {loading ? (
        <div className="grid min-h-72 place-items-center">
          <Loader label="Opening meeting..." />
        </div>
      ) : error || !meeting ? (
        <Card className="max-w-2xl">
          <EmptyState
            icon={RiVideoChatLine}
            title="Unable to open this meeting"
            description={error || 'Meeting details are unavailable.'}
            action={
              <Link
                to={isAuthenticated ? '/dashboard' : '/meetings/join'}
                className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-line px-4 text-sm font-medium text-ink transition hover:bg-surface-muted"
              >
                {isAuthenticated ? 'Back to dashboard' : 'Join another meeting'}
              </Link>
            }
          />
        </Card>
      ) : ended ? (
        <Card className="max-w-2xl">
          <EmptyState
            icon={RiVideoChatLine}
            title="This meeting has ended"
            description="The host ended the meeting. You can return to your dashboard or join another meeting."
            action={
              <Link
                to={isAuthenticated ? '/dashboard' : '/meetings/join'}
                className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
              >
                {isAuthenticated ? 'Back to dashboard' : 'Join another meeting'}
              </Link>
            }
          />
        </Card>
      ) : meeting.status !== 'active' ? (
        <Card className="max-w-3xl">
          <EmptyState
            icon={RiVideoChatLine}
            title="This meeting has not started"
            description="Open the pre-join lobby to review the details and start this meeting."
            action={
              <Link
                to={`/meetings/${encodeURIComponent(meeting.meetingId)}/lobby`}
                className="ui-focus inline-flex min-h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
              >
                Open pre-join lobby
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-brand-600">Meeting room</p>
              <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {meeting.title}
              </h1>
              <p className="mt-2 text-sm text-ink-muted">
                Live audio and video are powered by LiveKit.
              </p>
            </div>
            <Badge variant={meetingSocket.connected ? 'success' : 'warning'} dot>
              {meetingSocket.connected ? 'Meeting chat connected' : 'Reconnecting chat'}
            </Badge>
          </header>

          {(meetingSocket.error || actionError) && (
            <Toast
              variant="error"
              message={actionError || meetingSocket.error}
              onDismiss={() => setActionError('')}
              className="mb-5"
            />
          )}

          <MeetingProvider key={meetingId} meetingId={meetingId}>
            <div
              className={`grid items-start gap-4 ${activePanel ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : 'grid-cols-1'}`}
            >
              <MeetingStage
                activePanel={activePanel}
                onPanelToggle={togglePanel}
                onLeave={leaveMeeting}
                onEnd={() => setEndDialogOpen(true)}
                isHost={meeting.isHost}
                canEnd={meetingSocket.connected}
                leaving={leaving}
                ending={ending}
              />

              {activePanel && (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 z-30 bg-slate-950/45 max-lg:block lg:hidden"
                    aria-label="Close meeting panel"
                    onClick={() => setActivePanel(null)}
                  />
                  <Card
                    padding="md"
                    className="flex h-[min(70vh,42rem)] min-h-[24rem] flex-col overflow-hidden max-lg:fixed max-lg:inset-x-3 max-lg:bottom-3 max-lg:z-40 max-lg:h-[min(72vh,42rem)] max-lg:shadow-2xl lg:sticky lg:top-5"
                    aria-label={`${activePanel} panel`}
                  >
                    <div className="mb-4 flex shrink-0 items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-brand-600">
                          In this meeting
                        </p>
                        <h2 className="mt-1 text-lg font-semibold capitalize text-ink">
                          {activePanel === 'settings' ? 'Settings' : activePanel}
                        </h2>
                      </div>
                      <button
                        type="button"
                        className="ui-focus grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted transition hover:bg-surface-muted hover:text-ink"
                        aria-label="Close meeting panel"
                        onClick={() => setActivePanel(null)}
                      >
                        <RiCloseLine className="size-5" aria-hidden="true" />
                      </button>
                    </div>

                    {activePanel === 'chat' ? (
                      <div className="flex min-h-0 flex-1 flex-col">
                        <div
                          className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-xl bg-surface-muted p-3"
                          aria-label="Meeting messages"
                          aria-live="polite"
                        >
                          {meetingSocket.messages.length === 0 ? (
                            <div className="grid min-h-40 place-items-center px-2 text-center">
                              <div>
                                <RiChat3Line
                                  className="mx-auto size-6 text-ink-muted"
                                  aria-hidden="true"
                                />
                                <p className="mt-2 text-sm text-ink-muted">
                                  No messages yet. Start the conversation.
                                </p>
                              </div>
                            </div>
                          ) : (
                            meetingSocket.messages.map((item) => (
                              <article
                                key={item.id}
                                className="rounded-xl border border-line bg-surface-card p-3"
                              >
                                <div className="flex items-baseline justify-between gap-3">
                                  <p className="truncate text-sm font-semibold text-ink">
                                    {item.senderName}
                                  </p>
                                  <time
                                    dateTime={item.createdAt}
                                    className="shrink-0 text-xs text-ink-muted"
                                  >
                                    {formatMessageTime(item.createdAt)}
                                  </time>
                                </div>
                                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-ink">
                                  {item.message}
                                </p>
                              </article>
                            ))
                          )}
                          <div ref={messageEndRef} />
                        </div>
                        <form onSubmit={sendMessage} className="mt-4 flex shrink-0 items-end gap-2">
                          <Input
                            label="Message"
                            name="message"
                            value={message}
                            onChange={(event) => setMessage(event.target.value)}
                            maxLength={1000}
                            placeholder="Write a message..."
                            autoComplete="off"
                            disabled={!meetingSocket.connected || sending}
                            className="min-w-0 flex-1"
                          />
                          <Button
                            type="submit"
                            size="sm"
                            icon={RiSendPlane2Line}
                            aria-label="Send message"
                            disabled={!meetingSocket.connected || !message.trim()}
                            loading={sending}
                            className="mb-0.5"
                          >
                            Send
                          </Button>
                        </form>
                      </div>
                    ) : activePanel === 'participants' ? (
                      <MeetingParticipantsPanel />
                    ) : (
                      <MeetingSettingsPanel />
                    )}
                  </Card>
                </>
              )}
            </div>
          </MeetingProvider>

          <ConfirmDialog
            open={endDialogOpen}
            onClose={() => setEndDialogOpen(false)}
            onConfirm={endMeeting}
            title="End meeting for everyone?"
            description="This action will disconnect all participants from the meeting."
            message="Everyone will be removed from this meeting, and they will not be able to rejoin."
            confirmLabel="End meeting"
            loading={ending}
          />
        </>
      )}
    </Layout>
  )
}
