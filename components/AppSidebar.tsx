'use client'

import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { useAccentTheme as useColorTheme, THEME_COLORS } from '@/components/AppThemeProvider'
import { useTheme as useDarkMode } from 'next-themes'
import {
  BookOpen, LayoutDashboard, Settings, LogOut,
  ChevronLeft, ChevronRight, Palette, Sun, Moon, Monitor,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface Profile { first_name: string | null; last_name: string | null; avatar_url: string | null }
interface AppSidebarProps { profile: Profile | null; email: string | undefined }

export function AppSidebar({ profile, email }: AppSidebarProps) {
  const t = useTranslations()
  const pathname = usePathname()
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) ?? 'en'
  const [collapsed, setCollapsed] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])
  const { color: themeColor, setColor: setThemeColor } = useColorTheme()
  const { theme: darkMode, resolvedTheme, setTheme: setDarkMode } = useDarkMode()
  const isDark = resolvedTheme === 'dark'

  const navItems = [
    { href: `/${locale}/dashboard`, label: t('nav.dashboard'), icon: LayoutDashboard },
    { href: `/${locale}/settings`,  label: t('nav.settings'),  icon: Settings },
  ]

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push(`/${locale}/auth/login`)
    router.refresh()
  }

  const initials = [profile?.first_name, profile?.last_name]
    .filter(Boolean).map(n => n![0].toUpperCase()).join('') || email?.[0]?.toUpperCase() || '?'

  const currentColor = THEME_COLORS.find(c => c.value === themeColor) ?? THEME_COLORS[0]

  // Logo always uses the primary accent color — this responds to both dark mode and theme color
  const logoTextClass = 'text-sidebar-foreground'
  const logoBgClass = 'bg-primary'
  const logoIconClass = 'text-primary-foreground'

  return (
    <TooltipProvider delayDuration={0}>
      <aside className={cn(
        'hidden md:flex h-screen flex-col border-r bg-sidebar transition-all duration-200 shrink-0',
        collapsed ? 'w-14' : 'w-56'
      )}>
        {/* ── Logo ── */}
        <div className={cn('flex items-center border-b py-4', collapsed ? 'justify-center px-3' : 'gap-2 px-4')}>
          <div className={cn('rounded-lg p-1.5 shrink-0', logoBgClass)}>
            <BookOpen className={cn('h-4 w-4', logoIconClass)} />
          </div>
          {!collapsed && (
            <span className={cn('text-base font-bold truncate', logoTextClass)}>StudyBuddy</span>
          )}
        </div>

        {/* ── Nav ── */}
        <nav className="flex-1 space-y-1 px-2 py-3">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/')
            const link = (
              <Link key={href} href={href}
                className={cn(
                  'flex items-center rounded-md py-2 text-sm font-medium transition-colors',
                  collapsed ? 'justify-center px-2' : 'gap-3 px-3',
                  active ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                )}>
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && label}
              </Link>
            )
            return collapsed ? (
              <Tooltip key={href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            ) : link
          })}
        </nav>

        {/* ── Theme colour picker ── */}
        <div data-tour="sidebar-theme" className={cn('px-2 pb-1', collapsed && 'flex justify-center')}>
          <Popover>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  {collapsed ? (
                    <button
                      type="button"
                      aria-label="Accent colour"
                      className="flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-sidebar-accent transition-colors"
                    >
                      <span className="h-4 w-4 rounded-full border-2 border-border shadow" style={{ backgroundColor: currentColor.hex }} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="w-full flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
                    >
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-border shadow shrink-0" style={{ backgroundColor: currentColor.hex }} />
                      <span className="text-xs">{currentColor.name}</span>
                      <Palette className="h-3.5 w-3.5 ml-auto text-muted-foreground" />
                    </button>
                  )}
                </PopoverTrigger>
              </TooltipTrigger>
              {collapsed && <TooltipContent side="right">Accent colour</TooltipContent>}
            </Tooltip>
            <PopoverContent side="right" align={collapsed ? 'center' : 'end'} className="w-56 p-3 z-50">
              <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Accent Colour</p>
              <div className="grid grid-cols-5 gap-2">
                {THEME_COLORS.map(tc => (
                  <Tooltip key={tc.value}>
                    <TooltipTrigger asChild>
                      <button onClick={() => setThemeColor(tc.value)}
                        className={cn('h-7 w-7 rounded-full border-2 transition-all hover:scale-110',
                          themeColor === tc.value ? 'border-foreground scale-110 shadow-md' : 'border-transparent'
                        )}
                        style={{ backgroundColor: tc.hex }}
                      />
                    </TooltipTrigger>
                    <TooltipContent>{tc.name}</TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* ── Dark mode toggle ── */}
        <div data-tour="sidebar-dark-mode" className={cn('px-2 pb-2', collapsed && 'flex justify-center')}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setDarkMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
                  className="flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-sidebar-accent transition-colors"
                >
                  {mounted ? (isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />) : <Monitor className="h-3.5 w-3.5" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Toggle dark mode</TooltipContent>
            </Tooltip>
          ) : (
            <div className="flex items-center gap-1 rounded-md border border-border p-0.5 bg-muted/40">
              {(['light', 'system', 'dark'] as const).map(mode => {
                const Icon = mode === 'light' ? Sun : mode === 'dark' ? Moon : Monitor
                return (
                  <button key={mode} onClick={() => setDarkMode(mode)}
                    className={cn('flex-1 flex items-center justify-center rounded py-1 transition-colors',
                      darkMode === mode ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'
                    )}
                    title={mode}
                  >
                    <Icon className="h-3 w-3" />
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* ── User + collapse ── */}
        <div className="border-t p-2 space-y-1">
          <div className={cn('flex items-center rounded-md px-2 py-1.5 gap-2', collapsed && 'justify-center')}>
            <Avatar className="h-7 w-7 shrink-0">
              {profile?.avatar_url && <AvatarImage src={profile.avatar_url} />}
              <AvatarFallback className="text-xs bg-primary text-primary-foreground">{initials}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate text-sidebar-foreground">
                    {profile?.first_name ? `${profile.first_name} ${profile.last_name ?? ''}`.trim() : email}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">{email}</p>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button onClick={handleLogout}
                      className="h-6 w-6 shrink-0 flex items-center justify-center rounded hover:bg-sidebar-accent text-muted-foreground hover:text-foreground transition-colors">
                      <LogOut className="h-3 w-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{t('auth.logout')}</TooltipContent>
                </Tooltip>
              </>
            )}
          </div>

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
            title={collapsed ? t('nav.expand') : t('nav.collapse')}
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        </div>
      </aside>
    </TooltipProvider>
  )
}
