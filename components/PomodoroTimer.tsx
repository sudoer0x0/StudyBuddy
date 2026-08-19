'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Play, Pause, RotateCcw, SkipForward,
  Timer, Settings2, X, Clock, Brain,
} from 'lucide-react'
import { usePomodoroCtx, type PomodoroPhase } from './PomodoroContext'

export const PHASE_COLORS: Record<PomodoroPhase, string> = {
  work:        '#ef4444',
  short_break: '#3b82f6',
  long_break:  '#22c55e',
}

const PHASE_CONFIG: Record<PomodoroPhase, {
  label: string; emoji: string
  ringColor: string; activeRing: string; activeBg: string; dot: string
}> = {
  work:        { label: 'Focus',       emoji: '🧠', ringColor: 'text-red-500',   activeRing: 'ring-red-500/40',   activeBg: 'bg-red-500/8',   dot: 'bg-red-500'   },
  short_break: { label: 'Short Break', emoji: '☕', ringColor: 'text-blue-500',  activeRing: 'ring-blue-500/40',  activeBg: 'bg-blue-500/8',  dot: 'bg-blue-500'  },
  long_break:  { label: 'Long Break',  emoji: '🌿', ringColor: 'text-green-500', activeRing: 'ring-green-500/40', activeBg: 'bg-green-500/8', dot: 'bg-green-500' },
}

const LONG_BREAK_INTERVAL = 4

function pad(n: number) { return n.toString().padStart(2, '0') }
function fmtDuration(totalSecs: number) {
  const h = Math.floor(totalSecs / 3600)
  const m = Math.floor((totalSecs % 3600) / 60)
  const s = totalSecs % 60
  if (h > 0) return `${h}h ${pad(m)}m`
  if (m > 0) return `${m}m ${pad(s)}s`
  return `${s}s`
}

interface Props {
  open: boolean
  onClose: () => void
  /** Called whenever running state or phase changes — used to colour the header button */
  onStateChange?: (running: boolean, phase: PomodoroPhase) => void
}

export function PomodoroTimer({ open, onClose, onStateChange }: Props) {
  const ctx = usePomodoroCtx()
  const [showSettings, setShowSettings] = useState(false)
  const [tempTimes, setTempTimes] = useState({ work: 25, short_break: 5, long_break: 15 })

  if (!ctx) return null

  const { phase, running, timeLeft, sessions, times, toggle, reset, skip, totalFocusSecs, totalBreakSecs } = ctx
  const cfg = PHASE_CONFIG[phase]

  const totalSeconds = times[phase] * 60
  const progress = totalSeconds > 0 ? ((totalSeconds - timeLeft) / totalSeconds) * 100 : 0
  const minutes = Math.floor(timeLeft / 60)
  const seconds = timeLeft % 60

  const R = 54
  const C = 2 * Math.PI * R
  const dash = C - (progress / 100) * C

  useEffect(() => {
    onStateChange?.(running, phase)
  }, [running, phase, onStateChange])

  function saveSettings() {
    if (!ctx) return
    ctx.setTimes(tempTimes as { work: number; short_break: number; long_break: number })
    setShowSettings(false)
  }

  function handleManualInput(key: PomodoroPhase, raw: string) {
    const val = parseInt(raw, 10)
    if (!isNaN(val)) {
      setTempTimes(t => ({ ...t, [key]: Math.max(1, Math.min(90, val)) }))
    } else if (raw === '') {
      setTempTimes(t => ({ ...t, [key]: 0 }))
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent
        className="w-80 p-0 overflow-hidden rounded-2xl"
        hideClose
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Pomodoro Timer</DialogTitle>
          <DialogDescription>Pomodoro productivity timer with focus, short break, and long break phases.</DialogDescription>
        </DialogHeader>

        {/* ── Header ── */}
        <div
          className={cn(
            'flex items-center justify-between px-4 pt-3 pb-2 transition-colors duration-300',
            running ? cfg.activeBg : ''
          )}
          aria-describedby="pomodoro-description"
        >
          <div className="flex items-center gap-1.5">
            <Timer className={cn('h-4 w-4 transition-colors', running ? cfg.ringColor : 'text-primary')} />
            <span className="text-sm font-bold text-foreground">Pomodoro</span>
            {running && <span className={cn('h-1.5 w-1.5 rounded-full animate-pulse ml-0.5', cfg.dot)} />}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => { setTempTimes(times as typeof tempTimes); setShowSettings(s => !s) }}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Timer settings"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close timer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showSettings ? (
          /* ── Settings panel with manual input ── */
          <div className="px-4 pb-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Timer Durations (minutes)
            </p>
            {([
              { key: 'work' as PomodoroPhase,        label: '🧠 Focus' },
              { key: 'short_break' as PomodoroPhase, label: '☕ Short Break' },
              { key: 'long_break' as PomodoroPhase,  label: '🌿 Long Break' },
            ] as const).map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between">
                <span className="text-sm text-foreground">{label}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTempTimes(t => ({ ...t, [key]: Math.max(1, t[key] - 1) }))}
                    className="h-6 w-6 rounded border border-border flex items-center justify-center text-sm hover:bg-muted transition-colors"
                  >−</button>
                  {/* Manual number input */}
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={tempTimes[key] || ''}
                    onChange={e => handleManualInput(key, e.target.value)}
                    className="w-12 text-center text-sm font-mono font-medium bg-muted border border-border rounded px-1 py-0.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    aria-label={`${label} duration in minutes`}
                  />
                  <button
                    type="button"
                    onClick={() => setTempTimes(t => ({ ...t, [key]: Math.min(90, t[key] + 1) }))}
                    className="h-6 w-6 rounded border border-border flex items-center justify-center text-sm hover:bg-muted transition-colors"
                  >+</button>
                </div>
              </div>
            ))}
            <div className="flex gap-2 pt-1">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => setShowSettings(false)}>
                Cancel
              </Button>
              <Button size="sm" className="flex-1" onClick={saveSettings}>Save</Button>
            </div>
          </div>
        ) : (
          <>
            {/* ── Phase tabs ── */}
            <div className="flex gap-1 px-4">
              {(['work', 'short_break', 'long_break'] as PomodoroPhase[]).map(p => (
                <button
                  key={p}
                  type="button"
                  disabled={running}
                  onClick={() => { if (!running) ctx.switchPhase(p) }}
                  className={cn(
                    'flex-1 py-1 text-[10px] font-medium rounded-md transition-colors disabled:opacity-50',
                    phase === p ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                  )}
                >
                  {PHASE_CONFIG[p].emoji} {PHASE_CONFIG[p].label}
                </button>
              ))}
            </div>

            {/* ── Ring ── */}
            <div className="flex flex-col items-center py-5 gap-3">
              <div className="relative">
                {running && (
                  <div className={cn('absolute inset-0 rounded-full ring-4 animate-pulse', cfg.activeRing)} />
                )}
                <svg width="140" height="140" className="-rotate-90">
                  <circle cx="70" cy="70" r={R} stroke="currentColor" strokeWidth="6"
                    fill="none" className="text-muted/50" />
                  <circle cx="70" cy="70" r={R} strokeWidth="6" fill="none"
                    stroke="currentColor"
                    className={cn('transition-all duration-1000', cfg.ringColor)}
                    strokeLinecap="round"
                    strokeDasharray={C}
                    strokeDashoffset={dash}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold font-mono text-foreground tabular-nums">
                    {pad(minutes)}:{pad(seconds)}
                  </span>
                  <span className={cn('text-[10px] font-medium mt-0.5 uppercase tracking-widest', cfg.ringColor)}>
                    {cfg.label}
                  </span>
                </div>
              </div>

              {/* Session dots */}
              <div className="flex gap-1.5">
                {Array.from({ length: LONG_BREAK_INTERVAL }).map((_, i) => (
                  <div
                    key={i}
                    className={cn(
                      'h-2 w-2 rounded-full transition-colors',
                      i < (sessions % LONG_BREAK_INTERVAL) ? 'bg-primary' : 'bg-muted'
                    )}
                  />
                ))}
              </div>
            </div>

            {/* ── Controls ── */}
            <div className="flex items-center justify-center gap-3 pb-3">
              <button
                type="button"
                onClick={reset}
                className="p-2.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Reset timer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggle}
                className={cn(
                  'h-14 w-14 rounded-full flex items-center justify-center transition-all shadow-lg',
                  running
                    ? cn('text-white ring-4', cfg.activeRing,
                        phase === 'work'        ? 'bg-red-500 hover:bg-red-600'
                        : phase === 'short_break' ? 'bg-blue-500 hover:bg-blue-600'
                        :                           'bg-green-500 hover:bg-green-600'
                      )
                    : 'bg-primary text-primary-foreground hover:bg-primary/90'
                )}
                aria-label={running ? 'Pause timer' : 'Start timer'}
              >
                {running ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={skip}
                className="p-2.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Skip to next phase"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            {/* ── Study time stats ── */}
            <div className="mx-4 mb-4 rounded-xl border border-border bg-muted/30 px-3 py-2.5 space-y-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                Session Stats
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-1.5">
                  <Brain className="h-3 w-3 text-red-400 shrink-0" />
                  <div>
                    <p className="text-[10px] text-muted-foreground">Focus time</p>
                    <p className="text-xs font-semibold text-foreground tabular-nums">
                      {fmtDuration(totalFocusSecs)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-[10px] text-muted-foreground">Total time</p>
                    <p className="text-xs font-semibold text-foreground tabular-nums">
                      {fmtDuration(totalFocusSecs + totalBreakSecs)}
                    </p>
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground">
                {sessions} session{sessions !== 1 ? 's' : ''} completed
                {sessions > 0 && (
                  ` · next long break in ${LONG_BREAK_INTERVAL - (sessions % LONG_BREAK_INTERVAL)} session${LONG_BREAK_INTERVAL - (sessions % LONG_BREAK_INTERVAL) !== 1 ? 's' : ''}`
                )}
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
