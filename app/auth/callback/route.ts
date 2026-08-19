import { createClient } from '@/lib/supabase/server'
import { NextResponse, type NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const token_hash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') // 'recovery', 'signup', 'invite', 'magiclink', 'email_change', 'email'
  const next = url.searchParams.get('next')

  // Determine locale: query param -> cookie -> referer -> default 'en'
  const paramLocale = url.searchParams.get('locale')
  const cookieLocale = request.cookies.get('sb-locale')?.value
  const referer = request.headers.get('referer') ?? ''
  const localeMatch = referer.match(/\/(en|fr|ar)\//)

  const validLocales = ['en', 'fr', 'ar']
  const locale = (paramLocale && validLocales.includes(paramLocale))
    ? paramLocale
    : (cookieLocale && validLocales.includes(cookieLocale))
      ? cookieLocale
      : (localeMatch?.[1] && validLocales.includes(localeMatch[1]))
        ? localeMatch[1]
        : 'en'

  const supabase = await createClient()

  // Helper to determine destination based on flow type
  function getRedirectDestination(flowType: string | null, customNext: string | null): string {
    if (flowType === 'recovery') {
      return `/${locale}/auth/update-password`
    }
    if (flowType === 'invite') {
      return `/${locale}/auth/invite`
    }
    if (customNext && customNext.startsWith('/')) {
      return customNext.startsWith(`/${locale}`) ? customNext : `/${locale}${customNext}`
    }
    return `/${locale}/dashboard`
  }

  // 1. Handle PKCE code exchange (standard Supabase SSR flow)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const destination = getRedirectDestination(type, next)
      return NextResponse.redirect(new URL(destination, url.origin))
    }
    console.error('[auth/callback] PKCE exchange error:', error.message)
  }

  // 2. Handle token_hash verification (OTP / older email templates)
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ type: type as any, token_hash })
    if (!error) {
      const destination = getRedirectDestination(type, next)
      return NextResponse.redirect(new URL(destination, url.origin))
    }
    console.error('[auth/callback] verifyOtp error:', error.message)
  }

  // Error fallback
  return NextResponse.redirect(new URL(`/${locale}/auth/login?error=link_expired`, url.origin))
}

