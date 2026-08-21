'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { useTheme, THEME_COLORS } from '@/components/ThemeProvider'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Loader2, Camera, Save, LogOut, User, Palette, Globe, Lock, Eye, EyeOff, KeyRound, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

export default function SettingsPage() {
  const t = useTranslations()
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) || 'en'
  const { color: themeColor, setColor: setThemeColor } = useTheme()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [profile, setProfile] = useState<{ id: string; first_name: string | null; last_name: string | null; avatar_url: string | null } | null>(null)
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  // Password update state
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [updatingPassword, setUpdatingPassword] = useState(false)

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push(`/${locale}/auth/login`)
        return
      }
      setEmail(user.email || '')
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (data) {
        setProfile(data)
        setFirstName(data.first_name || '')
        setLastName(data.last_name || '')
        setAvatarUrl(data.avatar_url || null)
      }
      setLoading(false)
    }
    load()
  }, [locale, router])

  async function handleSave() {
    if (!profile) return
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('profiles')
      .update({
        first_name: firstName.trim() || null,
        last_name: lastName.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profile.id)

    if (error) {
      toast.error('Failed to save: ' + error.message)
    } else {
      toast.success(t('settings.saved'))
      router.refresh()
    }
    setSaving(false)
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !profile) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Max 5MB')
      return
    }
    const isHeic =
      file.type === 'image/heic' ||
      file.type === 'image/heif' ||
      file.name.toLowerCase().endsWith('.heic') ||
      file.name.toLowerCase().endsWith('.heif')

    if (!file.type.startsWith('image/') && !isHeic) {
      toast.error('Image files only')
      return
    }
    setUploadingAvatar(true)

    let uploadBlob: Blob = file
    let uploadExt = file.name.split('.').pop() ?? 'jpg'
    if (isHeic) {
      try {
        const heic2any = (await import('heic2any')).default
        uploadBlob = (await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.88 })) as Blob
        uploadExt = 'jpg'
      } catch (convErr) {
        console.warn('HEIC conversion failed, uploading original', convErr)
        uploadBlob = file
      }
    }

    const supabase = createClient()
    const filePath = `${profile.id}/avatar.${uploadExt}`
    const { error: upErr } = await supabase.storage
      .from('avatars')
      .upload(filePath, uploadBlob, { upsert: true, contentType: isHeic ? 'image/jpeg' : file.type })

    if (upErr) {
      toast.error('Upload failed: ' + upErr.message)
      setUploadingAvatar(false)
      return
    }
    const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath)
    await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
      .eq('id', profile.id)

    setAvatarUrl(publicUrl)
    toast.success('Photo updated!')
    router.refresh()
    setUploadingAvatar(false)
    e.target.value = ''
  }

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match')
      return
    }
    setUpdatingPassword(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Password updated successfully!')
      setNewPassword('')
      setConfirmPassword('')
    }
    setUpdatingPassword(false)
  }

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push(`/${locale}/auth/login`)
    router.refresh()
  }

  const initials =
    [firstName, lastName].filter(Boolean).map(n => n[0].toUpperCase()).join('') ||
    email?.[0]?.toUpperCase() ||
    '?'

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="h-full overflow-auto bg-background">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-24 md:pb-8">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t('settings.title')}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">{t('settings.profileDesc')}</p>
        </div>

        {/* Profile Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4" />
              {t('settings.profile')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="h-20 w-20">
                  {avatarUrl && <AvatarImage src={avatarUrl} />}
                  <AvatarFallback className="text-xl bg-primary text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="absolute -bottom-1 -right-1 rounded-full bg-primary p-1.5 text-white shadow hover:bg-primary/90 disabled:opacity-50"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Camera className="h-3 w-3" />
                  )}
                </button>
              </div>
              <div>
                <p className="text-sm font-medium">{t('settings.avatar')}</p>
                <p className="text-xs text-muted-foreground">JPG, PNG, WebP · max 5MB</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 h-7 text-xs"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                >
                  {uploadingAvatar ? 'Uploading...' : t('settings.changeAvatar')}
                </Button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.heic,.heif"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('auth.firstName')}</Label>
                <Input
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  placeholder="John"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('auth.lastName')}</Label>
                <Input
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  placeholder="Doe"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t('auth.email')}</Label>
              <Input value={email} disabled className="bg-muted text-muted-foreground" />
              <p className="text-[10px] text-muted-foreground">{t('settings.emailNote')}</p>
            </div>
            <Button onClick={handleSave} disabled={saving} size="sm">
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-3.5 w-3.5" />
                  {t('settings.saveChanges')}
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Security & Password Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4" />
              Security & Password
            </CardTitle>
            <CardDescription>Update your account password</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordUpdate} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs">New password</Label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Min. 6 characters"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    required
                    className="pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(s => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Confirm new password</Label>
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Repeat new password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                />
                {confirmPassword && newPassword !== confirmPassword && (
                  <p className="text-xs text-destructive">Passwords do not match</p>
                )}
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={
                  updatingPassword ||
                  !newPassword ||
                  newPassword.length < 6 ||
                  newPassword !== confirmPassword
                }
              >
                {updatingPassword ? (
                  <>
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    Updating password...
                  </>
                ) : (
                  <>
                    <KeyRound className="mr-2 h-3.5 w-3.5" />
                    Update Password
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Theme color Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Palette className="h-4 w-4" />
              {t('settings.theme')}
            </CardTitle>
            <CardDescription>{t('settings.themeDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-3 flex-wrap">
              {THEME_COLORS.map(tc => (
                <button
                  key={tc.value}
                  onClick={() => setThemeColor(tc.value)}
                  title={tc.name}
                  className="flex flex-col items-center gap-1.5 group"
                >
                  <div
                    className={cn(
                      'h-9 w-9 rounded-full border-4 transition-all shadow-xs',
                      themeColor === tc.value
                        ? 'border-foreground scale-110'
                        : 'border-transparent hover:scale-105'
                    )}
                    style={{ backgroundColor: tc.hex }}
                  />
                  <span
                    className={cn(
                      'text-[10px]',
                      themeColor === tc.value ? 'font-semibold' : 'text-muted-foreground'
                    )}
                  >
                    {tc.name}
                  </span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Language Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="h-4 w-4" />
              {t('settings.language')}
            </CardTitle>
            <CardDescription>{t('settings.languageDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <LanguageSwitcher variant="outline" />
          </CardContent>
        </Card>

        {/* Feature Guide Tour Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              {t('settings.tutorial')}
            </CardTitle>
            <CardDescription>{t('settings.tutorialDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('open-studybuddy-tour'))
                }
              }}
              className="gap-2 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              {t('onboarding.replay')}
            </Button>
          </CardContent>
        </Card>

        {/* Account Sign Out Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base text-foreground">{t('settings.account')}</CardTitle>
          </CardHeader>
          <CardContent>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-md border border-red-300 dark:border-red-800 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('settings.signOut')}
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
