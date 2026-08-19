/**
 * lib/security.ts
 * Centralized security utilities: input validation, sanitization, rate limiting.
 * All API routes import from here — no scattered ad-hoc validation.
 */

// ── UUID validation ──────────────────────────────────────────────────────────
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUUID(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

/** Throws a descriptive error if value is not a valid UUID */
export function requireUUID(value: unknown, label: string): string {
  if (!isValidUUID(value)) {
    throw new ValidationError(`Invalid ${label}: must be a UUID`)
  }
  return value
}

// ── Storage path validation ──────────────────────────────────────────────────
/**
 * Validates a Supabase Storage file path to prevent path traversal.
 * Expected format: <userId>/<courseId>/<filename>
 * - No ".." segments
 * - No absolute paths
 * - No null bytes
 * - Must start with a UUID (the userId)
 */
export function isValidStoragePath(path: unknown): path is string {
  if (typeof path !== 'string') return false
  if (path.includes('..') || path.startsWith('/') || path.includes('\0')) return false
  const segments = path.split('/')
  // Must have exactly 3 segments: userId / courseId / filename
  if (segments.length !== 3) return false
  // First two segments must be UUIDs
  if (!UUID_RE.test(segments[0]) || !UUID_RE.test(segments[1])) return false
  // Filename must be non-empty and not contain dangerous chars
  const filename = segments[2]
  if (!filename || /[\x00-\x1f<>:"|?*]/.test(filename)) return false
  return true
}

// ── String sanitization ──────────────────────────────────────────────────────

/** Strip characters that could be used for prompt injection */
export function sanitizeForPrompt(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return ''
  return value
    .slice(0, maxLen)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '') // control chars
    .trim()
}

/** Strip filename to safe characters only */
export function sanitizeFilename(name: unknown): string {
  if (typeof name !== 'string' || !name) return 'file'
  return name
    .slice(0, 255)
    .replace(/[/\\<>:"|?*\x00-\x1f]/g, '_')
    .trim() || 'file'
}

// ── Request size limiting ────────────────────────────────────────────────────

/** Max sizes for different endpoint types */
export const LIMITS = {
  CHAT_BODY_BYTES:   10 * 1024 * 1024,   // 10 MB — images are base64, generous
  EXTRACT_BODY_BYTES: 1 * 1024,           // 1 KB — only filePath + metadata
  UPLOAD_FILE_BYTES: 50 * 1024 * 1024,   // 50 MB — file upload
  MAX_MESSAGE_LENGTH: 32_000,             // chars per message
  MAX_MESSAGES_COUNT: 100,               // max history depth
  MAX_FILES_COUNT: 5,                    // max files per chat message
  MAX_DATAURL_BYTES: 5 * 1024 * 1024,   // 5 MB per dataUrl (base64)
  MAX_TEXT_CONTENT: 32_000,              // chars of extracted text
} as const

// ── In-memory rate limiter ───────────────────────────────────────────────────
// Simple sliding-window rate limiter per user ID.
// For production: replace with Redis/Upstash for multi-instance deployments.

interface WindowEntry { timestamps: number[] }
const windows = new Map<string, WindowEntry>()

/**
 * Check if a user has exceeded the rate limit.
 * @param key     Unique key (e.g. `userId:endpoint`)
 * @param limit   Max requests allowed in the window
 * @param windowMs Window size in milliseconds
 * @returns true if request should be allowed, false if rate limited
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const entry = windows.get(key) ?? { timestamps: [] }
  // Remove timestamps outside the window
  entry.timestamps = entry.timestamps.filter(t => now - t < windowMs)
  if (entry.timestamps.length >= limit) {
    windows.set(key, entry)
    return false // rate limited
  }
  entry.timestamps.push(now)
  windows.set(key, entry)
  return true // allowed
}

// Clean up old entries every 5 minutes to prevent memory leak
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of windows.entries()) {
    if (entry.timestamps.length === 0 || now - Math.max(...entry.timestamps) > 60_000) {
      windows.delete(key)
    }
  }
}, 5 * 60 * 1000)

// ── Custom error classes ─────────────────────────────────────────────────────
export class ValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'ValidationError' }
}

export class AuthError extends Error {
  constructor(message = 'Unauthorized') { super(message); this.name = 'AuthError' }
}

// ── Safe error response ──────────────────────────────────────────────────────
/**
 * Returns a sanitized error message safe for clients.
 * Never exposes stack traces, internal paths, or system details.
 */
export function safeErrorMessage(error: unknown): string {
  if (error instanceof ValidationError) return error.message
  if (error instanceof AuthError) return error.message
  // Log the real error server-side, return a generic message
  if (process.env.NODE_ENV === 'development' && error instanceof Error) return error.message
  return 'An unexpected error occurred. Please try again.'
}
