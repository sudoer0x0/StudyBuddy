'use client'

import { createContext, useContext, useRef, useState, useEffect, useCallback, ReactNode } from 'react'
import { getPomodoroMessage } from '@/lib/pomodoro-messages'

export type PomodoroPhase = 'work' | 'short_break' | 'long_break'

export interface PomodoroNotif {
  completedPhase: PomodoroPhase
  message: string
  actions?: { label: string; onClick: () => void; variant?: 'default' | 'outline' }[]
}

export interface PomodoroState {
  phase: PomodoroPhase
  running: boolean
  timeLeft: number
  sessions: number
  totalFocusSecs: number
  totalBreakSecs: number
}

interface PomodoroCtx extends PomodoroState {
  times: { work: number; short_break: number; long_break: number }
  setTimes: (t: { work: number; short_break: number; long_break: number }) => void
  switchPhase: (phase: PomodoroPhase) => void
  toggle: () => void
  reset: () => void
  skip: () => void
  notification: PomodoroNotif | null
  dismissNotification: () => void
}

const Ctx = createContext<PomodoroCtx | null>(null)
export const usePomodoroCtx = () => useContext(Ctx)

const DEFAULTS = { work: 25, short_break: 5, long_break: 15 }
const LONG_BREAK_AFTER = 4
const STORAGE_KEY = 'sb-pomodoro-state'

export function PomodoroProvider({
  children,
  firstName,
}: {
  children: ReactNode
  firstName?: string | null
}) {
  const [phase, setPhase] = useState<PomodoroPhase>('work')
  const [timeLeft, setTimeLeft] = useState(DEFAULTS.work * 60)
  const [running, setRunning] = useState(false)
  const [sessions, setSessions] = useState(0)
  const [totalFocusSecs, setTotalFocusSecs] = useState(0)
  const [totalBreakSecs, setTotalBreakSecs] = useState(0)
  const [notification, setNotification] = useState<PomodoroNotif | null>(null)
  const [times, setTimesState] = useState(DEFAULTS)
  const [hasHydrated, setHasHydrated] = useState(false)

  // All mutable state lives in refs — NO state updaters inside the interval
  const runningRef = useRef(false)
  const phaseRef = useRef<PomodoroPhase>('work')
  const timeLeftRef = useRef(DEFAULTS.work * 60)
  const sessionsRef = useRef(0)
  const timesRef = useRef(DEFAULTS)
  const focusSecsRef = useRef(0)
  const breakSecsRef = useRef(0)
  const msgCountersRef = useRef<Record<PomodoroPhase, number>>({
    work: 0,
    short_break: 0,
    long_break: 0,
  })

  // Restore state from localStorage on client mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const saved = JSON.parse(raw)
        if (saved.times) {
          setTimesState(saved.times)
          timesRef.current = saved.times
        }
        if (typeof saved.sessions === 'number') {
          setSessions(saved.sessions)
          sessionsRef.current = saved.sessions
        }
        if (typeof saved.totalFocusSecs === 'number') {
          setTotalFocusSecs(saved.totalFocusSecs)
          focusSecsRef.current = saved.totalFocusSecs
        }
        if (typeof saved.totalBreakSecs === 'number') {
          setTotalBreakSecs(saved.totalBreakSecs)
          breakSecsRef.current = saved.totalBreakSecs
        }
        if (saved.phase && ['work', 'short_break', 'long_break'].includes(saved.phase)) {
          setPhase(saved.phase)
          phaseRef.current = saved.phase
        }
        if (typeof saved.timeLeft === 'number' && saved.timeLeft > 0) {
          setTimeLeft(saved.timeLeft)
          timeLeftRef.current = saved.timeLeft
        }
      }
    } catch {}
    setHasHydrated(true)
  }, [])

  // Persist state to localStorage on changes
  useEffect(() => {
    if (!hasHydrated) return
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          phase,
          timeLeft,
          sessions,
          totalFocusSecs,
          totalBreakSecs,
          times,
        })
      )
    } catch {}
  }, [hasHydrated, phase, timeLeft, sessions, totalFocusSecs, totalBreakSecs, times])

  // Keep refs in sync with React state
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])
  useEffect(() => {
    runningRef.current = running
  }, [running])
  useEffect(() => {
    timeLeftRef.current = timeLeft
  }, [timeLeft])
  useEffect(() => {
    sessionsRef.current = sessions
  }, [sessions])
  useEffect(() => {
    timesRef.current = times
  }, [times])
  useEffect(() => {
    focusSecsRef.current = totalFocusSecs
  }, [totalFocusSecs])
  useEffect(() => {
    breakSecsRef.current = totalBreakSecs
  }, [totalBreakSecs])

  // Interval reference + active flag
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const activeRef = useRef(false)

  /* ── Bell ────────────────────────────────────────────────────────── */
  const playBell = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.frequency.setValueAtTime(880, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.4)
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7)
      osc.start()
      osc.stop(ctx.currentTime + 0.7)
    } catch {
      /* AudioContext not available or blocked */
    }
  }, [])

  /* ── Build notification ──────────────────────────────────────────── */
  const buildNotification = useCallback(
    (completed: PomodoroPhase, nextPhase: PomodoroPhase) => {
      try {
        const locale = (
          typeof window !== 'undefined' ? localStorage.getItem('sb-locale') ?? 'en' : 'en'
        ) as 'en' | 'fr' | 'ar'
        const focusForMsg = completed === 'work' ? focusSecsRef.current : undefined

        let actions: PomodoroNotif['actions']
        if (completed === 'work') {
          if (nextPhase === 'long_break') {
            actions = [
              {
                label: '🌿 Long Break',
                onClick: () => {
                  setRunning(true)
                  setPhase('long_break')
                  setTimeLeft(timesRef.current.long_break * 60)
                  setNotification(null)
                },
              },
              {
                label: '⏭ Skip to Focus',
                variant: 'outline' as const,
                onClick: () => {
                  setRunning(true)
                  setPhase('work')
                  setTimeLeft(timesRef.current.work * 60)
                  setNotification(null)
                },
              },
            ]
          } else {
            actions = [
              {
                label: '☕ Short Break',
                onClick: () => {
                  setRunning(true)
                  setPhase('short_break')
                  setTimeLeft(timesRef.current.short_break * 60)
                  setNotification(null)
                },
              },
              {
                label: '⏭ Skip to Focus',
                variant: 'outline' as const,
                onClick: () => {
                  setRunning(true)
                  setPhase('work')
                  setTimeLeft(timesRef.current.work * 60)
                  setNotification(null)
                },
              },
            ]
          }
        } else {
          actions = [
            {
              label: '🧠 Start Focus',
              onClick: () => {
                setRunning(true)
                setPhase('work')
                setTimeLeft(timesRef.current.work * 60)
                setNotification(null)
              },
            },
          ]
        }

        const message = getPomodoroMessage(
          completed,
          locale,
          msgCountersRef.current,
          firstName,
          focusForMsg
        )
        setNotification({ completedPhase: completed, message, actions })
      } catch {}
    },
    [firstName]
  )

  /* ── Advance to next phase (used by skip and session completion) ─── */
  const doAdvance = useCallback(
    (completedPhase: PomodoroPhase) => {
      const remaining = timeLeftRef.current
      if (remaining > 0) {
        const intended = timesRef.current[completedPhase] * 60
        const elapsed = intended - remaining
        if (elapsed > 0) {
          if (completedPhase === 'work') {
            focusSecsRef.current += elapsed
            setTotalFocusSecs(focusSecsRef.current)
          } else {
            breakSecsRef.current += elapsed
            setTotalBreakSecs(breakSecsRef.current)
          }
        }
      }

      playBell()

      let nextPhase: PomodoroPhase
      let newSessions = sessionsRef.current
      if (completedPhase === 'work') {
        newSessions = sessionsRef.current + 1
        nextPhase = newSessions % LONG_BREAK_AFTER === 0 ? 'long_break' : 'short_break'
      } else {
        nextPhase = 'work'
      }

      sessionsRef.current = newSessions
      phaseRef.current = nextPhase
      timeLeftRef.current = timesRef.current[nextPhase] * 60

      setSessions(newSessions)
      setPhase(nextPhase)
      setTimeLeft(timeLeftRef.current)

      buildNotification(completedPhase, nextPhase)

      runningRef.current = false
      setRunning(false)
      activeRef.current = false
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    },
    [playBell, buildNotification]
  )

  /* ── The ONE interval callback — called exactly once per second ──── */
  const tick = useCallback(() => {
    if (!runningRef.current || !activeRef.current) return

    const currentPhase = phaseRef.current
    const currentTimeLeft = timeLeftRef.current

    if (currentTimeLeft <= 1) {
      // Final second
      if (currentPhase === 'work') {
        focusSecsRef.current += 1
        setTotalFocusSecs(focusSecsRef.current)
      } else {
        breakSecsRef.current += 1
        setTotalBreakSecs(breakSecsRef.current)
      }

      let nextPhase: PomodoroPhase
      let newSessions = sessionsRef.current
      if (currentPhase === 'work') {
        newSessions = sessionsRef.current + 1
        nextPhase = newSessions % LONG_BREAK_AFTER === 0 ? 'long_break' : 'short_break'
      } else {
        nextPhase = 'work'
      }

      sessionsRef.current = newSessions
      phaseRef.current = nextPhase
      timeLeftRef.current = timesRef.current[nextPhase] * 60

      setSessions(newSessions)
      setPhase(nextPhase)
      setTimeLeft(timeLeftRef.current)

      playBell()
      buildNotification(currentPhase, nextPhase)

      runningRef.current = false
      setRunning(false)
      activeRef.current = false
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      return
    }

    // Normal tick: countdown + accumulate
    timeLeftRef.current = currentTimeLeft - 1
    setTimeLeft(currentTimeLeft - 1)

    if (currentPhase === 'work') {
      focusSecsRef.current += 1
      setTotalFocusSecs(focusSecsRef.current)
    } else {
      breakSecsRef.current += 1
      setTotalBreakSecs(breakSecsRef.current)
    }
  }, [playBell, buildNotification])

  /* ── Start / stop the single interval ────────────────────────────── */
  useEffect(() => {
    if (running) {
      if (!activeRef.current) {
        activeRef.current = true
        intervalRef.current = setInterval(tick, 1000)
      }
    } else {
      activeRef.current = false
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
    return () => {
      activeRef.current = false
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [running, tick])

  const toggle = useCallback(() => setRunning(r => !r), [])
  const reset = useCallback(() => {
    runningRef.current = false
    activeRef.current = false
    setRunning(false)
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    const tl = timesRef.current[phaseRef.current] * 60
    timeLeftRef.current = tl
    setTimeLeft(tl)
  }, [])
  const skip = useCallback(() => {
    doAdvance(phaseRef.current)
  }, [doAdvance])
  const switchPhase = useCallback((p: PomodoroPhase) => {
    activeRef.current = false
    runningRef.current = false
    setRunning(false)
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    phaseRef.current = p
    setPhase(p)
    const tl = timesRef.current[p] * 60
    timeLeftRef.current = tl
    setTimeLeft(tl)
  }, [])

  function setTimes(t: typeof DEFAULTS) {
    setTimesState(t)
    timesRef.current = t
    activeRef.current = false
    runningRef.current = false
    setRunning(false)
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    const tl = t[phaseRef.current] * 60
    timeLeftRef.current = tl
    setTimeLeft(tl)
  }

  return (
    <Ctx.Provider
      value={{
        phase,
        running,
        timeLeft,
        sessions,
        times,
        totalFocusSecs,
        totalBreakSecs,
        setTimes,
        switchPhase,
        toggle,
        reset,
        skip,
        notification,
        dismissNotification: () => setNotification(null),
      }}
    >
      {children}
    </Ctx.Provider>
  )
}
