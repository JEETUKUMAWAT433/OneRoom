import { useEffect, useMemo, useRef, useState } from 'react'
import { RiChat3Line, RiSendPlane2Line } from '@remixicon/react'
import Button from '../common/Button.jsx'
import Input from '../common/Input.jsx'
import Loader from '../common/Loader.jsx'
import meetingService from '../../services/meetingService.js'
import getApiErrorMessage from '../../utils/getApiErrorMessage.js'

function mergeMessages(...groups) {
  const messagesById = new Map()
  groups.flat().forEach((message) => messagesById.set(message.id, message))
  return [...messagesById.values()].sort((first, second) => {
    const timeDifference = Date.parse(first.createdAt) - Date.parse(second.createdAt)
    return timeDifference || first.id.localeCompare(second.id)
  })
}

function formatMessageTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function ChatPanel({ meetingId, connected, messages, onSend }) {
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [historyAttempt, setHistoryAttempt] = useState(0)
  const [message, setMessage] = useState('')
  const [sendError, setSendError] = useState('')
  const [sending, setSending] = useState(false)
  const messageEndRef = useRef(null)
  const pendingSubmission = useRef(null)
  const hasLoadedHistory = useRef(false)
  const visibleMessages = useMemo(() => mergeMessages(history, messages), [history, messages])

  useEffect(() => {
    if (!connected && hasLoadedHistory.current) return undefined
    const controller = new AbortController()
    let active = true
    setHistoryError('')
    if (!hasLoadedHistory.current) setHistoryLoading(true)

    meetingService
      .getChatHistory(meetingId, controller.signal)
      .then((loadedMessages) => {
        if (!active) return
        setHistory(loadedMessages)
        hasLoadedHistory.current = true
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) {
          setHistoryError(getApiErrorMessage(error, 'Unable to load meeting chat history.'))
        }
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [connected, historyAttempt, meetingId])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [visibleMessages])

  async function sendMessage(event) {
    event.preventDefault()
    const content = message.trim()
    if (!content || sending || !connected) return

    setSending(true)
    setSendError('')
    try {
      const submission = pendingSubmission.current?.message === content
        ? pendingSubmission.current
        : { message: content, clientMessageId: globalThis.crypto.randomUUID() }
      pendingSubmission.current = submission
      await onSend({
        message: content,
        clientMessageId: submission.clientMessageId,
      })
      setMessage('')
      pendingSubmission.current = null
    } catch (error) {
      setSendError(error.message || 'Unable to send this message. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {historyError && (
        <div className="mb-3 rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
          <p role="alert">{historyError}</p>
          <button
            type="button"
            className="ui-focus mt-2 font-semibold underline"
            onClick={() => setHistoryAttempt((attempt) => attempt + 1)}
          >
            Retry loading chat
          </button>
        </div>
      )}
      <div
        className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-xl bg-surface-muted p-3"
        aria-label="Meeting messages"
        aria-live="polite"
        aria-busy={historyLoading && visibleMessages.length === 0}
      >
        {historyLoading && visibleMessages.length === 0 ? (
          <div className="grid min-h-40 place-items-center">
            <Loader label="Loading meeting chat..." />
          </div>
        ) : historyError && visibleMessages.length === 0 ? (
          <div className="grid min-h-40 place-items-center px-2 text-center text-sm text-danger-700">
            Chat history could not be loaded. Use the retry button above.
          </div>
        ) : visibleMessages.length === 0 ? (
          <div className="grid min-h-40 place-items-center px-2 text-center">
            <div>
              <RiChat3Line className="mx-auto size-6 text-ink-muted" aria-hidden="true" />
              <p className="mt-2 text-sm text-ink-muted">
                No messages yet. Start the conversation.
              </p>
            </div>
          </div>
        ) : (
          visibleMessages.map((item) => (
            <article key={item.id} className="rounded-xl border border-line bg-surface-card p-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-semibold text-ink">{item.senderName}</p>
                <time
                  dateTime={item.createdAt}
                  title={formatMessageTime(item.createdAt)}
                  className="shrink-0 text-xs text-ink-muted"
                >
                  {new Intl.DateTimeFormat(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                  }).format(new Date(item.createdAt))}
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
      {sendError && (
        <p className="mt-2 text-sm text-danger-700" role="alert">
          {sendError}
        </p>
      )}
      <form onSubmit={sendMessage} className="mt-4 flex shrink-0 items-end gap-2">
        <Input
          label="Message"
          name="message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={1000}
          placeholder="Write a message..."
          autoComplete="off"
          disabled={!connected || sending}
          className="min-w-0 flex-1"
        />
        <Button
          type="submit"
          size="sm"
          icon={RiSendPlane2Line}
          aria-label="Send message"
          disabled={!connected || !message.trim()}
          loading={sending}
          className="mb-0.5"
        >
          Send
        </Button>
      </form>
    </div>
  )
}
