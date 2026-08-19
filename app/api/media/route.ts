/**
 * /api/media — Authenticated media streaming proxy
 *
 * Authenticates the user, verifies ownership, then streams the file
 * from Supabase Storage with the correct Content-Type header (derived
 * from file extension).  This fixes files that were uploaded with
 * missing or wrong content-type metadata.
 *
 * Supports HTTP Range requests for video/audio seeking.
 *
 * Query params:
 *   path  – storage object path (e.g. userId/courseId/file.mp4)
 *
 * Security:
 *   - Auth required
 *   - Ownership enforced: path userId segment must match auth user
 *   - Only media file extensions are proxied
 *   - Rate limited
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isValidStoragePath, checkRateLimit } from '@/lib/security'

const MEDIA_MIME: Record<string, string> = {
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4',
  webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
  ogv: 'video/ogg', mpeg: 'video/mpeg', '3gp': 'video/3gpp',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac',
  wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac',
  opus: 'audio/ogg',
}

const MEDIA_EXTENSIONS = new Set(Object.keys(MEDIA_MIME))

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new NextResponse('Unauthorized', { status: 401 })

  if (!checkRateLimit(`media:${user.id}`, 120, 60 * 1000)) {
    return new NextResponse('Rate limit exceeded', { status: 429 })
  }

  const filePath = request.nextUrl.searchParams.get('path')
  if (!filePath || !isValidStoragePath(filePath)) {
    return new NextResponse('Invalid path', { status: 400 })
  }

  const pathUserId = filePath.split('/')[0]
  if (pathUserId !== user.id) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
  if (!MEDIA_EXTENSIONS.has(ext)) {
    return new NextResponse('Not a media file', { status: 415 })
  }

  const mime = MEDIA_MIME[ext] ?? 'application/octet-stream'
  const rangeHeader = request.headers.get('range')

  try {
    // Use Supabase's internal download endpoint via a signed URL, then
    // stream the response body with the correct Content-Type header.
    const { data: signed, error: signedErr } = await supabase.storage
      .from('course-materials')
      .createSignedUrl(filePath, 60) // short-lived — we stream immediately

    if (signedErr || !signed?.signedUrl) {
      console.error('[media] Signed URL error:', signedErr?.message)
      return new NextResponse('File not found', { status: 404 })
    }

    // Fetch with Range header if present; follow redirects to the actual CDN
    const fetchHeaders: Record<string, string> = {}
    if (rangeHeader) fetchHeaders['Range'] = rangeHeader

    const upstream = await fetch(signed.signedUrl, {
      headers: fetchHeaders,
      // follow redirects to the actual storage CDN
    })

    if (!upstream.ok && upstream.status !== 206) {
      console.error('[media] Upstream fetch failed:', upstream.status)
      return new NextResponse('Upstream error', { status: upstream.status })
    }

    const contentLength = upstream.headers.get('content-length')
    const contentRange = upstream.headers.get('content-range')
    const totalSize = contentRange
      ? parseInt(contentRange.split('/')[1] ?? contentLength ?? '0', 10)
      : parseInt(contentLength ?? '0', 10)

    const headers = responseHeaders(mime, totalSize, contentRange)
    const status = rangeHeader ? 206 : 200

    // Stream the body directly — no buffering
    return new NextResponse(upstream.body, { status, headers })
  } catch (err) {
    console.error('[media] Unexpected error:', err)
    return new NextResponse('Proxy error', { status: 500 })
  }
}

function responseHeaders(mime: string, totalSize: number, contentRange: string | null): Headers {
  const h = new Headers()
  h.set('Content-Type', mime)
  h.set('Accept-Ranges', 'bytes')
  h.set('Cache-Control', 'public, max-age=3600')
  h.set('Access-Control-Allow-Origin', '*')
  h.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
  h.set('Access-Control-Allow-Headers', 'Range')
  h.set('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges')

  if (contentRange) {
    h.set('Content-Range', contentRange)
  }
  h.set('Content-Length', String(totalSize))

  return h
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range, Content-Type',
      'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges',
      'Access-Control-Max-Age': '86400',
    },
  })
}
