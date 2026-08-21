'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { BookOpen, Loader2, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

export default function SignupPage() {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams()
  const locale = params.locale as string
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const passwordMismatch = confirm.length > 0 && password !== confirm

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    if (password.length < 6) { setErrorMsg('Password must be at least 6 characters.'); return }
    if (password !== confirm) { setErrorMsg('Passwords do not match.'); return }
    if (typeof document !== 'undefined') {
      document.cookie = `sb-locale=${locale}; path=/; max-age=31536000`
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const supabase = createClient()
    const { error } = await supabase.auth.signUp({
      email, password,
      options: {
        data: { first_name: firstName, last_name: lastName },
        emailRedirectTo: `${origin}/auth/callback`,
      },
    })
    if (error) { setErrorMsg(error.message); setLoading(false) }
    else { toast.success(t('auth.signUpSuccess')); router.push(`/${locale}/auth/login`) }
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
                <CardTitle className="text-xl">{t('auth.signUp')}</CardTitle>
                <CardDescription>{t('auth.enterDetails')}</CardDescription>
              </div>
              <LanguageSwitcher variant="ghost" />
            </div>
          </CardHeader>
          <form onSubmit={handleSignup}>
            <CardContent className="space-y-4">
              {errorMsg && (
                <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t('auth.firstName')}</Label>
                  <Input
                    id="firstName"
                    placeholder="John"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    required
                    className="text-base sm:text-sm h-10"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{t('auth.lastName')}</Label>
                  <Input
                    id="lastName"
                    placeholder="Doe"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    required
                    className="text-base sm:text-sm h-10"
                  />
                </div>
              </div>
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
                <Label htmlFor="password">{t('auth.password')}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder={t('auth.minPassword')}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setErrorMsg(null) }}
                    required
                    autoComplete="new-password"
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
              <div className="space-y-2">
                <Label htmlFor="confirm">{t('auth.confirmPassword')}</Label>
                <div className="relative">
                  <Input
                    id="confirm"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Repeat password"
                    value={confirm}
                    onChange={e => { setConfirm(e.target.value); setErrorMsg(null) }}
                    required
                    autoComplete="new-password"
                    className={cn('pr-10 text-base sm:text-sm h-10', passwordMismatch && 'border-destructive')}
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
                {passwordMismatch && <p className="text-xs text-destructive">Passwords do not match</p>}
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-3">
              <Button type="submit" className="w-full" disabled={loading || passwordMismatch || !password || !confirm}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('auth.signUp')}
              </Button>
              <p className="text-sm text-muted-foreground text-center">
                {t('auth.hasAccount')}{' '}
                <Link href={`/${locale}/auth/login`} className="text-primary font-medium hover:underline">{t('auth.login')}</Link>
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  )
}
