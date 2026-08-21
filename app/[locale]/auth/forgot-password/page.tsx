'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { BookOpen, Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'

export default function ForgotPasswordPage() {
  const t = useTranslations()
  const params = useParams()
  const locale = params.locale as string
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    if (typeof document !== 'undefined') {
      document.cookie = `sb-locale=${locale}; path=/; max-age=31536000`
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback`,
    })
    if (error) { toast.error(error.message); setLoading(false) }
    else { setSent(true); setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2">
          <div className="rounded-xl bg-primary p-2"><BookOpen className="h-6 w-6 text-primary-foreground" /></div>
          <span className="text-2xl font-bold text-foreground">StudyBuddy</span>
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{t('auth.resetPassword')}</CardTitle>
                <CardDescription>
                  {sent ? 'Check your inbox for a reset link.' : 'Enter your email and we\'ll send you a reset link.'}
                </CardDescription>
              </div>
              <LanguageSwitcher variant="ghost" />
            </div>
          </CardHeader>

          {sent ? (
            <CardContent className="py-6 flex flex-col items-center gap-3 text-center">
              <CheckCircle2 className="h-10 w-10 text-green-500" />
              <p className="font-medium text-foreground">Reset link sent!</p>
              <p className="text-sm text-muted-foreground">Check your email at <span className="font-medium text-foreground">{email}</span> and click the link to reset your password.</p>
            </CardContent>
          ) : (
            <form onSubmit={handleReset}>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">{t('auth.email')}</Label>
                  <Input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    className="text-base sm:text-sm h-10"
                  />
                </div>
              </CardContent>
              <CardFooter>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t('auth.sendResetLink')}
                </Button>
              </CardFooter>
            </form>
          )}

          <CardFooter className="pt-0">
            <Link href={`/${locale}/auth/login`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3 w-3" /> {t('auth.backToLogin')}
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
