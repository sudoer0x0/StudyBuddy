'use client'

import Link from 'next/link'
import { useParams, usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { useAccentTheme, THEME_COLORS } from '@/components/AppThemeProvider'
import { useTheme as useDarkMode } from 'next-themes'
import {
  LayoutDashboard,
  Settings,
  LogOut,
  Palette,
  Sun,
  Moon,
  Monitor,
  BookOpen,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useState, useEffect } from 'react'

interface Profile {
  first_name: string | null
  last_name: string | null
  avatar_url: string | null
}

interface MobileNavProps {
  profile: Profile | null
  email: string | undefined
}

export function MobileNav({ profile, email }: MobileNavProps) {
  const t = useTranslations()
  const pathname = usePathname()
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) ?? 'en'
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { color: themeColor, setColor: setThemeColor } = useAccentTheme()
  const { theme: darkMode, resolvedTheme, setTheme: setDarkMode } = useDarkMode()
  const isDark = resolvedTheme === 'dark'

  const initials =
    [profile?.first_name, profile?.last_name]
      .filter(Boolean)
      .map(n => n![0].toUpperCase())
      .join('') ||
    email?.[0]?.toUpperCase() ||
    '?'

  const currentColor = THEME_COLORS.find(c => c.value === themeColor) ?? THEME_COLORS[0]

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push(`/${locale}/auth/login`)
    router.refresh()
  }

  // Hide bottom nav when inside a course viewer on mobile if preferred, or keep minimal
  const isCourseView = pathname.includes('/courses/') && pathname.split('/courses/')[1]?.length > 0

  const navItems = [
    {
      href: `/${locale}/dashboard`,
      label: t('nav.dashboard'),
      icon: LayoutDashboard,
      active: pathname === `/${locale}/dashboard`,
    },
    {
      href: `/${locale}/settings`,
      label: t('nav.settings'),
      icon: Settings,
      active: pathname === `/${locale}/settings` || pathname.startsWith(`/${locale}/settings/`),
    },
  ]

  return (
    <>
      {/* ── Mobile Top App Bar (md:hidden) — Shown on dashboard & settings ── */}
      {!isCourseView && (
        <header className="md:hidden flex items-center justify-between px-4 py-2.5 border-b bg-background/95 backdrop-blur-sm sticky top-0 z-30 shrink-0">
          <Link href={`/${locale}/dashboard`} className="flex items-center gap-2">
            <div className="rounded-lg bg-primary p-1.5 shrink-0 shadow-xs">
              <BookOpen className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-base font-bold text-foreground tracking-tight">StudyBuddy</span>
          </Link>

          <div className="flex items-center gap-2">
            {/* Quick Theme & Dark Mode popover */}
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Appearance & Themes"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs active:scale-95 transition-all"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-border shadow-xs"
                    style={{ backgroundColor: currentColor.hex }}
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-3 z-50 shadow-xl">
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
                      Accent Theme
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {THEME_COLORS.map(tc => (
                        <button
                          key={tc.value}
                          onClick={() => setThemeColor(tc.value)}
                          className={cn(
                            'h-8 w-8 rounded-full border-2 transition-all active:scale-95 flex items-center justify-center',
                            themeColor === tc.value
                              ? 'border-foreground shadow-md scale-105'
                              : 'border-transparent'
                          )}
                          style={{ backgroundColor: tc.hex }}
                          title={tc.name}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="border-t pt-2.5">
                    <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
                      Appearance
                    </p>
                    <div className="grid grid-cols-3 gap-1 rounded-lg border border-border p-1 bg-muted/40">
                      {(['light', 'system', 'dark'] as const).map(mode => {
                        const Icon = mode === 'light' ? Sun : mode === 'dark' ? Moon : Monitor
                        return (
                          <button
                            key={mode}
                            onClick={() => setDarkMode(mode)}
                            className={cn(
                              'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
                              darkMode === mode
                                ? 'bg-background shadow-xs text-foreground font-semibold'
                                : 'text-muted-foreground hover:text-foreground'
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span className="capitalize">{mode}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* User Profile avatar dropdown */}
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="User profile"
                  className="rounded-full ring-2 ring-primary/20 active:scale-95 transition-all"
                >
                  <Avatar className="h-8 w-8">
                    {profile?.avatar_url && <AvatarImage src={profile.avatar_url} />}
                    <AvatarFallback className="text-xs font-semibold bg-primary text-primary-foreground">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-56 p-2 z-50 shadow-xl">
                <div className="px-2 py-1.5 border-b mb-1">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {profile?.first_name
                      ? `${profile.first_name} ${profile.last_name ?? ''}`.trim()
                      : email}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">{email}</p>
                </div>
                <Link
                  href={`/${locale}/settings`}
                  className="flex items-center gap-2 rounded-md px-2 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                >
                  <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                  {t('nav.settings')}
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 rounded-md px-2 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t('auth.logout')}
                </button>
              </PopoverContent>
            </Popover>
          </div>
        </header>
      )}

      {/* ── Mobile Bottom Navigation Bar (md:hidden) ── */}
      <nav
        aria-label="Mobile Navigation"
        className={cn(
          'md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border shadow-lg transition-transform duration-200',
          // If in course viewer, keep it clean or adjust padding
          isCourseView ? 'hidden' : 'flex items-center justify-around px-2 py-1.5'
        )}
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {navItems.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex flex-col items-center justify-center flex-1 py-1.5 px-2 rounded-xl text-[11px] font-medium transition-all min-h-[44px]',
              active
                ? 'text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground active:scale-95'
            )}
          >
            <div
              className={cn(
                'flex items-center justify-center rounded-full p-1 transition-colors',
                active && 'bg-primary/10'
              )}
            >
              <Icon className="h-5 w-5" />
            </div>
            <span className="mt-0.5 leading-none">{label}</span>
          </Link>
        ))}

        {/* Mobile Theme quick trigger in bottom bar */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex flex-col items-center justify-center flex-1 py-1.5 px-2 rounded-xl text-[11px] font-medium text-muted-foreground hover:text-foreground active:scale-95 min-h-[44px]"
            >
              <div className="flex items-center justify-center rounded-full p-1">
                <Palette className="h-5 w-5" />
              </div>
              <span className="mt-0.5 leading-none">Theme</span>
            </button>
          </PopoverTrigger>
          <PopoverContent side="top" align="center" className="w-64 p-3 z-50 shadow-xl mb-2">
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
              Accent Color
            </p>
            <div className="grid grid-cols-5 gap-2">
              {THEME_COLORS.map(tc => (
                <button
                  key={tc.value}
                  onClick={() => setThemeColor(tc.value)}
                  className={cn(
                    'h-8 w-8 rounded-full border-2 transition-all active:scale-95 flex items-center justify-center',
                    themeColor === tc.value
                      ? 'border-foreground shadow-md scale-105'
                      : 'border-transparent'
                  )}
                  style={{ backgroundColor: tc.hex }}
                  title={tc.name}
                />
              ))}
            </div>

            <div className="border-t pt-2.5 mt-2.5">
              <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
                Appearance
              </p>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-border p-1 bg-muted/40">
                {(['light', 'system', 'dark'] as const).map(mode => {
                  const Icon = mode === 'light' ? Sun : mode === 'dark' ? Moon : Monitor
                  return (
                    <button
                      key={mode}
                      onClick={() => setDarkMode(mode)}
                      className={cn(
                        'flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors',
                        darkMode === mode
                          ? 'bg-background shadow-xs text-foreground font-semibold'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="capitalize">{mode}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </nav>
    </>
  )
}
