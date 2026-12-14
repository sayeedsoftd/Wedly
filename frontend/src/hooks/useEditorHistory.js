import { useCallback, useState } from 'react'

export function useEditorHistory(maxEntries = 40) {
  const [undoStack, setUndoStack] = useState([])
  const [redoStack, setRedoStack] = useState([])

  const recordSnapshot = useCallback(
    (snapshot) => {
      if (!snapshot) return
      setUndoStack((prev) => [...prev.slice(-(maxEntries - 1)), structuredClone(snapshot)])
      setRedoStack([])
    },
    [maxEntries]
  )

  const undo = useCallback(
    (currentState) => {
      if (undoStack.length === 0) return null
      const previous = undoStack[undoStack.length - 1]
      setUndoStack((prev) => prev.slice(0, -1))
      if (currentState) {
        setRedoStack((prev) => [...prev, structuredClone(currentState)])
      }
      return previous
    },
    [undoStack]
  )

  const redo = useCallback(
    (currentState) => {
      if (redoStack.length === 0) return null
      const next = redoStack[redoStack.length - 1]
      setRedoStack((prev) => prev.slice(0, -1))
      if (currentState) {
        setUndoStack((prev) => [...prev, structuredClone(currentState)])
      }
      return next
    },
    [redoStack]
  )

  const clearHistory = useCallback(() => {
    setUndoStack([])
    setRedoStack([])
  }, [])

  return {
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    recordSnapshot,
    undo,
    redo,
    clearHistory,
  }
}
