import { useCallback, useEffect, useRef, useState } from 'react'

export function useAutoSave({ storageKey, onSaveFn, debounceMs = 1300 }) {
  const [saveStatus, setSaveStatus] = useState('saved') // saved | saving | unsaved | failed | local_only
  const [lastSavedAt, setLastSavedAt] = useState(null)

  const timerRef = useRef(null)
  const retryTimerRef = useRef(null)
  const inFlightRef = useRef(false)
  const pendingPayloadRef = useRef(null)
  const seqRef = useRef(0)

  const writeLocalDraft = useCallback(
    (payload) => {
      if (!storageKey || !payload) return
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ updatedAt: Date.now(), payload })
        )
      } catch {
        // Ignore quota errors
      }
    },
    [storageKey]
  )

  const clearLocalDraft = useCallback(() => {
    if (!storageKey) return
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Ignore
    }
  }, [storageKey])

  const readLocalDraft = useCallback(() => {
    if (!storageKey) return null
    try {
      const raw = localStorage.getItem(storageKey)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }, [storageKey])

  const executeSave = useCallback(
    async (payload, isRetry = false) => {
      if (!payload) return false
      if (inFlightRef.current) {
        pendingPayloadRef.current = payload
        return false
      }

      inFlightRef.current = true
      const mySeq = ++seqRef.current
      setSaveStatus('saving')

      try {
        await onSaveFn(payload)
        if (seqRef.current === mySeq && !pendingPayloadRef.current) {
          setSaveStatus('saved')
          setLastSavedAt(new Date())
          clearLocalDraft()
        }
        return true
      } catch {
        writeLocalDraft(payload)
        setSaveStatus(navigator.onLine ? 'failed' : 'local_only')
        if (!isRetry) {
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
          retryTimerRef.current = setTimeout(() => {
            if (pendingPayloadRef.current || payload) {
              executeSave(pendingPayloadRef.current || payload, true)
            }
          }, 5000)
        }
        return false
      } finally {
        inFlightRef.current = false
        if (pendingPayloadRef.current) {
          const queued = pendingPayloadRef.current
          pendingPayloadRef.current = null
          executeSave(queued)
        }
      }
    },
    [onSaveFn, clearLocalDraft, writeLocalDraft]
  )

  const scheduleAutoSave = useCallback(
    (payload) => {
      seqRef.current += 1
      writeLocalDraft(payload)
      setSaveStatus('unsaved')
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        executeSave(payload)
      }, debounceMs)
    },
    [debounceMs, executeSave, writeLocalDraft]
  )

  const saveNow = useCallback(
    async (payload) => {
      if (timerRef.current) clearTimeout(timerRef.current)
      return executeSave(payload)
    },
    [executeSave]
  )

  useEffect(() => {
    const handleOnline = () => {
      const draft = readLocalDraft()
      if (draft?.payload) {
        executeSave(draft.payload, true)
      }
    }
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('online', handleOnline)
      if (timerRef.current) clearTimeout(timerRef.current)
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
    }
  }, [executeSave, readLocalDraft])

  return {
    saveStatus,
    lastSavedAt,
    scheduleAutoSave,
    saveNow,
    readLocalDraft,
    clearLocalDraft,
  }
}
