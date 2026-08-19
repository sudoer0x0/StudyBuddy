'use client'

import { useEffect, useState } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Sheet { name: string; rows: string[][] }
interface Props { filePath: string; mimeType: string; fileName: string }

function Table({ rows }: { rows: string[][] }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground p-4">This sheet is empty.</p>
  const header = rows[0]
  const body   = rows.slice(1)

  return (
    <div className="overflow-auto h-full">
      <table className="text-xs border-collapse min-w-full">
        <thead className="sticky top-0 z-10">
          <tr>
            {header.map((cell, i) => (
              <th key={i} className="border border-border bg-muted dark:bg-muted/60 px-3 py-1.5 text-left font-semibold text-foreground whitespace-nowrap">
                {cell || <span className="text-muted-foreground/40">Col {i + 1}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri} className={ri % 2 === 0 ? 'bg-background' : 'bg-muted/20 dark:bg-muted/10'}>
              {header.map((_, ci) => (
                <td key={ci} className="border border-border px-3 py-1 text-foreground whitespace-nowrap max-w-xs truncate">
                  {row[ci] ?? ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CsvTable({ rows }: { rows: string[][] }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground p-4">Empty file.</p>
  return (
    <div className="overflow-auto h-full">
      <table className="text-xs border-collapse min-w-full">
        <thead className="sticky top-0 z-10">
          <tr>
            {rows[0].map((cell, i) => (
              <th key={i} className="border border-border bg-muted dark:bg-muted/60 px-3 py-1.5 text-left font-semibold text-foreground whitespace-nowrap">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, ri) => (
            <tr key={ri} className={ri % 2 === 0 ? 'bg-background' : 'bg-muted/20 dark:bg-muted/10'}>
              {rows[0].map((_, ci) => (
                <td key={ci} className="border border-border px-3 py-1 text-foreground whitespace-nowrap max-w-xs truncate">{row[ci] ?? ''}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function ExcelCSVViewer({ filePath, mimeType, fileName }: Props) {
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [csvRows, setCsvRows] = useState<string[][] | null>(null)
  const [activeSheet, setActiveSheet] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true); setError(null); setSheets([]); setCsvRows(null)
    fetch('/api/docview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath, mimeType, fileName }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.error) throw new Error(data.error)
        if (data.type === 'excel') setSheets(data.sheets ?? [])
        if (data.type === 'csv')   setCsvRows(data.rows ?? [])
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [filePath, mimeType, fileName])

  if (loading) return (
    <div className="flex items-center justify-center h-full gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      <span className="text-sm text-muted-foreground">Loading spreadsheet…</span>
    </div>
  )
  if (error) return (
    <div className="flex flex-col items-center justify-center h-full gap-3 px-6 text-center">
      <AlertCircle className="h-8 w-8 text-destructive" />
      <p className="text-sm text-destructive">{error}</p>
    </div>
  )

  // CSV view
  if (csvRows) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="px-3 py-1.5 border-b bg-muted/30 shrink-0">
          <span className="text-xs text-muted-foreground">{csvRows.length} rows · {csvRows[0]?.length ?? 0} columns</span>
        </div>
        <div className="flex-1 overflow-hidden">
          <CsvTable rows={csvRows} />
        </div>
      </div>
    )
  }

  // Excel view
  if (!sheets.length) return <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No data found in this spreadsheet.</div>

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Sheet tabs */}
      {sheets.length > 1 && (
        <div className="flex gap-0.5 px-2 pt-2 border-b shrink-0 overflow-x-auto">
          {sheets.map((s, i) => (
            <button key={i} onClick={() => setActiveSheet(i)}
              className={cn('px-3 py-1.5 text-xs rounded-t font-medium transition-colors whitespace-nowrap',
                i === activeSheet
                  ? 'bg-background border border-b-background text-foreground -mb-px'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )}>
              {s.name}
            </button>
          ))}
        </div>
      )}
      <div className="flex-1 overflow-hidden">
        <Table rows={sheets[activeSheet]?.rows ?? []} />
      </div>
    </div>
  )
}
