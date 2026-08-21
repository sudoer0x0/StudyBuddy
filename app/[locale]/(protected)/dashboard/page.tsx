'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { THEME_COLORS } from '@/components/AppThemeProvider'
import { isColorDark } from '@/lib/color'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { BookOpen, FileText, Trash2, Clock, Plus, Loader2, Search, ArrowUpDown, HelpCircle, Palette, Moon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import { SpotlightTour, TourStep } from '@/components/SpotlightTour'

const DASHBOARD_TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="dashboard-add-course"]',
    titleKey: 'onboarding.dashAddTitle',
    descKey: 'onboarding.dashAddDesc',
    icon: Plus,
    fallbackTitle: 'Create a Course',
    fallbackDesc: 'Click here to create a course. You can choose a custom color and code (e.g. BIO 101) to organize all your study files.',
    placement: 'bottom',
  },
  {
    target: '[data-tour="dashboard-search"]',
    titleKey: 'onboarding.dashSearchTitle',
    descKey: 'onboarding.dashSearchDesc',
    icon: Search,
    fallbackTitle: 'Search & Sort Courses',
    fallbackDesc: 'Quickly search across your courses or sort them by recent activity, name, or code.',
    placement: 'bottom',
  },
  {
    target: '[data-tour="sidebar-theme"]',
    titleKey: 'onboarding.dashThemeTitle',
    descKey: 'onboarding.dashThemeDesc',
    icon: Palette,
    fallbackTitle: 'Accent Theme Colors',
    fallbackDesc: 'Click here to choose your favorite accent color theme across the entire application.',
    placement: 'right',
  },
  {
    target: '[data-tour="sidebar-dark-mode"]',
    titleKey: 'onboarding.dashDarkModeTitle',
    descKey: 'onboarding.dashDarkModeDesc',
    icon: Moon,
    fallbackTitle: 'Dark / Light Mode',
    fallbackDesc: 'Toggle between Dark mode, Light mode, or match your System preference for comfortable studying day or night.',
    placement: 'right',
  },
]

interface Course {
  id: string; name: string; code: string | null; description: string | null
  color: string; created_at: string; updated_at: string; material_count?: number
  last_opened_at?: string
}
type SortKey = 'last_opened' | 'name' | 'date_created' | 'course_code'
const SORT_LABELS: Record<SortKey, string> = {
  last_opened: 'Last Opened', name: 'Name', date_created: 'Date Created', course_code: 'Course Code'
}

function sortCourses(list: Course[], key: SortKey): Course[] {
  return [...list].sort((a, b) => {
    switch (key) {
      case 'last_opened': {
        const da = new Date(a.last_opened_at ?? a.updated_at).getTime()
        const db = new Date(b.last_opened_at ?? b.updated_at).getTime()
        return db - da
      }
      case 'name': return a.name.localeCompare(b.name)
      case 'date_created': return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      case 'course_code':
        return (a.code ?? '').localeCompare(b.code ?? '')
      default: return 0
    }
  })
}

export default function DashboardPage() {
  const t = useTranslations()
  const params = useParams()
  const locale = params.locale as string
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<{ first_name: string | null } | null>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('last_opened')

  // Form state
  const [name, setName] = useState(''); const [code, setCode] = useState('')
  const [desc, setDesc] = useState(''); const [color, setColor] = useState(THEME_COLORS[0].hex)
  const [saving, setSaving] = useState(false)

  const fetchCourses = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('profiles').select('first_name').eq('id', user.id).single()
    setProfile(p)
    const { data } = await supabase.from('courses')
      .select('*, course_materials(count)')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
    // Merge last_opened from localStorage
    const stored = JSON.parse(localStorage.getItem('course-opened') ?? '{}')
    setCourses((data || []).map((c: any) => ({
      ...c,
      material_count: c.course_materials?.[0]?.count ?? 0,
      last_opened_at: stored[c.id] ?? c.updated_at,
    })))
    setLoading(false)
  }, [])

  useEffect(() => { fetchCourses() }, [fetchCourses])

  function trackCourseOpen(id: string) {
    const stored = JSON.parse(localStorage.getItem('course-opened') ?? '{}')
    stored[id] = new Date().toISOString()
    localStorage.setItem('course-opened', JSON.stringify(stored))
  }

  async function createCourse(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSaving(false); return }
    const { error } = await supabase.from('courses').insert({
      name: name.trim(), code: code.trim() || null,
      description: desc.trim() || null, color, user_id: user.id,
    })
    if (error) toast.error(error.message)
    else {
      toast.success('Course created!')
      setOpen(false); setName(''); setCode(''); setDesc(''); setColor(THEME_COLORS[0].hex)
      fetchCourses()
    }
    setSaving(false)
  }

  async function deleteCourse(id: string) {
    const supabase = createClient()
    await supabase.from('courses').delete().eq('id', id)
    toast.success('Course deleted')
    setCourses(prev => prev.filter(c => c.id !== id))
  }

  const filtered = sortCourses(
    courses.filter(c =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.code?.toLowerCase() ?? '').includes(search.toLowerCase())
    ),
    sortKey
  )

  // Dynamic welcome message based on realistic time-of-day slots
  // Deterministic 4-hour slot indexing ensures it stays stable across page reloads and search typing
  const welcomeMessage = useMemo(() => {
    const name = profile?.first_name
    const now = new Date()
    const hour = now.getHours()
    let period: 'morning' | 'afternoon' | 'evening' | 'night'
    if (hour >= 5 && hour < 12) period = 'morning'
    else if (hour >= 12 && hour < 17) period = 'afternoon'
    else if (hour >= 17 && hour < 22) period = 'evening'
    else period = 'night'

    const dayOfYear = Math.floor(
      (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000
    )
    const slot = Math.floor(hour / 4)
    const idx = ((dayOfYear + slot) % 5) + 1
    const msgKey = `dashboard.welcome.${period}${idx}`

    try {
      const raw = t.raw(msgKey as any) as string
      if (name) return raw.replace(/\{name\}/g, name)
      return raw
        .replace(/\{name\}/g, '')
        .replace(/,?\s*!/, '!')
        .replace(/,?\s*\?/, '?')
        .replace(/\s{2,}/g, ' ')
        .trim()
    } catch {
      return t('dashboard.welcomeBack')
    }
  }, [profile?.first_name, t])

  if (loading) return (
    <div className="flex h-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  )

  return (
    <div className="h-full overflow-auto bg-background">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 pb-24 md:pb-8">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {profile?.first_name ? welcomeMessage : t('dashboard.title')}
            </h1>
            <p className="text-muted-foreground mt-1">
              {courses.length} course{courses.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-9 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('start-spotlight-tour', {
                      detail: { key: 'sb-dashboard-tour-seen' },
                    })
                  )
                }
              }}
              title="Dashboard Guide"
            >
              <HelpCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Guide</span>
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button data-tour="dashboard-add-course"><Plus className="h-4 w-4 mr-1" />{t('dashboard.addCourse')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('dashboard.addCourse')}</DialogTitle></DialogHeader>
                <form onSubmit={createCourse} className="space-y-4">
                  <div className="space-y-2">
                    <Label>{t('dashboard.courseName')} *</Label>
                    <Input placeholder="Introduction to Biology" value={name} onChange={e => setName(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('dashboard.courseCode')}</Label>
                    <Input placeholder="BIO 101" value={code} onChange={e => setCode(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('dashboard.courseDescription')}</Label>
                    <Textarea placeholder="Optional description..." value={desc} onChange={e => setDesc(e.target.value)} rows={2} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('dashboard.courseColor')}</Label>
                    <div className="flex gap-1.5 flex-wrap">
                      {THEME_COLORS.map(tc => (
                        <button key={tc.value} type="button" onClick={() => setColor(tc.hex)}
                          className="h-6 w-6 rounded-full border-2 transition-all hover:scale-110"
                          style={{ backgroundColor: tc.hex, borderColor: color === tc.hex ? (isColorDark(tc.hex) ? '#fff' : '#000') : 'transparent', transform: color === tc.hex ? 'scale(1.2)' : undefined }}
                          title={tc.name}
                        />
                      ))}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
                    <Button type="submit" disabled={saving || !name.trim()}>
                      {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {t('dashboard.createCourse')}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Search + Sort bar */}
        <div className="flex items-center gap-2">
          <div data-tour="dashboard-search" className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search courses..."
              className="pl-8 h-9 text-sm"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 h-9">
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{SORT_LABELS[sortKey]}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {(Object.keys(SORT_LABELS) as SortKey[]).map(k => (
                <DropdownMenuItem key={k} onClick={() => setSortKey(k)}
                  className={cn('text-sm', sortKey === k && 'font-semibold text-primary')}>
                  {SORT_LABELS[k]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Empty state */}
        {courses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="rounded-full bg-primary/10 p-6 mb-4">
              <BookOpen className="h-12 w-12 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2 text-foreground">{t('dashboard.noCourses')}</h2>
            <p className="text-muted-foreground mb-6 max-w-sm">{t('dashboard.noCoursesDesc')}</p>
            <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />{t('dashboard.addCourse')}</Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-muted-foreground">No courses match &quot;{search}&quot;</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map(course => {
              const isBlackCourse =
                course.color === '#1c1c1c' ||
                course.color === '#09090b' ||
                course.color === '#000000' ||
                course.color === '#18181b' ||
                course.color.toLowerCase() === 'black'

              const isDarkBlack = isDark && isBlackCourse
              const colorIsDark = isColorDark(course.color)

              const topBarColor = isDarkBlack ? 'rgba(255, 255, 255, 0.35)' : course.color
              const iconBg = isDarkBlack ? 'rgba(255, 255, 255, 0.12)' : course.color + '22'
              const iconColor = isDarkBlack ? '#f4f4f5' : course.color
              const badgeBg = isDarkBlack ? 'rgba(255, 255, 255, 0.16)' : course.color
              const badgeTextColor = isDarkBlack ? '#ffffff' : (colorIsDark ? '#ffffff' : '#1a1a1a')
              const buttonBg = isDarkBlack ? '#f4f4f5' : course.color
              const buttonTextColor = isDarkBlack ? '#09090b' : '#ffffff'

              return (
                <Card key={course.id} className="group relative hover:shadow-md transition-shadow overflow-hidden border border-border bg-card">
                  <div className="h-1.5 w-full" style={{ backgroundColor: topBarColor }} />
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="rounded-lg p-2 shrink-0 transition-colors" style={{ backgroundColor: iconBg }}>
                        {/* BookOpen uses contrast-safe iconColor that pops in both light and dark mode */}
                        <BookOpen className="h-5 w-5" style={{ color: iconColor }} />
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon"
                            className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{t('dashboard.deleteCourse')}</AlertDialogTitle>
                            <AlertDialogDescription>{t('dashboard.deleteConfirm')}</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteCourse(course.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                              {t('common.delete')}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                    <div>
                      <CardTitle className="text-base leading-tight text-foreground">{course.name}</CardTitle>
                      {/* Course code: white on dark-color, color-tinted on light-color */}
                      {course.code && (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide mt-1"
                          style={{
                            backgroundColor: badgeBg,
                            color: badgeTextColor,
                          }}
                        >{course.code}</span>
                      )}
                      {course.description && (
                        <CardDescription className="mt-1 line-clamp-2 text-muted-foreground">{course.description}</CardDescription>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                      <span className="flex items-center gap-1">
                        <FileText className="h-3 w-3" />{course.material_count} {t('dashboard.materials')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span suppressHydrationWarning>{formatDistanceToNow(new Date(course.updated_at), { addSuffix: true })}</span>
                      </span>
                    </div>
                    <Link href={`/${locale}/courses/${course.id}`} onClick={() => trackCourseOpen(course.id)}>
                      <Button
                        className={cn('w-full font-medium transition-colors', isDarkBlack && 'hover:bg-zinc-200')}
                        size="sm"
                        style={{ backgroundColor: buttonBg, color: buttonTextColor }}
                      >
                        {t('dashboard.openCourse')}
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              )
            })}

            {/* Add new */}
            <Card
              className="border-dashed flex flex-col items-center justify-center min-h-[200px] cursor-pointer hover:border-primary hover:bg-primary/5 dark:hover:bg-primary/10 transition-colors border-border"
              onClick={() => setOpen(true)}
            >
              <Plus className="h-8 w-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">{t('dashboard.addCourse')}</p>
            </Card>
          </div>
        )}
      </div>

      {/* Interactive Step-by-Step Dashboard Tour */}
      <SpotlightTour
        tourKey="sb-dashboard-tour-seen"
        steps={DASHBOARD_TOUR_STEPS}
        autoStartDelay={900}
      />
    </div>
  )
}


