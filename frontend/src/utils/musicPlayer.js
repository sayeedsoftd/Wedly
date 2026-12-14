import { useCallback, useEffect, useRef, useState } from 'react'

export const MUSIC_PRESETS = [
  { id: 'soft-piano', label: 'Romantic Piano Chimes' },
  { id: 'harp-serenade', label: 'Garden Harp Serenade' },
  { id: 'bengali-tanpura', label: 'Traditional Flute & Tanpura' },
]

const PRESET_SCALES = {
  'soft-piano': [261.63, 329.63, 392.0, 493.88, 523.25, 392.0, 329.63, 293.66],
  'harp-serenade': [293.66, 369.99, 440.0, 554.37, 587.33, 440.0, 369.99, 329.63],
  'bengali-tanpura': [246.94, 329.63, 369.99, 440.0, 493.88, 440.0, 369.99, 329.63],
}

export function useInvitationMusic({ enabled = false, preset = 'soft-piano', customUrl = '' }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [musicError, setMusicError] = useState(null)

  const audioRef = useRef(null)
  const ctxRef = useRef(null)
  const timerRef = useRef(null)
  const stepRef = useRef(0)

  const stopPlayback = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      ctxRef.current.close().catch(() => {})
      ctxRef.current = null
    }
    setIsPlaying(false)
  }, [])

  useEffect(() => stopPlayback, [stopPlayback, customUrl, preset, enabled])

  const startSynthPreset = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) {
      setMusicError('Audio playback is unavailable in this browser.')
      return false
    }
    const ctx = new AudioCtx()
    ctxRef.current = ctx
    const notes = PRESET_SCALES[preset] || PRESET_SCALES['soft-piano']

    const playNote = () => {
      if (!ctxRef.current || ctxRef.current.state === 'closed') return
      const now = ctxRef.current.currentTime
      const osc = ctxRef.current.createOscillator()
      const gain = ctxRef.current.createGain()
      const freq = notes[stepRef.current % notes.length]
      stepRef.current += 1

      osc.type = preset === 'harp-serenade' ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(freq, now)
      gain.gain.setValueAtTime(0.001, now)
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.14)
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45)

      osc.connect(gain)
      gain.connect(ctxRef.current.destination)
      osc.start(now)
      osc.stop(now + 1.5)
    }

    playNote()
    timerRef.current = setInterval(playNote, 900)
    return true
  }, [preset])

  const toggleMusic = useCallback(async () => {
    if (!enabled) return
    setMusicError(null)

    if (isPlaying) {
      stopPlayback()
      return
    }

    if (customUrl && customUrl.trim()) {
      try {
        if (!audioRef.current || audioRef.current.src !== customUrl.trim()) {
          const audio = new Audio(customUrl.trim())
          audio.loop = true
          audio.volume = 0.45
          audioRef.current = audio
        }
        await audioRef.current.play()
        setIsPlaying(true)
        return
      } catch {
        setMusicError('Could not play custom audio URL; playing ambient melody instead.')
      }
    }

    const started = startSynthPreset()
    if (started) setIsPlaying(true)
  }, [enabled, isPlaying, customUrl, stopPlayback, startSynthPreset])

  return {
    isPlaying,
    musicError,
    toggleMusic,
    stopPlayback,
  }
}
