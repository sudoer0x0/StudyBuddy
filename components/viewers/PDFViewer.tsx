'use client'

import { useState, useRef, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import { Button } from '@/components/ui/button'
import { Loader2, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw, AlignJustify, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'

pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`

interface Props { url: string; fileName?: string }

export default function PDFViewer({ url }: Props) {
  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.2)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'scroll' | 'page'>('scroll')
  const containerRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<(HTMLDivElement | null)[]>([])

  function onLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages)
    setLoading(false)
    pageRefs.current = new Array(numPages).fill(null)
  }

  // Track visible page in scroll mode via IntersectionObserver
  useEffect(() => {
    if (mode !== 'scroll' || !containerRef.current) return
    const obs = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            const pg = parseInt((e.target as HTMLElement).dataset.page ?? '1')
            setCurrentPage(pg)
          }
        })
      },
      { root: containerRef.current, threshold: 0.5 }
    )
    pageRefs.current.forEach(el => el && obs.observe(el))
    return () => obs.disconnect()
  }, [mode, numPages])

  // Keyboard arrow navigation in page mode
  useEffect(() => {
    if (mode !== 'page') return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') setCurrentPage(p => Math.min(numPages, p + 1))
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   setCurrentPage(p => Math.max(1, p - 1))
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [mode, numPages])

  // Scroll to page when clicking nav in scroll mode
  function scrollToPage(pg: number) {
    const el = pageRefs.current[pg - 1]
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setCurrentPage(pg)
  }

  const zoomIn  = () => setScale(s => Math.min(s + 0.2, 3.0))
  const zoomOut = () => setScale(s => Math.max(s - 0.2, 0.4))
  const reset   = () => setScale(1.2)

  if (error) return (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
      <p className="text-sm text-destructive font-medium">{error}</p>
    </div>
  )

  return (
    <div className="flex flex-col h-full bg-muted/10 dark:bg-zinc-900">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b bg-background shrink-0">
        {/* Page nav */}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => mode === 'scroll' ? scrollToPage(Math.max(1, currentPage - 1)) : setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage <= 1}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <input type="number" min={1} max={numPages} value={currentPage}
              onChange={e => {
                const v = parseInt(e.target.value)
                if (v >= 1 && v <= numPages) { mode === 'scroll' ? scrollToPage(v) : setCurrentPage(v) }
              }}
              className="w-10 text-center rounded border border-input bg-background px-1 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <span>/ {numPages}</span>
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7"
            onClick={() => mode === 'scroll' ? scrollToPage(Math.min(numPages, currentPage + 1)) : setCurrentPage(p => Math.min(numPages, p + 1))}
            disabled={currentPage >= numPages}>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Zoom + mode */}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={zoomOut} disabled={scale <= 0.4}><ZoomOut className="h-3.5 w-3.5" /></Button>
          <button onClick={reset} className="text-[11px] font-mono text-muted-foreground hover:text-foreground w-12 text-center">{Math.round(scale * 100)}%</button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={zoomIn} disabled={scale >= 3.0}><ZoomIn className="h-3.5 w-3.5" /></Button>
          <div className="w-px h-4 bg-border mx-1" />
          <Button variant={mode === 'scroll' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setMode('scroll')} title="Continuous scroll">
            <AlignJustify className="h-3 w-3" />
          </Button>
          <Button variant={mode === 'page' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setMode('page')} title="Single page">
            <FileText className="h-3 w-3" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={reset} title="Reset zoom"><RotateCcw className="h-3 w-3" /></Button>
        </div>
      </div>

      {/* PDF area */}
      <div ref={containerRef} className={cn('flex-1 overflow-auto', mode === 'scroll' ? 'flex flex-col items-center py-3 px-2 gap-1' : 'flex items-center justify-center p-4')}>
        {loading && (
          <div className="flex items-center gap-2 mt-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm">Loading PDF…</span>
          </div>
        )}

        <Document file={url} onLoadSuccess={onLoadSuccess} onLoadError={e => { setError('Failed to load PDF: ' + e.message); setLoading(false) }} loading={null}>
          {mode === 'scroll' ? (
            // Render all pages
            Array.from({ length: numPages }, (_, i) => i + 1).map(pg => (
              <div key={pg} ref={el => { pageRefs.current[pg - 1] = el }} data-page={pg} className="shadow-md rounded overflow-hidden">
                <Page pageNumber={pg} scale={scale} renderTextLayer renderAnnotationLayer
                  loading={<div className="flex items-center justify-center p-6 bg-white dark:bg-zinc-800 h-48 w-full"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
                />
              </div>
            ))
          ) : (
            // Single page
            <Page pageNumber={currentPage} scale={scale} renderTextLayer renderAnnotationLayer
              className="shadow-lg rounded overflow-hidden"
              loading={<div className="flex items-center justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
            />
          )}
        </Document>

        {!loading && mode === 'page' && numPages > 1 && (
          <p className="text-[10px] text-muted-foreground/60 mt-2">← → arrow keys to navigate</p>
        )}
      </div>
    </div>
  )
}
