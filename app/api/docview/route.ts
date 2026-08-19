/**
 * /api/docview — Structured document data for viewer components
 *
 * Security fixes:
 * - Auth required
 * - Path traversal prevention via isValidStoragePath
 * - Ownership verified: path userId segment must match auth user
 * - Rate limited: 30 requests per 5 minutes
 * - Internal errors sanitized
 */

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  isValidStoragePath, sanitizeFilename, checkRateLimit, safeErrorMessage
} from '@/lib/security'

async function parseExcelStructured(buffer: Buffer) {
  const ExcelJS = require('exceljs')
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer)
  const sheets: { name: string; rows: string[][] }[] = []
  wb.eachSheet((sheet: any) => {
    const rows: string[][] = []
    sheet.eachRow((row: any) => {
      const cells = (row.values as any[]).slice(1).map((v: any) =>
        v === null || v === undefined ? '' : String(v?.result ?? v?.text ?? v ?? '')
      )
      if (cells.some(c => c !== '')) rows.push(cells)
    })
    sheets.push({ name: String(sheet.name).slice(0, 100), rows })
  })
  return { type: 'excel' as const, sheets }
}

function parseCsvStructured(text: string) {
  const lines = text.trim().split(/\r?\n/).slice(0, 10000) // cap rows
  const rows = lines.map(line => {
    const cells: string[] = []
    let cur = '', inQ = false
    for (const ch of line) {
      if (ch === '"') { inQ = !inQ }
      else if (ch === ',' && !inQ) { cells.push(cur.trim()); cur = '' }
      else { cur += ch }
    }
    cells.push(cur.trim())
    return cells.map(c => c.slice(0, 1000)) // cap cell length
  })
  return { type: 'csv' as const, rows }
}

async function parsePptxStructured(buffer: Buffer) {
  const AdmZip = require('adm-zip')
  const zip = new AdmZip(buffer)
  const slides: { index: number; title: string; bullets: string[]; notes: string }[] = []
  const entries = zip.getEntries()
  const slideEntries = entries
    .filter((e: any) => /^ppt\/slides\/slide(\d+)\.xml$/.test(e.entryName))
    .sort((a: any, b: any) => {
      const na = parseInt(a.entryName.match(/slide(\d+)/)?.[1] ?? '0')
      const nb = parseInt(b.entryName.match(/slide(\d+)/)?.[1] ?? '0')
      return na - nb
    })

  for (let i = 0; i < Math.min(slideEntries.length, 500); i++) { // cap at 500 slides
    const xml = slideEntries[i].getData().toString('utf-8')
    const textRuns = (xml.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) ?? [])
      .map((m: string) => m.replace(/<[^>]+>/g, '').trim())
      .filter(Boolean)
      .map((t: string) => t.slice(0, 500)) // cap text per run

    let title = ''
    const titleBlock = xml.match(/<p:ph[^>]*(?:type="(?:title|ctrTitle)"[^>]*|idx="0"[^>]*)>[\s\S]*?<\/p:sp>/)?.[0]
    if (titleBlock) {
      title = (titleBlock.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) ?? [])
        .map((m: string) => m.replace(/<[^>]+>/g, '')).join(' ').trim()
    }
    if (!title && textRuns.length) title = textRuns[0]
    const bullets = textRuns.filter((t: string) => t !== title).filter(Boolean).slice(0, 50)

    const notesEntry = zip.getEntry(`ppt/notesSlides/notesSlide${i + 1}.xml`)
    let notes = ''
    if (notesEntry) {
      const nXml = notesEntry.getData().toString('utf-8')
      notes = (nXml.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) ?? [])
        .map((m: string) => m.replace(/<[^>]+>/g, '')).join(' ').trim().slice(0, 2000)
    }

    slides.push({ index: i + 1, title: (title || `Slide ${i + 1}`).slice(0, 500), bullets, notes })
  }
  return { type: 'pptx' as const, slides }
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!checkRateLimit(`docview:${user.id}`, 30, 5 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait.' }, { status: 429 })
  }

  try {
    const body = await request.json()
    const { filePath, mimeType, fileName } = body

    // Path traversal prevention
    if (!isValidStoragePath(filePath)) {
      return NextResponse.json({ error: 'Invalid file path' }, { status: 400 })
    }

    // Ownership verification
    const pathUserId = filePath.split('/')[0]
    if (pathUserId !== user.id) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const safeName = sanitizeFilename(fileName ?? filePath).toLowerCase()

    const { data: blob, error } = await supabase.storage.from('course-materials').download(filePath)
    if (error || !blob) return NextResponse.json({ error: 'File not found or access denied' }, { status: 404 })

    const buffer = Buffer.from(await blob.arrayBuffer())

    if (mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' || safeName.endsWith('.pptx'))
      return NextResponse.json(await parsePptxStructured(buffer))

    if (mimeType === 'application/vnd.ms-powerpoint' || safeName.endsWith('.ppt'))
      return NextResponse.json({ type: 'unsupported_ppt', message: 'Old .ppt format is not supported. Convert to .pptx.' })

    if (mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || safeName.endsWith('.xlsx'))
      return NextResponse.json(await parseExcelStructured(buffer))

    if (mimeType === 'application/vnd.ms-excel' || safeName.endsWith('.xls') || safeName.endsWith('.ods')) {
      try { return NextResponse.json(await parseExcelStructured(buffer)) }
      catch { return NextResponse.json({ type: 'unsupported_ppt', message: 'Could not parse this spreadsheet format.' }) }
    }

    if (mimeType === 'text/csv' || safeName.endsWith('.csv'))
      return NextResponse.json(parseCsvStructured(buffer.toString('utf-8')))

    return NextResponse.json({ error: 'Unsupported type' }, { status: 400 })
  } catch (e) {
    console.error('[docview]', e)
    return NextResponse.json({ error: safeErrorMessage(e) }, { status: 500 })
  }
}
