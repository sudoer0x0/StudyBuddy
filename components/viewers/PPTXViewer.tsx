'use client'

import { useEffect, useState, useRef } from 'react'
import { Loader2, AlertCircle, ChevronLeft, ChevronRight, List, LayoutTemplate } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface Slide { index: number; title: string; bullets: string[]; notes: string }
interface Props { filePath: string; mimeType: string; fileName: string }

// Palette of soft bg colours for slide backgrounds (cycles)
const SLIDE_BG = [
  'from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40',
  'from-purple-50 to-pink-50 dark:from-purple-950/40 dark:to-pink-950/40',
  'from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40',
  'from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40',
  'from-rose-50 to-red-50 dark:from-rose-950/40 dark:to-red-950/40',
  'from-sky-50 to-cyan-50 dark:from-sky-950/40 dark:to-cyan-950/40',
]

export default function PPTXViewer({ filePath, mimeType, fileName }: Props) {
  const [slides, setSlides] = useState<Slide[]>([])
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'slide' | 'grid'>('slide')
  const [showNotes, setShowNotes] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setLoading(true); setError(null); setSlides([]); setCurrent(0)
    fetch('/api/docview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath, mimeType, fileName }),
    })
      .then(r => r.json())
      .then(d => {
        if (d.error) throw new Error(d.error)
        if (d.type === 'unsupported_ppt') throw new Error(d.message)
        setSlides(d.slides ?? []); setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [filePath, mimeType, fileName])

  // Keyboard navigation
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') setCurrent(c => Math.min(slides.length - 1, c + 1))
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   setCurrent(c => Math.max(0, c - 1))
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [slides.length])

  if (loading) return (
    <div className="flex items-center justify-center h-full gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      <span className="text-sm text-muted-foreground">Loading presentation…</span>
    </div>
  )
  if (error) return (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
      <AlertCircle className="h-8 w-8 text-destructive" />
      <p className="text-sm text-destructive font-medium">{error}</p>
    </div>
  )
  if (!slides.length) return (
    <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No slides found.</div>
  )

  const slide = slides[current]
  const bg = SLIDE_BG[current % SLIDE_BG.length]

  return (
    <div className="flex flex-col h-full bg-muted/10 dark:bg-muted/5">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b bg-background shrink-0">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => setCurrent(c => Math.max(0, c - 1))} disabled={current === 0}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs font-mono text-muted-foreground select-none">
            {current + 1} / {slides.length}
          </span>
          <Button variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => setCurrent(c => Math.min(slides.length - 1, c + 1))} disabled={current === slides.length - 1}>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button variant={view === 'slide' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7"
            onClick={() => setView('slide')} title="Slide view">
            <LayoutTemplate className="h-3.5 w-3.5" />
          </Button>
          <Button variant={view === 'grid' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7"
            onClick={() => setView('grid')} title="Grid view">
            <List className="h-3.5 w-3.5" />
          </Button>
          {slide.notes && (
            <Button variant={showNotes ? 'secondary' : 'ghost'} size="sm" className="h-7 text-xs px-2"
              onClick={() => setShowNotes(n => !n)}>Notes</Button>
          )}
        </div>
      </div>

      {view === 'slide' ? (
        <div className="flex-1 overflow-auto flex flex-col items-center py-6 px-4 gap-4">
          {/* Main slide card */}
          <div className={cn(
            'w-full max-w-3xl rounded-2xl shadow-xl border border-border/50 overflow-hidden',
            'bg-gradient-to-br', bg
          )}>
            {/* Slide number badge */}
            <div className="flex items-start justify-between p-6 pb-0">
              <span className="text-[10px] font-mono text-muted-foreground/60 bg-black/5 dark:bg-white/10 px-2 py-0.5 rounded-full">
                {slide.index} / {slides.length}
              </span>
            </div>

            {/* Title */}
            <div className="px-8 pt-4 pb-2">
              <h2 className="text-2xl font-bold text-foreground leading-tight tracking-tight">
                {slide.title || `Slide ${slide.index}`}
              </h2>
            </div>

            {/* Bullets */}
            {slide.bullets.length > 0 && (
              <div className="px-8 pb-8 pt-2">
                <ul className="space-y-2.5">
                  {slide.bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="mt-1.5 h-2 w-2 rounded-full bg-primary/70 shrink-0" />
                      <span className="text-sm text-foreground/90 leading-relaxed">{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {slide.bullets.length === 0 && (
              <div className="px-8 pb-10 pt-2">
                <p className="text-sm text-muted-foreground italic">No content on this slide</p>
              </div>
            )}
          </div>

          {/* Speaker notes */}
          {showNotes && slide.notes && (
            <div className="w-full max-w-3xl bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-900 rounded-xl p-4">
              <p className="text-xs font-semibold text-yellow-700 dark:text-yellow-400 mb-1.5 uppercase tracking-wide">Speaker notes</p>
              <p className="text-sm text-yellow-900 dark:text-yellow-300 leading-relaxed">{slide.notes}</p>
            </div>
          )}

          {/* Thumbnail strip */}
          <div className="flex gap-2 overflow-x-auto pb-2 w-full max-w-3xl scrollbar-thin">
            {slides.map((s, i) => (
              <button key={i} onClick={() => setCurrent(i)}
                className={cn(
                  'shrink-0 w-28 rounded-lg border text-[9px] overflow-hidden transition-all',
                  'flex flex-col items-start p-2 gap-1',
                  `bg-gradient-to-br ${SLIDE_BG[i % SLIDE_BG.length]}`,
                  i === current ? 'border-primary ring-2 ring-primary/40 scale-105 shadow-md' : 'border-border hover:border-primary/50'
                )}>
                <span className="font-bold text-foreground truncate w-full leading-tight">{s.title || `Slide ${s.index}`}</span>
                {s.bullets[0] && <span className="text-muted-foreground truncate w-full">{s.bullets[0]}</span>}
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Grid view */
        <div className="flex-1 overflow-auto p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {slides.map((s, i) => (
              <button key={i} onClick={() => { setCurrent(i); setView('slide') }}
                className={cn(
                  'rounded-xl border overflow-hidden text-left transition-all hover:shadow-md',
                  `bg-gradient-to-br ${SLIDE_BG[i % SLIDE_BG.length]}`,
                  i === current ? 'border-primary ring-2 ring-primary/40' : 'border-border hover:border-primary/50'
                )}>
                <div className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[9px] font-mono text-muted-foreground/60">#{s.index}</span>
                  </div>
                  <h3 className="font-semibold text-xs text-foreground leading-snug mb-1.5 line-clamp-2">{s.title || `Slide ${s.index}`}</h3>
                  {s.bullets.slice(0, 3).map((b, bi) => (
                    <p key={bi} className="text-[10px] text-muted-foreground truncate">{b}</p>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
