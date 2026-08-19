import { createClient } from '@/lib/supabase/server'
import { NextResponse, type NextRequest } from 'next/server'

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ locale: string }> }
) {
  const { locale: rawLocale } = await props.params
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const token_hash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type')
  const next = url.searchParams.get('next')

  const validLocales = ['en', 'fr', 'ar']
  const locale = validLocales.includes(rawLocale) ? rawLocale : 'en'

  const supabase = await createClient()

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

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const destination = getRedirectDestination(type, next)
      return NextResponse.redirect(new URL(destination, url.origin))
    }
    console.error('[locale/auth/callback] PKCE exchange error:', error.message)
  }

  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ type: type as any, token_hash })
    if (!error) {
      const destination = getRedirectDestination(type, next)
      return NextResponse.redirect(new URL(destination, url.origin))
    }
    console.error('[locale/auth/callback] verifyOtp error:', error.message)
  }

  return NextResponse.redirect(new URL(`/${locale}/auth/login?error=link_expired`, url.origin))
}
