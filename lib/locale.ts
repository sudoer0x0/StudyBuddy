/**
 * Language persistence utilities.
 * Persists the user's selected locale across sessions in localStorage.
 * The middleware reads cookies; the client reads localStorage.
 */

export const LOCALE_STORAGE_KEY = 'sb-locale'
export const SUPPORTED_LOCALES = ['en', 'fr', 'ar'] as const
export type SupportedLocale = typeof SUPPORTED_LOCALES[number]

export function getSavedLocale(): SupportedLocale {
  if (typeof localStorage === 'undefined') return 'en'
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY)
  if (saved && SUPPORTED_LOCALES.includes(saved as SupportedLocale)) {
    return saved as SupportedLocale
  }
  return 'en'
}

export function saveLocale(locale: SupportedLocale): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  }
  // Also set a cookie so the middleware can redirect correctly on first load
  document.cookie = `${LOCALE_STORAGE_KEY}=${locale}; path=/; max-age=31536000; SameSite=Lax`
}
