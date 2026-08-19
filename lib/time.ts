/**
 * Client-safe relative time formatting.
 * formatDistanceToNow is safe in 'use client' components but can cause
 * hydration mismatches if the server and client render at slightly different times.
 * We use suppressHydrationWarning on these spans, or use a stable format.
 */
import { formatDistanceToNow, format } from 'date-fns'

/**
 * Returns a human-readable relative time string.
 * Safe for 'use client' components only.
 */
export function relativeTime(date: string | Date): string {
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true })
  } catch {
    return ''
  }
}

/**
 * Returns an absolute date string — stable between SSR and client.
 */
export function absoluteDate(date: string | Date): string {
  try {
    return format(new Date(date), 'MMM d, yyyy')
  } catch {
    return ''
  }
}
