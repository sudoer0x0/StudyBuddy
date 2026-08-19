'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

/**
 * Global client-side listener for Supabase authentication events and URL hash fragments.
 * When Supabase redirects with a hash fragment (e.g. #access_token=...&type=recovery),
 * the server/middleware never receives the hash. This component captures those tokens,
 * detects the auth event, and navigates the user to the correct page.
 */
export function AuthListener({ locale }: { locale: string }) {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const supabase = createClient()

    // 1. Process URL hash fragment on mount if present
    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash.substring(1)
      const params = new URLSearchParams(hash)
      const type = params.get('type')
      const error = params.get('error')
      const errorDescription = params.get('error_description')

      if (error) {
        toast.error(errorDescription ? decodeURIComponent(errorDescription.replace(/\+/g, ' ')) : 'Authentication failed')
        // Clean hash from URL
        window.history.replaceState(null, '', window.location.pathname)
      } else if (type === 'recovery') {
        // Clear hash and route to update-password page
        window.history.replaceState(null, '', window.location.pathname)
        router.push(`/${locale}/auth/update-password`)
      } else if (type === 'invite') {
        window.history.replaceState(null, '', window.location.pathname)
        router.push(`/${locale}/auth/invite`)
      } else if (type === 'signup' || type === 'magiclink' || type === 'email_change') {
        window.history.replaceState(null, '', window.location.pathname)
        if (pathname === `/${locale}` || pathname.includes('/auth/login') || pathname.includes('/auth/signup')) {
          router.push(`/${locale}/dashboard`)
          router.refresh()
        }
      }
    }

    // 2. Listen to Supabase Auth state events
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        router.push(`/${locale}/auth/update-password`)
      } else if (event === 'USER_UPDATED') {
        // Can happen after password change or email change
        router.refresh()
      } else if (event === 'SIGNED_IN') {
        // If user signs in via magic link or email confirmation while on landing or auth pages
        const isAuthOrLanding =
          pathname === `/${locale}` ||
          pathname === '/' ||
          pathname.includes('/auth/login') ||
          pathname.includes('/auth/signup')

        if (isAuthOrLanding && session?.user) {
          // If in recovery mode, do not redirect to dashboard
          const isRecovery = window.location.hash.includes('type=recovery') || pathname.includes('update-password')
          if (!isRecovery) {
            router.push(`/${locale}/dashboard`)
            router.refresh()
          }
        }
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [locale, pathname, router])

  return null
}
