'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { BookOpen, Loader2, WifiOff, AlertCircle, Eye, EyeOff } from 'lucide-react'

function friendlyAuthError(error: { message?: string; status?: number } | null): string {
  if (!error) return 'An unexpected error occurred'
  const msg = error.message?.toLowerCase() ?? ''
  if (msg.includes('fetch') || msg.includes('network') || msg.includes('failed to fetch'))
    return 'No internet connection. Please check your network and try again.'
  if (msg.includes('invalid login') || msg.includes('invalid credentials'))
    return 'Incorrect email or password. Please try again.'
  if (msg.includes('email not confirmed'))
    return 'Please confirm your email address before signing in. Check your inbox.'
  if (msg.includes('too many') || msg.includes('rate limit') || (error.status ?? 0) === 429)
    return 'Too many attempts. Please wait a few minutes before trying again.'
  if (msg.includes('user not found')) return 'No account found with that email address.'
  if ((error.status ?? 0) >= 500) return 'The server is temporarily unavailable. Please try again shortly.'
  return error.message || 'Sign in failed. Please try again.'
}

function GoogleIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98Z"
      />
    </svg>
  )
}

export default function LoginPage() {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams()
  const locale = params.locale as string
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleGoogleLogin() {
    setGoogleLoading(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()
      const origin = typeof window !== 'undefined' ? window.location.origin : ''
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback?next=/${locale}/dashboard`,
        },
      })
      if (error) {
        setErrorMsg(friendlyAuthError(error))
        setGoogleLoading(false)
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google sign in failed')
      setGoogleLoading(false)
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setErrorMsg(null)

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg('No internet connection. Please check your network and try again.')
      setLoading(false); return
    }

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) { setErrorMsg(friendlyAuthError(error)); setLoading(false) }
      else { router.push(`/${locale}/dashboard`); router.refresh() }
    } catch (err: any) {
      const isOffline = !navigator.onLine || err?.message?.toLowerCase().includes('fetch')
      setErrorMsg(isOffline ? 'No internet connection. Please check your network and try again.' : 'Sign in failed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-primary p-2"><BookOpen className="h-6 w-6 text-primary-foreground" /></div>
            <span className="text-2xl font-bold text-foreground">StudyBuddy</span>
          </div>
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl">{t('auth.welcomeBack')}</CardTitle>
                <CardDescription>{t('auth.signInToContinue')}</CardDescription>
              </div>
              <LanguageSwitcher variant="ghost" />
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
                {errorMsg.includes('internet') || errorMsg.includes('network')
                  ? <WifiOff className="h-4 w-4 mt-0.5 shrink-0" />
                  : <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />}
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Google Sign-in Button */}
            <Button
              type="button"
              variant="outline"
              className="w-full h-10 font-medium flex items-center justify-center gap-2.5 border-border hover:bg-muted/60 transition-colors shadow-xs"
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
            >
              {googleLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleIcon className="h-4 w-4 shrink-0" />
              )}
              <span>{t('auth.continueWithGoogle')}</span>
            </Button>

            {/* Divider */}
            <div className="relative flex items-center justify-center my-1">
              <div className="border-t border-border w-full" />
              <span className="bg-card px-2.5 text-[11px] uppercase tracking-wider text-muted-foreground shrink-0 font-medium">
                {t('auth.orContinueWith')}
              </span>
              <div className="border-t border-border w-full" />
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setErrorMsg(null) }}
                  required
                  autoComplete="email"
                  className="text-base sm:text-sm h-10"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">{t('auth.password')}</Label>
                  <Link href={`/${locale}/auth/forgot-password`} className="text-xs text-primary hover:underline p-1 -mr-1">
                    {t('auth.forgotPassword')}
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => { setPassword(e.target.value); setErrorMsg(null) }}
                    required
                    autoComplete="current-password"
                    className="pr-10 text-base sm:text-sm h-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-0 top-0 bottom-0 px-3 flex items-center justify-center text-muted-foreground hover:text-foreground active:scale-95 transition-transform"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full h-10 font-semibold" disabled={loading || googleLoading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('auth.login')}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="pt-0">
            <p className="text-sm text-muted-foreground text-center w-full">
              {t('auth.noAccount')}{' '}
              <Link href={`/${locale}/auth/signup`} className="text-primary font-medium hover:underline">{t('auth.signUp')}</Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
