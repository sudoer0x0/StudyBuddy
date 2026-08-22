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
      // Sync profile info from user_metadata (e.g. Google full_name, avatar_url)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const meta = user.user_metadata || {}
          const fullName = meta.full_name || meta.name || ''
          const parts = fullName.trim().split(/\s+/)
          const firstName = meta.given_name || meta.first_name || (parts[0] || '')
          const lastName = meta.family_name || meta.last_name || (parts.slice(1).join(' ') || '')
          const avatarUrl = meta.avatar_url || meta.picture || null

          const { data: existing } = await supabase
            .from('profiles')
            .select('id, first_name, avatar_url')
            .eq('id', user.id)
            .maybeSingle()

          if (!existing) {
            await supabase.from('profiles').insert({
              id: user.id,
              first_name: firstName,
              last_name: lastName,
              avatar_url: avatarUrl,
            })
          } else if (!existing.first_name && firstName) {
            await supabase
              .from('profiles')
              .update({
                first_name: firstName,
                last_name: lastName,
                ...(avatarUrl && !existing.avatar_url ? { avatar_url: avatarUrl } : {}),
              })
              .eq('id', user.id)
          }
        }
      } catch (profileErr) {
        console.warn('[locale/auth/callback] Profile sync non-fatal warning:', profileErr)
      }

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
