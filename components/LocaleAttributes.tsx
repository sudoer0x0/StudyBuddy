'use client'

import { useEffect } from 'react'

/**
 * Sets lang and dir attributes on <html> when locale changes client-side.
 * The root layout script handles the initial state; this handles navigation changes.
 */
export function LocaleAttributes({ locale }: { locale: string }) {
  useEffect(() => {
    const el = document.documentElement
    el.setAttribute('lang', locale)
    el.setAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr')
  }, [locale])
  return null
}
