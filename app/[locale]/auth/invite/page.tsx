'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { BookOpen, Loader2, Eye, EyeOff, CheckCircle, Sparkles, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'

export default function InvitePage() {
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) || 'en'

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const supabase = createClient()

    // 1. Check hash fragment for invite tokens
    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash.substring(1)
      const urlParams = new URLSearchParams(hash)
      if (urlParams.get('type') === 'invite' || urlParams.get('access_token')) {
        setReady(true)
      }
    }

    // 2. Check auth state
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setReady(true)
      }
    })

    // 3. Check existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setReady(true)
      }
    })

    const t = setTimeout(() => setReady(true), 1500)

    return () => {
      subscription.unsubscribe()
      clearTimeout(t)
    }
  }, [])

  async function handleAcceptInvite(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    if (password !== confirm) {
      toast.error('Passwords do not match')
      return
    }
    setLoading(true)
    const supabase = createClient()

    const { data: { user }, error: pwError } = await supabase.auth.updateUser({
      password,
      data: {
        first_name: firstName.trim() || undefined,
        last_name: lastName.trim() || undefined,
      },
    })

    if (pwError) {
      toast.error(pwError.message)
      setLoading(false)
      return
    }

    if (user && (firstName.trim() || lastName.trim())) {
      await supabase.from('profiles').upsert({
        id: user.id,
        first_name: firstName.trim() || null,
        last_name: lastName.trim() || null,
        updated_at: new Date().toISOString(),
      })
    }

    setDone(true)
    toast.success('Welcome to StudyBuddy!')
    setTimeout(() => router.push(`/${locale}/dashboard`), 2000)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2">
          <div className="rounded-xl bg-primary p-2">
            <BookOpen className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="text-2xl font-bold text-foreground">StudyBuddy</span>
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wide mb-1">
              <Sparkles className="h-3.5 w-3.5" />
              Invitation Accepted
            </div>
            <CardTitle>Welcome to StudyBuddy</CardTitle>
            <CardDescription>
              Set up your profile and password to activate your account.
            </CardDescription>
          </CardHeader>
          {done ? (
            <CardContent className="flex flex-col items-center gap-3 py-6">
              <CheckCircle className="h-10 w-10 text-green-500" />
              <p className="font-medium text-center text-foreground">Account activated successfully!</p>
              <p className="text-sm text-muted-foreground">Redirecting you to your dashboard…</p>
            </CardContent>
          ) : !ready ? (
            <CardContent className="py-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Verifying your invitation…</p>
            </CardContent>
          ) : (
            <form onSubmit={handleAcceptInvite}>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First name</Label>
                    <Input
                      id="firstName"
                      placeholder="John"
                      value={firstName}
                      onChange={e => setFirstName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last name</Label>
                    <Input
                      id="lastName"
                      placeholder="Doe"
                      value={lastName}
                      onChange={e => setLastName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pw">Password</Label>
                  <div className="relative">
                    <Input
                      id="pw"
                      type={show ? 'text' : 'password'}
                      placeholder="Min. 6 characters"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      required
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShow(s => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      tabIndex={-1}
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm">Confirm password</Label>
                  <Input
                    id="confirm"
                    type={show ? 'text' : 'password'}
                    placeholder="Repeat password"
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    required
                  />
                  {confirm && password !== confirm && (
                    <p className="text-xs text-destructive">Passwords do not match</p>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex flex-col gap-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading || password !== confirm || !password || password.length < 6}
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Complete Account Setup
                </Button>
                <Link
                  href={`/${locale}/auth/login`}
                  className="flex items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground mt-2"
                >
                  <ArrowLeft className="h-3 w-3" /> Already have an account? Sign in
                </Link>
              </CardFooter>
            </form>
          )}
        </Card>
      </div>
    </div>
  )
}
