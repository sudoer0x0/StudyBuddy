import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'
import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'

const handleI18n = createMiddleware(routing)

const PROTECTED_PATHS = ['/dashboard', '/courses', '/settings']
const AUTH_PATHS = ['/auth/login', '/auth/signup', '/auth/forgot-password']
const LOCALE_COOKIE = 'sb-locale'

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // ── Bypass static PWA assets from i18n middleware ──────────────────────────
  if (
    pathname === '/manifest.json' ||
    pathname === '/site.webmanifest' ||
    pathname === '/sw.js' ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.svg'
  ) {
    return NextResponse.next()
  }

  // ── Locale detection ──────────────────────────────────────────────────────
  const savedLocale = request.cookies.get(LOCALE_COOKIE)?.value
  const validSavedLocale =
    savedLocale && routing.locales.includes(savedLocale as any) ? savedLocale : null

  const localePrefix = routing.locales.find(
    l => pathname.startsWith(`/${l}/`) || pathname === `/${l}`
  )
  const pathWithoutLocale = localePrefix
    ? pathname.replace(`/${localePrefix}`, '') || '/'
    : pathname

  // If user hits `/` but has a saved preferred locale other than default, redirect
  if (validSavedLocale && (!localePrefix || localePrefix !== validSavedLocale)) {
    if (pathWithoutLocale === '/' || pathWithoutLocale === '') {
      const redirectUrl = request.nextUrl.clone()
      redirectUrl.pathname = `/${validSavedLocale}`
      return NextResponse.redirect(redirectUrl)
    }
  }

  // 1. Let next-intl prepare the response (with locale rewrites and headers intact)
  const response = handleI18n(request)

  const isProtected = PROTECTED_PATHS.some(p => pathWithoutLocale.startsWith(p))
  const isAuthPage = AUTH_PATHS.some(p => pathWithoutLocale.startsWith(p))

  if (isProtected || isAuthPage) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    let user = null
    try {
      const { data } = await supabase.auth.getUser()
      user = data?.user ?? null
    } catch {
      // Offline / network failure — allow pass-through
      return response
    }

    const locale = localePrefix ?? validSavedLocale ?? routing.defaultLocale

    if (!user && isProtected) {
      const redirectUrl = new URL(`/${locale}/auth/login`, request.url)
      const redirectResponse = NextResponse.redirect(redirectUrl)
      response.cookies.getAll().forEach(c => redirectResponse.cookies.set(c.name, c.value))
      return redirectResponse
    }

    if (user && isAuthPage) {
      const redirectUrl = new URL(`/${locale}/dashboard`, request.url)
      const redirectResponse = NextResponse.redirect(redirectUrl)
      response.cookies.getAll().forEach(c => redirectResponse.cookies.set(c.name, c.value))
      return redirectResponse
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest\\.json|site\\.webmanifest|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$|api/).*)',
  ],
}
