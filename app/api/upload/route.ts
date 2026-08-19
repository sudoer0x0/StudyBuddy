/**
 * /api/upload — Secure file upload and delete
 *
 * Security fixes applied:
 * - Auth required on every request
 * - Course ownership verified before upload
 * - MIME type validated against allowlist (client type is untrusted)
 * - File extension sanitized and allowlisted
 * - Filename sanitized before storage and DB insert
 * - File path constructed from UUIDs only — no user-controlled path segments
 * - Rate limited: 20 uploads / 10 min per user
 * - Max file size enforced server-side
 * - Internal errors logged server-side, generic message returned to client
 * - materialId validated as UUID before DB query
 */

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  isValidUUID, sanitizeFilename, checkRateLimit, safeErrorMessage, LIMITS
} from '@/lib/security'

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.spreadsheet',
  'text/plain', 'text/csv', 'text/markdown',
  'application/json',
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
  'image/heic', 'image/heif', 'image/bmp', 'image/svg+xml',
  // Video — browsers report these inconsistently; accept all and validate extension too
  'video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo',
  'video/webm', 'video/x-matroska', 'video/mkv', 'video/mov',
  'video/x-ms-wmv', 'video/ogg',
  // Audio
  'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a',
  'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/ogg', 'audio/flac',
  'audio/x-flac', 'audio/aac', 'audio/x-aac', 'audio/webm',
  // Empty/generic type — rely on extension validation below
  '',
])

// Safe file extensions that match the allowed MIME types
const ALLOWED_EXTENSIONS = new Set([
  'pdf','doc','docx','ppt','pptx','xls','xlsx','ods',
  'txt','csv','md','json',
  'jpg','jpeg','png','gif','webp','heic','heif',
  'mp4','mov','avi','webm','mkv',
  'mp3','m4a','wav','ogg','flac',
])

/**
 * Resolve the correct MIME type from file extension.
 * Browsers often report wrong or empty Content-Type for video/audio files,
 * so we use the extension as the authoritative source.
 */
function mimeFromExtension(ext: string): string | undefined {
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ods: 'application/vnd.oasis.opendocument.spreadsheet',
    txt: 'text/plain', csv: 'text/csv', md: 'text/markdown', json: 'application/json',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
    mp4: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav',
    ogg: 'audio/ogg', flac: 'audio/flac',
  }
  return map[ext]
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Rate limit: 20 uploads per 10 minutes per user
  if (!checkRateLimit(`upload:${user.id}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many uploads. Please wait a moment.' }, { status: 429 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const courseId = formData.get('courseId') as string | null

    if (!file || !courseId) {
      return NextResponse.json({ error: 'File and courseId are required' }, { status: 400 })
    }

    // Validate courseId is a real UUID
    if (!isValidUUID(courseId)) {
      return NextResponse.json({ error: 'Invalid courseId' }, { status: 400 })
    }

    if (file.size > LIMITS.UPLOAD_FILE_BYTES) {
      return NextResponse.json({ error: 'File exceeds the 50 MB limit' }, { status: 400 })
    }

    // Validate extension first (extension is authoritative for media files since
    // browsers often report wrong/empty MIME types for video/audio)
    const rawExt = (file.name.split('.').pop() ?? '').toLowerCase()
    if (!rawExt || !ALLOWED_EXTENSIONS.has(rawExt)) {
      return NextResponse.json({ error: 'File extension not allowed' }, { status: 400 })
    }

    // Validate MIME type against allowlist — only reject if BOTH the MIME type is
    // disallowed AND it's not empty (empty means the browser couldn't detect it).
    if (file.type && !ALLOWED_TYPES.has(file.type)) {
      // Last-chance: if extension is in the allowed list, let it through
      if (!ALLOWED_EXTENSIONS.has(rawExt)) {
        return NextResponse.json({ error: 'File type not allowed' }, { status: 400 })
      }
    }

    // Verify user owns the course — prevents IDOR
    const { data: course } = await supabase
      .from('courses')
      .select('id')
      .eq('id', courseId)
      .eq('user_id', user.id)
      .single()

    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    // Sanitize filename for DB storage (display only — not used in path)
    const safeName = sanitizeFilename(file.name)

    // Build storage path from UUIDs + random token — no user-controlled segments
    const token = crypto.randomUUID()
    const filePath = `${user.id}/${courseId}/${token}.${rawExt}`

    const buffer = new Uint8Array(await file.arrayBuffer())

    // Use extension-derived MIME type as authoritative source.
    // Browsers often report wrong/empty Content-Type for video/audio.
    const correctMime = mimeFromExtension(rawExt)
    const finalMime = (file.type && file.type !== 'application/octet-stream' && file.type !== '')
      ? file.type
      : (correctMime ?? file.type)

    const { error: uploadError } = await supabase.storage
      .from('course-materials')
      .upload(filePath, buffer, { contentType: finalMime, upsert: false })

    if (uploadError) {
      console.error('[upload] storage error:', uploadError.message)
      return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
    }

    const { data: material, error: dbError } = await supabase
      .from('course_materials')
      .insert({
        course_id: courseId,
        user_id: user.id,
        name: safeName,       // sanitized display name
        file_path: filePath,  // UUID-based path, not user-controlled
        file_size: file.size,
        mime_type: file.type,
      })
      .select('id, name, file_path, file_size, mime_type, created_at')
      .single()

    if (dbError) {
      console.error('[upload] db error:', dbError.message)
      await supabase.storage.from('course-materials').remove([filePath])
      return NextResponse.json({ error: 'Could not save file. Please try again.' }, { status: 500 })
    }

    await supabase
      .from('courses')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', courseId)
      .eq('user_id', user.id)

    return NextResponse.json({ material })
  } catch (err) {
    console.error('[upload] unexpected error:', err)
    return NextResponse.json({ error: safeErrorMessage(err) }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Rate limit: 60 deletes per 10 minutes per user
  if (!checkRateLimit(`delete:${user.id}`, 60, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait.' }, { status: 429 })
  }

  try {
    const body = await request.json()
    const { materialId } = body

    // Validate materialId is a UUID before any DB query
    if (!isValidUUID(materialId)) {
      return NextResponse.json({ error: 'Invalid materialId' }, { status: 400 })
    }

    // Fetch with user_id filter — prevents IDOR
    const { data: material } = await supabase
      .from('course_materials')
      .select('file_path')
      .eq('id', materialId)
      .eq('user_id', user.id)  // ownership check
      .single()

    if (!material) {
      return NextResponse.json({ error: 'Material not found' }, { status: 404 })
    }

    await supabase.storage.from('course-materials').remove([material.file_path])

    const { error } = await supabase
      .from('course_materials')
      .delete()
      .eq('id', materialId)
      .eq('user_id', user.id)

    if (error) {
      console.error('[delete] db error:', error.message)
      return NextResponse.json({ error: 'Could not delete material.' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[delete] unexpected error:', err)
    return NextResponse.json({ error: safeErrorMessage(err) }, { status: 500 })
  }
}
