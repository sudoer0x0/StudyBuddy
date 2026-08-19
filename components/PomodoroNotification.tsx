'use client'

import { useState, useEffect, useCallback } from 'react'
import { usePomodoroCtx, type PomodoroPhase, type PomodoroNotif } from './PomodoroContext'
import { X, Brain, Coffee, Leaf } from 'lucide-react'
import { cn } from '@/lib/utils'

const PHASE_COLORS: Record<PomodoroPhase, string> = {
  work:        '#ef4444',
  short_break: '#3b82f6',
  long_break:  '#22c55e',
}

const PHASE_ICONS: Record<PomodoroPhase, typeof Brain> = {
  work:        Brain,
  short_break: Coffee,
  long_break:  Leaf,
}

const PHASE_TITLES: Record<PomodoroPhase, string> = {
  work:        '🧠 Focus Session Complete',
  short_break: '☕ Short Break Complete',
  long_break:  '🌿 Long Break Complete',
}

export function PomodoroNotification() {
  const ctx = usePomodoroCtx()
  const [mounted, setMounted] = useState(false)
  const [show, setShow] = useState(false)
  const [notif, setNotif] = useState<PomodoroNotif | null>(null)

  useEffect(() => {
    if (ctx?.notification) {
      setNotif(ctx.notification)
      setMounted(true)
      requestAnimationFrame(() => requestAnimationFrame(() => setShow(true)))
    } else {
      setShow(false)
      const t = setTimeout(() => { setMounted(false); setNotif(null) }, 400)
      return () => clearTimeout(t)
    }
  }, [ctx?.notification])

  const handleDismiss = useCallback(() => {
    setShow(false)
    setTimeout(() => {
      ctx?.dismissNotification()
      setNotif(null)
    }, 400)
  }, [ctx])

  if (!mounted || !notif) return null

  // Style the card based on the COMPLETED session (not the next phase)
  const color = PHASE_COLORS[notif.completedPhase]
  const Icon = PHASE_ICONS[notif.completedPhase]
  const title = PHASE_TITLES[notif.completedPhase]

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999] flex items-start justify-center pt-5 px-4">
      <div
        className={cn(
          'pointer-events-auto w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden bg-background/95 backdrop-blur-md',
          'transition-all duration-500 ease-out',
          show ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-6 scale-95'
        )}
        style={{ borderColor: color + '40' }}
        role="alert"
        aria-live="assertive"
      >
        <div className="flex items-start gap-3 px-5 pt-4 pb-3">
          {/* Coloured left bar */}
          <div className="w-1 self-stretch rounded-full shrink-0" style={{ backgroundColor: color }} />

          {/* Icon */}
          <div className="rounded-xl p-2.5 shrink-0" style={{ backgroundColor: color + '18' }}>
            <Icon className="h-5 w-5" style={{ color }} />
          </div>

          {/* Text */}
          <div className="flex-1 min-w-0 pt-0.5 pr-2">
            <p className="text-sm font-semibold text-foreground leading-snug">{title}</p>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed whitespace-pre-line">{notif.message}</p>
          </div>

          {/* Dismiss */}
          <button
            onClick={handleDismiss}
            className="shrink-0 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Action buttons */}
        {notif.actions && notif.actions.length > 0 && (
          <div className="px-5 pb-4 flex gap-2">
            {notif.actions.map((action, i) => (
              <button
                key={i}
                onClick={() => { action.onClick(); handleDismiss() }}
                className={cn(
                  'flex-1 py-2 rounded-lg text-xs font-semibold transition-all',
                  action.variant === 'outline'
                    ? 'border border-border text-foreground hover:bg-muted'
                    : 'text-white shadow-md hover:shadow-lg hover:-translate-y-0.5'
                )}
                style={action.variant !== 'outline' ? { backgroundColor: color } : {}}
              >
                {action.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
