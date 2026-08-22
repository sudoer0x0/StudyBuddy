'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { Button } from '@/components/ui/button'
import {
  Loader2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  AlignJustify,
  FileText,
  SlidersHorizontal,
  Maximize,
} from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`

interface Props {
  url: string
  fileName?: string
}

export default function PDFViewer({ url }: Props) {
  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(1.0)
  const [containerWidth, setContainerWidth] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'scroll' | 'page'>('scroll')
  const containerRef = useRef<HTMLDivElement>(null)
  const pageRefs = useRef<(HTMLDivElement | null)[]>([])

  // Measure container width for mobile fit-to-width
  const updateWidth = useCallback(() => {
    if (containerRef.current) {
      const w = containerRef.current.clientWidth
      setContainerWidth(w)
      // On mobile viewports, automatically set appropriate scale
      if (w > 0 && w < 640) {
        // Standard A4 is ~595px, fit within mobile container with padding
        const idealScale = Math.min(1.0, Math.max(0.45, (w - 24) / 595))
        setScale(Number(idealScale.toFixed(2)))
      } else if (w >= 640 && scale < 1.0) {
        setScale(1.1)
      }
    }
  }, [])

  useEffect(() => {
    updateWidth()
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [updateWidth])

  function onLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages)
    setLoading(false)
    pageRefs.current = new Array(numPages).fill(null)
    updateWidth()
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
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown')
        setCurrentPage(p => Math.min(numPages, p + 1))
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') setCurrentPage(p => Math.max(1, p - 1))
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

  const zoomIn = () => setScale(s => Math.min(Number((s + 0.15).toFixed(2)), 3.0))
  const zoomOut = () => setScale(s => Math.max(Number((s - 0.15).toFixed(2)), 0.35))
  const fitWidth = () => {
    if (containerRef.current) {
      const w = containerRef.current.clientWidth
      const ideal = Math.max(0.4, (w - 28) / 595)
      setScale(Number(ideal.toFixed(2)))
    } else {
      setScale(1.0)
    }
  }

  if (error)
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
        <p className="text-sm text-destructive font-medium">{error}</p>
      </div>
    )

  return (
    <div className="flex flex-col h-full bg-muted/10 dark:bg-zinc-900 overflow-hidden">
      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b bg-background shrink-0 select-none">
        {/* Page navigation */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 min-h-[36px] min-w-[36px]"
            onClick={() =>
              mode === 'scroll'
                ? scrollToPage(Math.max(1, currentPage - 1))
                : setCurrentPage(p => Math.max(1, p - 1))
            }
            disabled={currentPage <= 1}
            aria-label="Previous Page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-1 text-xs text-muted-foreground font-medium">
            <input
              type="number"
              min={1}
              max={numPages || 1}
              value={currentPage}
              onChange={e => {
                const v = parseInt(e.target.value)
                if (v >= 1 && v <= numPages) {
                  mode === 'scroll' ? scrollToPage(v) : setCurrentPage(v)
                }
              }}
              className="w-10 text-center rounded border border-input bg-background py-1 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <span className="shrink-0">/ {numPages || 1}</span>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 min-h-[36px] min-w-[36px]"
            onClick={() =>
              mode === 'scroll'
                ? scrollToPage(Math.min(numPages, currentPage + 1))
                : setCurrentPage(p => Math.min(numPages, p + 1))
            }
            disabled={currentPage >= numPages}
            aria-label="Next Page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* ── Mobile More Options Popover (<640px) ── */}
        <div className="flex sm:hidden items-center gap-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs font-medium"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{Math.round(scale * 100)}%</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-3 z-50 shadow-xl space-y-3">
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                  Zoom ({Math.round(scale * 100)}%)
                </p>
                <div className="flex items-center justify-between gap-1 bg-muted/40 p-1 rounded-lg border">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 flex-1"
                    onClick={zoomOut}
                    disabled={scale <= 0.35}
                  >
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 flex-1 text-xs" onClick={fitWidth}>
                    Fit Width
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 flex-1"
                    onClick={zoomIn}
                    disabled={scale >= 3.0}
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="border-t pt-2.5">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                  View Mode
                </p>
                <div className="grid grid-cols-2 gap-1 bg-muted/40 p-1 rounded-lg border">
                  <button
                    onClick={() => setMode('scroll')}
                    className={cn(
                      'flex items-center justify-center gap-1.5 py-1.5 text-xs rounded-md font-medium transition-colors',
                      mode === 'scroll'
                        ? 'bg-background shadow-xs text-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <AlignJustify className="h-3.5 w-3.5" />
                    <span>Scroll</span>
                  </button>
                  <button
                    onClick={() => setMode('page')}
                    className={cn(
                      'flex items-center justify-center gap-1.5 py-1.5 text-xs rounded-md font-medium transition-colors',
                      mode === 'page'
                        ? 'bg-background shadow-xs text-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Page</span>
                  </button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* ── Desktop Inline Zoom & Mode Controls (>=640px) ── */}
        <div className="hidden sm:flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={zoomOut}
            disabled={scale <= 0.35}
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <button
            onClick={fitWidth}
            className="text-[11px] font-mono text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-muted transition-colors"
            title="Click to Fit Width"
          >
            {Math.round(scale * 100)}%
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={zoomIn}
            disabled={scale >= 3.0}
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>

          <div className="w-px h-4 bg-border mx-1" />

          <Button
            variant={mode === 'scroll' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-8 w-8"
            onClick={() => setMode('scroll')}
            title="Continuous scroll"
          >
            <AlignJustify className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant={mode === 'page' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-8 w-8"
            onClick={() => setMode('page')}
            title="Single page"
          >
            <FileText className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={fitWidth}
            title="Fit to width"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* ── PDF Area with Guaranteed Mobile Fit ── */}
      <div
        ref={containerRef}
        className={cn(
          'flex-1 overflow-x-hidden overflow-y-auto w-full max-w-full',
          mode === 'scroll'
            ? 'flex flex-col items-center py-3 px-2 gap-2'
            : 'flex items-center justify-center p-3'
        )}
      >
        {loading && (
          <div className="flex items-center gap-2 mt-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="text-sm">Loading PDF…</span>
          </div>
        )}

        <Document
          file={url}
          onLoadSuccess={onLoadSuccess}
          onLoadError={e => {
            setError('Failed to load PDF: ' + e.message)
            setLoading(false)
          }}
          loading={null}
          className="max-w-full"
        >
          {mode === 'scroll' ? (
            // Render all pages
            Array.from({ length: numPages }, (_, i) => i + 1).map(pg => (
              <div
                key={pg}
                ref={el => {
                  pageRefs.current[pg - 1] = el
                }}
                data-page={pg}
                className="shadow-md rounded-md overflow-hidden max-w-full bg-card"
              >
                <Page
                  pageNumber={pg}
                  scale={scale}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  loading={
                    <div className="flex items-center justify-center p-6 bg-card h-48 w-full max-w-full">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  }
                />
              </div>
            ))
          ) : (
            // Single page
            <Page
              pageNumber={currentPage}
              scale={scale}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              className="shadow-lg rounded-md overflow-hidden max-w-full bg-card"
              loading={
                <div className="flex items-center justify-center p-8 bg-card">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              }
            />
          )}
        </Document>

        {!loading && mode === 'page' && numPages > 1 && (
          <p className="text-[10px] text-muted-foreground/60 mt-2 text-center">
            Swipe or use arrow buttons to navigate
          </p>
        )}
      </div>
    </div>
  )
}
