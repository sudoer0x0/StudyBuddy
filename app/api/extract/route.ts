/**
 * /api/extract — Server-side text extraction from course materials
 *
 * Security fixes applied:
 * - Auth required
 * - filePath validated with isValidStoragePath (prevents path traversal)
 * - File ownership verified: path must start with authenticated user's ID
 * - Rate limited: 30 extractions per 5 minutes per user
 * - Internal parser errors sanitized before client response
 * - fileName sanitized before use
 */

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  isValidStoragePath, sanitizeFilename, checkRateLimit, safeErrorMessage, LIMITS
} from '@/lib/security'

async function parsePdf(buffer: Uint8Array) {
  const { extractText } = await import('unpdf')
  const result = await extractText(buffer, { mergePages: true })
  return { text: (result.text ?? '').trim(), pages: result.totalPages }
}

async function parseWord(buffer: Buffer) {
  const mammoth = require('mammoth')
  const { value } = await mammoth.extractRawText({ buffer })
  return (value ?? '').trim()
}

async function parseExcel(buffer: Buffer) {
  const ExcelJS = require('exceljs')
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer)
  const lines: string[] = []
  wb.eachSheet((sheet: any) => {
    lines.push(`\n## Sheet: ${sheet.name}\n`)
    sheet.eachRow((row: any) => {
      const vals = (row.values as any[]).slice(1).filter((v: any) => v !== null && v !== undefined && v !== '')
      if (vals.length) lines.push(vals.join('\t'))
    })
  })
  return lines.join('\n')
}

async function parsePptx(buffer: Buffer) {
  const AdmZip = require('adm-zip')
  const zip = new AdmZip(buffer)
  const texts: string[] = []
  let n = 1
  for (const entry of zip.getEntries()) {
    if (/^ppt\/slides\/slide\d+\.xml$/.test(entry.entryName)) {
      const xml = entry.getData().toString('utf-8')
      const matches = xml.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) ?? []
      const slide = matches.map((m: string) => m.replace(/<[^>]+>/g, '')).filter(Boolean).join(' ')
      if (slide) texts.push(`[Slide ${n}] ${slide}`)
      n++
    }
  }
  return texts.join('\n')
}

const LIMIT = LIMITS.MAX_TEXT_CONTENT

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Rate limit: 30 extractions per 5 minutes
  if (!checkRateLimit(`extract:${user.id}`, 30, 5 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait.' }, { status: 429 })
  }

  try {
    const body = await request.json()
    const { filePath, mimeType, fileName } = body

    // ── Path traversal prevention ──────────────────────────────────────────
    if (!isValidStoragePath(filePath)) {
      return NextResponse.json({ error: 'Invalid file path' }, { status: 400 })
    }

    // ── Ownership verification ─────────────────────────────────────────────
    // Storage path format: <userId>/<courseId>/<filename>
    const pathUserId = filePath.split('/')[0]
    if (pathUserId !== user.id) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const safeName = sanitizeFilename(fileName ?? filePath)
    const name = safeName.toLowerCase()

    const { data: blob, error: dlErr } = await supabase.storage
      .from('course-materials')
      .download(filePath)

    if (dlErr || !blob) {
      return NextResponse.json({ error: 'File not found or access denied' }, { status: 404 })
    }

    const arrayBuf = await blob.arrayBuffer()
    const buffer = Buffer.from(arrayBuf)
    const trim = (t: string) => ({ text: t.slice(0, LIMIT), truncated: t.length > LIMIT })

    if (mimeType === 'application/pdf' || name.endsWith('.pdf')) {
      try {
        const { text, pages } = await parsePdf(new Uint8Array(arrayBuf))
        if (!text) return NextResponse.json({ text: '', pages, warning: 'No extractable text — may be a scanned PDF.' })
        return NextResponse.json({ pages, ...trim(text) })
      } catch (e: any) {
        console.error('[extract] PDF error:', e.message)
        return NextResponse.json({ error: 'PDF extraction failed' }, { status: 500 })
      }
    }

    if (['application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword'].includes(mimeType)
      || name.endsWith('.docx') || name.endsWith('.doc')) {
      try {
        const text = await parseWord(buffer)
        if (!text) return NextResponse.json({ text: '', warning: 'No text found in this document.' })
        return NextResponse.json(trim(text))
      } catch (e: any) {
        console.error('[extract] Word error:', e.message)
        return NextResponse.json({ error: 'Document extraction failed' }, { status: 500 })
      }
    }

    if (['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel'].includes(mimeType)
      || name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.ods')) {
      try {
        const text = await parseExcel(buffer)
        return NextResponse.json(trim(text))
      } catch (e: any) {
        console.error('[extract] Excel error:', e.message)
        return NextResponse.json({ error: 'Spreadsheet extraction failed' }, { status: 500 })
      }
    }

    if (['application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.ms-powerpoint'].includes(mimeType)
      || name.endsWith('.pptx') || name.endsWith('.ppt')) {
      try {
        const text = await parsePptx(buffer)
        if (!text) return NextResponse.json({ text: '', warning: 'No text found in this presentation.' })
        return NextResponse.json(trim(text))
      } catch (e: any) {
        console.error('[extract] PPTX error:', e.message)
        return NextResponse.json({ error: 'Presentation extraction failed' }, { status: 500 })
      }
    }

    if (mimeType === 'text/csv' || mimeType?.startsWith('text/') || mimeType === 'application/json'
      || name.match(/\.(txt|md|json|js|ts|py|java|c|cpp|html|css|xml|yaml|yml|sh|sql|csv)$/)) {
      const text = buffer.toString('utf-8')
      return NextResponse.json(trim(text))
    }

    return NextResponse.json({ error: 'File type cannot be extracted as text' }, { status: 400 })
  } catch (err) {
    console.error('[extract] unexpected error:', err)
    return NextResponse.json({ error: safeErrorMessage(err) }, { status: 500 })
  }
}
