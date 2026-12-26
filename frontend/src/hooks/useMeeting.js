import { useCallback, useEffect, useRef, useState } from 'react'
import meetingService from '../services/meetingService.js'
import getApiErrorMessage from '../utils/getApiErrorMessage.js'

export default function useMeeting(meetingId) {
  const [meeting, setMeeting] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)

  const loadMeeting = useCallback(async () => {
    const currentRequestId = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const result = await meetingService.getMeeting(meetingId)
      if (currentRequestId === requestId.current) setMeeting(result)
    } catch (requestError) {
      if (currentRequestId === requestId.current) {
        setError(getApiErrorMessage(requestError, 'Unable to load this meeting. Please try again.'))
      }
    } finally {
      if (currentRequestId === requestId.current) setLoading(false)
    }
  }, [meetingId])

  useEffect(() => {
    loadMeeting()
    return () => {
      requestId.current += 1
    }
  }, [loadMeeting])

  return { meeting, loading, error, reload: loadMeeting }
}
