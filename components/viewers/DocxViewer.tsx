'use client'

import { useEffect, useState } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'

interface DocxViewerProps { url: string }

export default function DocxViewer({ url }: DocxViewerProps) {
  const [html, setHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true); setError(null); setHtml(null)

    ;(async () => {
      try {
        const res = await fetch(url)
        const arrayBuffer = await res.arrayBuffer()
        const mammoth = (await import('mammoth')).default
        const result = await mammoth.convertToHtml({ arrayBuffer })

        // ── XSS prevention ────────────────────────────────────────────────
        // mammoth outputs constrained HTML but we sanitize anyway to prevent
        // any crafted DOCX from injecting scripts via embedded content.
        const DOMPurify = (await import('isomorphic-dompurify')).default
        const clean = DOMPurify.sanitize(result.value ?? '', {
          USE_PROFILES: { html: true },
          ALLOWED_TAGS: [
            'h1','h2','h3','h4','h5','h6','p','ul','ol','li',
            'strong','em','u','s','a','table','thead','tbody','tr','th','td',
            'blockquote','pre','code','br','hr','div','span','img',
          ],
          ALLOWED_ATTR: ['href','src','alt','title','class','style'],
        })

        if (!cancelled) {
          setHtml(clean || '<p style="color:gray">Document appears to be empty.</p>')
          setLoading(false)
        }
      } catch (e: any) {
        if (!cancelled) { setError('Failed to load document'); setLoading(false) }
      }
    })()
    return () => { cancelled = true }
  }, [url])

  if (loading) return (
    <div className="flex items-center justify-center h-full gap-2 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" /><span className="text-sm">Converting document…</span>
    </div>
  )
  if (error) return (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
      <AlertCircle className="h-8 w-8 text-destructive" /><p className="text-sm text-destructive">{error}</p>
    </div>
  )

  return (
    <div className="h-full overflow-auto bg-background">
      <div className="max-w-3xl mx-auto py-6 sm:py-10 px-4 sm:px-10">
        <style>{`
          .docx-content { font-family: Georgia, 'Times New Roman', serif; font-size: 15px; line-height: 1.8; color: hsl(var(--foreground)); }
          .docx-content h1 { font-size: 2em; font-weight: 700; margin: 1em 0 0.4em; }
          .docx-content h2 { font-size: 1.5em; font-weight: 600; margin: 0.9em 0 0.35em; }
          .docx-content h3 { font-size: 1.17em; font-weight: 600; margin: 0.8em 0 0.3em; }
          .docx-content p  { margin: 0.6em 0; }
          .docx-content ul, .docx-content ol { margin: 0.5em 0 0.5em 1.8em; }
          .docx-content li { margin: 0.25em 0; }
          .docx-content table { border-collapse: collapse; width: 100%; margin: 1em 0; }
          .docx-content td, .docx-content th { border: 1px solid hsl(var(--border)); padding: 6px 10px; }
          .docx-content th { background: hsl(var(--muted)); font-weight: 600; }
          .docx-content a { color: hsl(var(--primary)); text-decoration: underline; }
        `}</style>
        <div className="docx-content" dangerouslySetInnerHTML={{ __html: html ?? '' }} />
      </div>
    </div>
  )
}
