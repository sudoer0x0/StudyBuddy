'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { FileText, Loader2, AlertCircle, Download, ExternalLink, Maximize2, Minimize2 } from 'lucide-react'
import { toast } from 'sonner'

const PDFViewer    = dynamic(() => import('./viewers/PDFViewer'),      { ssr: false, loading: () => <ViewerLoading text="PDF viewer…" /> })
const DocxViewer   = dynamic(() => import('./viewers/DocxViewer'),     { ssr: false, loading: () => <ViewerLoading text="Document viewer…" /> })
const ImageViewer  = dynamic(() => import('./viewers/ImageViewer'),    { ssr: false, loading: () => <ViewerLoading text="Image viewer…" /> })
const PPTXViewer   = dynamic(() => import('./viewers/PPTXViewer'),     { ssr: false, loading: () => <ViewerLoading text="Presentation viewer…" /> })
const ExcelViewer  = dynamic(() => import('./viewers/ExcelCSVViewer'), { ssr: false, loading: () => <ViewerLoading text="Spreadsheet viewer…" /> })
const MediaViewer  = dynamic(() => import('./viewers/MediaViewer'),    { ssr: false, loading: () => <ViewerLoading text="Media player…" /> })

interface Material { id: string; name: string; file_path: string; mime_type: string | null; file_size: number | null }
interface DocumentViewerProps { material: Material | null; placeholder?: string; placeholderDesc?: string; uploading?: boolean }

type Category = 'pdf' | 'docx' | 'image' | 'pptx' | 'excel' | 'csv' | 'video' | 'audio' | 'text' | 'unsupported'

function getCategory(mime: string | null, name: string): Category {
  const m = mime ?? ''; const n = name.toLowerCase()
  if (m === 'application/pdf'     || n.endsWith('.pdf'))  return 'pdf'
  if (m.includes('wordprocessing') || m === 'application/msword' || n.endsWith('.docx') || n.endsWith('.doc')) return 'docx'
  if (m.includes('presentationml') || m === 'application/vnd.ms-powerpoint' || n.endsWith('.pptx') || n.endsWith('.ppt')) return 'pptx'
  if (m.includes('spreadsheetml') || m === 'application/vnd.ms-excel' || n.endsWith('.xlsx') || n.endsWith('.xls') || n.endsWith('.ods')) return 'excel'
  if (m === 'text/csv' || n.endsWith('.csv')) return 'csv'
  if (m.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|bmp|svg|heic|heif)$/i.test(n)) return 'image'
  if (m.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|mpeg|m4v|ogv|3gp)$/i.test(n)) return 'video'
  if (m.startsWith('audio/') || /\.(mp3|m4a|wav|flac|ogg|aac|opus|wma|aiff)$/i.test(n)) return 'audio'
  if (m.startsWith('text/') || m === 'application/json' || /\.(txt|md|json|js|ts|py|csv|html|css|xml|yaml|sh|sql)$/i.test(n)) return 'text'
  return 'unsupported'
}

function formatSize(b: number | null) {
  if (!b) return ''; if (b < 1024) return `${b}B`; if (b < 1048576) return `${(b/1024).toFixed(1)}KB`
  return `${(b/1048576).toFixed(1)}MB`
}

function ViewerLoading({ text }: { text?: string }) {
  return (
    <div className="flex items-center justify-center h-full gap-2 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      <span className="text-sm">{text ?? 'Loading…'}</span>
    </div>
  )
}

function TextFileViewer({ url }: { url: string }) {
  const [text, setText] = useState<string | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => { fetch(url).then(r => r.text()).then(setText).catch(() => setErr(true)) }, [url])
  if (err) return <div className="flex items-center justify-center h-full text-sm text-destructive">Could not load text file.</div>
  if (!text) return <ViewerLoading text="Loading text…" />
  return (
    <div className="h-full overflow-auto p-6 bg-background">
      <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-foreground">{text}</pre>
    </div>
  )
}

export function DocumentViewer({ material, placeholder, placeholderDesc, uploading }: DocumentViewerProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    if (!material) { setUrl(null); setError(null); return }
    setLoading(true); setUrl(null); setError(null)
    const supabase = createClient()
    supabase.storage.from('course-materials').createSignedUrl(material.file_path, 3600)
      .then(({ data, error: e }) => {
        if (e || !data?.signedUrl) { setError('Could not load this file.'); setLoading(false); return }
        setUrl(data.signedUrl); setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [material?.id])

  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  // Empty / uploading state
  if (!material) {
    return (
      <div data-tour="reader-fullscreen" className="relative flex flex-col items-center justify-center h-full text-center px-8 bg-background select-none">
        {uploading && (
          <div className="absolute inset-0 bg-background/80 flex flex-col items-center justify-center gap-3 z-20">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium text-muted-foreground">Uploading files…</p>
          </div>
        )}
        <div className="rounded-2xl bg-muted/60 p-10 mb-5 dark:bg-muted/20">
          <FileText className="h-14 w-14 text-muted-foreground/30 mx-auto" />
        </div>
        <h3 className="text-base font-semibold text-muted-foreground mb-1.5">{placeholder ?? 'Select a file to read'}</h3>
        <p className="text-sm text-muted-foreground/60 max-w-xs leading-relaxed">{placeholderDesc ?? 'Choose a course material from the panel to open it here.'}</p>
      </div>
    )
  }

  const cat = getCategory(material.mime_type, material.name)

  return (
    <div className="flex flex-col h-full bg-background relative">
      {/* Upload overlay over current document */}
      {uploading && (
        <div className="absolute inset-0 bg-background/75 dark:bg-background/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-30">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-sm font-medium text-muted-foreground">Uploading files…</p>
        </div>
      )}

      {/* Toolbar */}
      <div data-tour="reader-fullscreen" className="flex items-center gap-2 px-3 py-2 border-b bg-muted/20 shrink-0 min-h-[44px]">
        <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="text-xs font-semibold truncate flex-1 text-foreground">{material.name}</span>
        {material.file_size && <span className="text-[10px] text-muted-foreground shrink-0 hidden sm:inline">{formatSize(material.file_size)}</span>}
        <div className="flex items-center gap-1 shrink-0 ml-1">
          {url && (
            <>
              <a href={url} download={material.name} aria-label="Download file">
                <Button variant="ghost" size="icon" className="h-8 w-8 min-h-[36px] min-w-[36px]" title="Download">
                  <Download className="h-4 w-4" />
                </Button>
              </a>
              <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Open in new tab">
                <Button variant="ghost" size="icon" className="h-8 w-8 min-h-[36px] min-w-[36px]" title="Open in new tab">
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </a>
            </>
          )}
          <Button variant="ghost" size="icon" className="h-8 w-8 min-h-[36px] min-w-[36px]" title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            onClick={() => fullscreen ? document.exitFullscreen?.() : document.querySelector('.flex-col.h-full.bg-background')?.requestFullscreen?.()}>
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden relative pb-4">
        {loading && <ViewerLoading />}
        {error && !loading && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <p className="text-sm text-destructive font-medium">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <>
            {cat === 'pdf'  && url && <PDFViewer url={url} fileName={material.name} />}
            {cat === 'docx' && url && <DocxViewer url={url} />}
            {cat === 'image'&& url && <ImageViewer url={url} alt={material.name} />}
            {cat === 'pptx' && <PPTXViewer filePath={material.file_path} mimeType={material.mime_type ?? ''} fileName={material.name} />}
            {cat === 'excel'&& <ExcelViewer filePath={material.file_path} mimeType={material.mime_type ?? ''} fileName={material.name} />}
            {cat === 'csv'  && <ExcelViewer filePath={material.file_path} mimeType={material.mime_type ?? ''} fileName={material.name} />}
            {cat === 'text' && url && <TextFileViewer url={url} />}
            {cat === 'video'&& url && <MediaViewer url={url} filePath={material.file_path} type="video" fileName={material.name} mimeType={material.mime_type ?? undefined} />}
            {cat === 'audio'&& url && <MediaViewer url={url} filePath={material.file_path} type="audio" fileName={material.name} mimeType={material.mime_type ?? undefined} />}
            {cat === 'unsupported' && url && (
              <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-8">
                <div className="rounded-2xl bg-muted/60 p-8"><FileText className="h-12 w-12 text-muted-foreground/40 mx-auto" /></div>
                <p className="font-medium text-sm text-foreground">Preview not available for this file type</p>
                <a href={url} download={material.name}><Button variant="outline" size="sm" className="gap-2"><Download className="h-3.5 w-3.5" />Download</Button></a>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
