'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { createClient } from '@/lib/supabase/client'
import { isColorDark } from '@/lib/color'
import { DocumentViewer } from '@/components/DocumentViewer'
import { AIAssistantPanel } from '@/components/AIAssistantPanel'
import { PomodoroTimer } from '@/components/PomodoroTimer'
import { usePomodoroCtx } from '@/components/PomodoroContext'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  ArrowLeft, BookOpen, Loader2, Upload, Trash2, File,
  FileText, FileImage, FileVideo, FileAudio, Download,
  Bot, PanelLeftClose, PanelLeftOpen, GripVertical, WifiOff, ArrowUpDown, Timer,
  BookMarked, HelpCircle, Maximize2, UploadCloud, Brain, History,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import { SpotlightTour, TourStep } from '@/components/SpotlightTour'

const COURSE_TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="materials-toggle"]',
    titleKey: 'onboarding.collapseTitle',
    descKey: 'onboarding.collapseDesc',
    icon: PanelLeftClose,
    fallbackTitle: 'Collapse Materials Panel',
    fallbackDesc: 'Click here to hide or expand your course files list to maximize your reading space anytime.',
    placement: 'bottom',
  },
  {
    target: '[data-tour="upload-area"]',
    titleKey: 'onboarding.uploadTitle',
    descKey: 'onboarding.uploadDesc',
    icon: UploadCloud,
    fallbackTitle: 'Upload Course Files (50MB)',
    fallbackDesc: 'Click or drop files here to upload PDFs, Word docs, images, videos, or audio lectures directly into this course.',
    placement: 'right',
  },
  {
    target: '[data-tour="reader-fullscreen"]',
    titleKey: 'onboarding.fullscreenTitle',
    descKey: 'onboarding.fullscreenDesc',
    icon: Maximize2,
    fallbackTitle: 'Fullscreen & Media Controls',
    fallbackDesc: 'Click here (or press "F") to study in full screen, and click again (or press "Esc") to exit. On videos, use Picture-in-Picture to watch floating lectures while taking notes.',
    placement: 'bottom',
  },
  {
    target: '[data-tour="ai-toggle"]',
    titleKey: 'onboarding.aiToggleTitle',
    descKey: 'onboarding.aiToggleDesc',
    icon: Brain,
    fallbackTitle: 'AI Study Assistant',
    fallbackDesc: 'Toggle the AI Assistant to ask questions about your documents, generate chapter summaries, or practice custom quizzes.',
    placement: 'bottom',
  },
  {
    target: '[data-tour="ai-history"]',
    titleKey: 'onboarding.aiHistoryTitle',
    descKey: 'onboarding.aiHistoryDesc',
    icon: History,
    fallbackTitle: 'AI Chat History Drawer',
    fallbackDesc: 'Click here to open your chat history drawer, where you can view, resume, or delete your previous conversations with the AI.',
    placement: 'left',
  },
  {
    target: '[data-tour="pomodoro-timer"]',
    titleKey: 'onboarding.pomodoroTitle',
    descKey: 'onboarding.pomodoroDesc',
    icon: Timer,
    fallbackTitle: 'Pomodoro Focus Timer',
    fallbackDesc: 'Launch 25-minute Pomodoro study intervals with chime notifications to maintain deep focus.',
    placement: 'bottom',
  },
]

interface Course { id: string; name: string; code: string | null; description: string | null; color: string }
interface Material { id: string; name: string; file_path: string; file_size: number | null; mime_type: string | null; created_at: string; last_opened_at?: string }
type SortKey = 'last_opened' | 'name' | 'kind' | 'size' | 'date_added'

function formatSize(b: number | null) {
  if (!b) return ''
  if (b < 1024) return `${b}B`
  if (b < 1048576) return `${(b / 1024).toFixed(1)}KB`
  return `${(b / 1048576).toFixed(1)}MB`
}

function kindOf(mime: string | null, name: string): string {
  const m = mime ?? ''
  const n = name.toLowerCase()
  if (m === 'application/pdf' || n.endsWith('.pdf')) return 'PDF'
  if (m.includes('word') || n.endsWith('.docx') || n.endsWith('.doc')) return 'Word'
  if (m.includes('presentation') || n.endsWith('.pptx') || n.endsWith('.ppt')) return 'PowerPoint'
  if (m.includes('spreadsheet') || n.endsWith('.xlsx') || n.endsWith('.xls')) return 'Excel'
  if (m === 'text/csv' || n.endsWith('.csv')) return 'CSV'
  if (m.startsWith('image/')) return 'Image'
  if (m.startsWith('video/')) return 'Video'
  if (m.startsWith('audio/')) return 'Audio'
  return 'File'
}

function FileIcon({ mime, name }: { mime: string | null; name: string }) {
  const k = kindOf(mime, name)
  if (k === 'PDF') return <FileText className="h-4 w-4 text-red-500 shrink-0" />
  if (k === 'Word') return <FileText className="h-4 w-4 text-blue-500 shrink-0" />
  if (k === 'PowerPoint') return <FileText className="h-4 w-4 text-orange-500 shrink-0" />
  if (k === 'Excel' || k === 'CSV') return <FileText className="h-4 w-4 text-green-500 shrink-0" />
  if (k === 'Image') return <FileImage className="h-4 w-4 text-purple-500 shrink-0" />
  if (k === 'Video') return <FileVideo className="h-4 w-4 text-pink-500 shrink-0" />
  if (k === 'Audio') return <FileAudio className="h-4 w-4 text-yellow-500 shrink-0" />
  return <File className="h-4 w-4 text-muted-foreground shrink-0" />
}

const SORT_LABELS: Record<SortKey, string> = {
  last_opened: 'Last opened',
  name: 'Name (A–Z)',
  kind: 'File kind',
  size: 'File size',
  date_added: 'Date added',
}

function sortMaterials(list: Material[], key: SortKey): Material[] {
  return [...list].sort((a, b) => {
    if (key === 'last_opened') return new Date(b.last_opened_at ?? 0).getTime() - new Date(a.last_opened_at ?? 0).getTime()
    if (key === 'name') return a.name.localeCompare(b.name)
    if (key === 'kind') return kindOf(a.mime_type, a.name).localeCompare(kindOf(b.mime_type, b.name))
    if (key === 'size') return (b.file_size ?? 0) - (a.file_size ?? 0)
    if (key === 'date_added') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    return 0
  })
}

export default function CoursePage() {
  const t = useTranslations()
  const params = useParams()
  const router = useRouter()
  const locale = (params?.locale as string) || 'en'
  const courseId = (params?.id as string) || ''

  const [course, setCourse] = useState<Course | null>(null)
  const [materials, setMaterials] = useState<Material[]>([])
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [materialsDragOver, setMaterialsDragOver] = useState(false)
  const [materialsOpen, setMaterialsOpen] = useState(true)
  const [aiOpen, setAiOpen] = useState(false)
  const [pomodoroOpen, setPomodoroOpen] = useState(false)
  const [sortKey, setSortKey] = useState<SortKey>('last_opened')
  const [isOffline, setIsOffline] = useState(false)
  const [mobileTab, setMobileTab] = useState<'materials' | 'reader' | 'ai'>('materials')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pomodoroCtx = usePomodoroCtx()

  // Active phase color for the timer button
  const PHASE_COLORS = { work: '#ef4444', short_break: '#3b82f6', long_break: '#22c55e' }
  const timerBtnStyle = pomodoroCtx?.running
    ? { backgroundColor: PHASE_COLORS[pomodoroCtx.phase], color: '#fff' }
    : undefined

  // Offline detection
  useEffect(() => {
    const update = () => setIsOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  const fetchCourse = useCallback(async () => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('courses')
      .select('id, name, code, description, color')
      .eq('id', courseId)
      .single()

    if (error || !data) {
      if (navigator.onLine) {
        toast.error('Course not found')
        router.push(`/${locale}/dashboard`)
      }
      return
    }
    setCourse(data)
    setLoading(false)
  }, [courseId, locale, router])

  const fetchMaterials = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase
      .from('course_materials')
      .select('*')
      .eq('course_id', courseId)
      .order('created_at', { ascending: false })

    // Merge with locally stored last_opened times
    const stored = JSON.parse(localStorage.getItem(`mat-opened-${courseId}`) ?? '{}')
    const enriched = (data || []).map((m: Material) => ({
      ...m,
      last_opened_at: stored[m.id] ?? m.created_at,
    }))
    setMaterials(enriched)
  }, [courseId])

  useEffect(() => {
    fetchCourse()
    fetchMaterials()
  }, [fetchCourse, fetchMaterials])

  function openMaterial(mat: Material) {
    setSelectedMaterial(mat)
    setMobileTab('reader')
    // Track last opened
    const stored = JSON.parse(localStorage.getItem(`mat-opened-${courseId}`) ?? '{}')
    stored[mat.id] = new Date().toISOString()
    localStorage.setItem(`mat-opened-${courseId}`, JSON.stringify(stored))
    setMaterials(prev =>
      prev.map(m => (m.id === mat.id ? { ...m, last_opened_at: stored[mat.id] } : m))
    )
  }

  // Direct client-side upload to Supabase Storage (bypasses Vercel 4.5MB limit)
  async function uploadFiles(files: File[]) {
    if (!files.length) return
    setUploading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      toast.error('You must be logged in to upload')
      setUploading(false)
      return
    }

    const total = files.length
    for (let i = 0; i < total; i++) {
      const file = files[i]
      const toastId = toast.loading(`Uploading ${i + 1}/${total}: "${file.name}"...`)
      try {
        if (file.size > 50 * 1024 * 1024) {
          throw new Error('File exceeds 50MB limit')
        }

        const ext = file.name.split('.').pop()?.toLowerCase() || 'bin'
        const safeName = file.name.replace(/[^a-zA-Z0-9._\- ]/g, '_').trim()
        const storagePath = `${user.id}/${courseId}/${crypto.randomUUID()}.${ext}`

        // Direct upload to Supabase storage bucket
        const { error: uploadError } = await supabase.storage
          .from('course-materials')
          .upload(storagePath, file, {
            contentType: file.type || 'application/octet-stream',
            upsert: false,
          })

        if (uploadError) {
          // Fallback to server route if direct storage fails
          const fd = new FormData()
          fd.append('file', file)
          fd.append('courseId', courseId)
          const res = await fetch('/api/upload', { method: 'POST', body: fd })
          const d = await res.json()
          if (!res.ok) throw new Error(d.error || 'Upload failed')
        } else {
          // Save record to database
          const { error: dbError } = await supabase.from('course_materials').insert({
            course_id: courseId,
            user_id: user.id,
            name: safeName,
            file_path: storagePath,
            file_size: file.size,
            mime_type: file.type || null,
          })
          if (dbError) throw new Error(dbError.message)
        }

        toast.success(`"${file.name}" uploaded successfully`, { id: toastId })
      } catch (err: any) {
        toast.error(`Failed to upload "${file.name}": ${err.message || 'Error'}`, { id: toastId })
      }
    }

    setUploading(false)
    fetchMaterials()
  }

  async function deleteMaterial(mat: Material) {
    const res = await fetch('/api/upload', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ materialId: mat.id }),
    })
    if (!res.ok) {
      toast.error('Failed to delete')
      return
    }
    toast.success('Deleted')
    if (selectedMaterial?.id === mat.id) setSelectedMaterial(null)
    fetchMaterials()
  }

  async function handleDownload(mat: Material) {
    const supabase = createClient()
    const { data } = await supabase.storage
      .from('course-materials')
      .createSignedUrl(mat.file_path, 60)
    if (!data?.signedUrl) {
      toast.error('Failed to get download link')
      return
    }
    const a = document.createElement('a')
    a.href = data.signedUrl
    a.download = mat.name
    a.click()
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }
  if (!course) return null

  const sorted = sortMaterials(materials, sortKey)

  // Materials sidebar content component
  const materialsPanelContent = (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5 border-b shrink-0 gap-1 min-h-[44px]">
        <div>
          <p className="text-xs font-semibold text-foreground">{t('course.materials')}</p>
          <p className="text-[10px] text-muted-foreground">
            {materials.length} file{materials.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {/* Sort menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 min-h-[36px] min-w-[36px]" title="Sort by">
                <ArrowUpDown className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {(Object.keys(SORT_LABELS) as SortKey[]).map(k => (
                <DropdownMenuItem
                  key={k}
                  onClick={() => setSortKey(k)}
                  className={cn('text-xs', sortKey === k && 'font-semibold text-primary')}
                >
                  {SORT_LABELS[k]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 min-h-[36px] min-w-[36px]"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || isOffline}
            title={t('course.uploadMaterial')}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Drop zone */}
      <div
        data-tour="upload-area"
        onDragOver={e => {
          e.preventDefault()
          setMaterialsDragOver(true)
        }}
        onDragLeave={() => setMaterialsDragOver(false)}
        onDrop={e => {
          e.preventDefault()
          setMaterialsDragOver(false)
          uploadFiles(Array.from(e.dataTransfer.files))
        }}
        onClick={() => !uploading && !isOffline && fileInputRef.current?.click()}
        className={cn(
          'mx-2.5 mt-2.5 mb-1.5 border-2 border-dashed rounded-xl p-3 text-center text-xs text-muted-foreground transition-colors cursor-pointer active:scale-[0.99]',
          materialsDragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 bg-card/50',
          (uploading || isOffline) && 'opacity-50 pointer-events-none'
        )}
      >
        <Upload className="h-4 w-4 mx-auto mb-1 opacity-50 text-primary" />
        <span className="font-medium">
          {uploading ? 'Uploading files…' : isOffline ? 'Offline' : 'Tap or drop files to upload (up to 50MB)'}
        </span>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {sorted.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
              <div className="rounded-full bg-muted/60 p-4 mb-3">
                <FileText className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <p className="text-sm font-semibold text-foreground mb-1">
                {t('course.noMaterials')}
              </p>
              <p className="text-xs text-muted-foreground max-w-xs leading-relaxed mb-4">
                Upload your lecture slides, PDFs, or documents to begin reading and chatting with the AI.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 min-h-[36px]"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || isOffline}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload First File
              </Button>
            </div>
          )}

          {sorted.map(mat => (
            <div
              key={mat.id}
              className={cn(
                'group flex items-center gap-2 rounded-lg px-2.5 py-2 cursor-pointer transition-all select-none min-h-[48px] active:scale-[0.99]',
                selectedMaterial?.id === mat.id
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'hover:bg-accent bg-card/40 border border-border/40'
              )}
              onClick={() => {
                openMaterial(mat)
                setMobileTab('reader')
              }}
            >
              <div
                className={cn(
                  'shrink-0 p-1 rounded-md bg-background/50',
                  selectedMaterial?.id === mat.id && '[&_svg]:!text-primary-foreground bg-white/10'
                )}
              >
                <FileIcon mime={mat.mime_type} name={mat.name} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate leading-tight">{mat.name}</p>
                <p
                  className={cn(
                    'text-[10px]',
                    selectedMaterial?.id === mat.id
                      ? 'text-primary-foreground/70'
                      : 'text-muted-foreground'
                  )}
                >
                  {formatSize(mat.file_size)} ·{' '}
                  {formatDistanceToNow(new Date(mat.created_at), { addSuffix: true })}
                </p>
              </div>
              <div className="flex items-center gap-0.5 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0">
                <button
                  onClick={e => {
                    e.stopPropagation()
                    handleDownload(mat)
                  }}
                  className={cn(
                    'rounded-md p-1.5 min-h-[32px] min-w-[32px] flex items-center justify-center transition-colors',
                    selectedMaterial?.id === mat.id
                      ? 'text-primary-foreground hover:bg-white/20'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                  title="Download"
                  aria-label="Download"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      onClick={e => e.stopPropagation()}
                      className={cn(
                        'rounded-md p-1.5 min-h-[32px] min-w-[32px] flex items-center justify-center transition-colors',
                        selectedMaterial?.id === mat.id
                          ? 'text-primary-foreground hover:bg-white/20'
                          : 'text-destructive hover:bg-destructive/10'
                      )}
                      title="Delete"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete file?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Delete &quot;{mat.name}&quot;? This cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => deleteMaterial(mat)}
                        className="bg-destructive text-destructive-foreground"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}

          {/* Mobile Course Overview / Study Tips Card to naturally fill space */}
          {sorted.length > 0 && (
            <div className="mt-4 p-3 rounded-xl border border-border/60 bg-muted/20 space-y-2 lg:hidden">
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: course?.color || '#3b82f6' }}
                />
                <span className="text-xs font-semibold text-foreground">{course?.name}</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                💡 <strong>Study Tip:</strong> Tap any file to open the Reader, or switch to the <strong>AI Assistant</strong> tab to ask questions and generate flashcard summaries from your materials!
              </p>
            </div>
          )}
        </div>
      </ScrollArea>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={e => {
          uploadFiles(Array.from(e.target.files || []))
          e.target.value = ''
        }}
      />
    </div>
  )

  return (
    <div className="flex flex-col h-full bg-background">
      <PomodoroTimer open={pomodoroOpen} onClose={() => setPomodoroOpen(false)} />

      {/* Offline banner */}
      {isOffline && (
        <div className="flex items-center gap-2 px-4 py-1.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 shrink-0">
          <WifiOff className="h-3.5 w-3.5 text-amber-600" />
          <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">
            You are offline — reading is available, uploads and AI chat require a connection.
          </span>
        </div>
      )}

      {/* Top header bar */}
      <header className="flex items-center gap-2 border-b px-3 py-2 bg-background shrink-0 z-10 min-h-[48px]">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 min-h-[36px] min-w-[36px]"
          onClick={() => router.push(`/${locale}/dashboard`)}
          aria-label="Back to Dashboard"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div
          className="rounded-md p-1.5 shrink-0"
          style={{ backgroundColor: course.color + '20' }}
        >
          <BookOpen className="h-4 w-4" style={{ color: course.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xs sm:text-sm font-semibold truncate text-foreground">{course.name}</h1>
            {course.code && (
              <span
                className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold tracking-wide"
                style={{
                  backgroundColor: course.color,
                  color: isColorDark(course.color) ? '#ffffff' : '#1a1a1a',
                }}
              >
                {course.code}
              </span>
            )}
          </div>
          {course.description && (
            <p className="text-[10px] text-muted-foreground truncate hidden sm:block">{course.description}</p>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Desktop panel toggles */}
          <div className="hidden lg:flex items-center gap-1">
            <Button
              data-tour="materials-toggle"
              variant={materialsOpen ? 'secondary' : 'ghost'}
              size="sm"
              className="h-8 text-xs gap-1 px-2.5"
              onClick={() => setMaterialsOpen(v => !v)}
            >
              {materialsOpen ? (
                <PanelLeftClose className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              )}
              <span>{t('course.toggleMaterials')}</span>
            </Button>
            <Button
              data-tour="ai-toggle"
              variant={aiOpen ? 'default' : 'ghost'}
              size="sm"
              className="h-8 text-xs gap-1 px-2.5"
              onClick={() => setAiOpen(v => !v)}
            >
              <Bot className="h-3.5 w-3.5" />
              <span>{t('course.toggleAI')}</span>
            </Button>
          </div>

          {/* Pomodoro Timer button */}
          <Button
            data-tour="pomodoro-timer"
            variant="ghost"
            size="sm"
            className="h-8 text-xs gap-1 px-2 sm:px-2.5 transition-colors min-h-[36px]"
            onClick={() => setPomodoroOpen(true)}
            title="Pomodoro Timer"
            style={timerBtnStyle}
          >
            <Timer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Timer</span>
            {pomodoroCtx?.running && (
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse ml-0.5" />
            )}
          </Button>

          {/* Guide / Tour Replay button */}
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs gap-1 px-2 text-muted-foreground hover:text-foreground min-h-[36px]"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('start-spotlight-tour', {
                    detail: { key: 'sb-course-tour-seen' },
                  })
                )
              }
            }}
            title={t('course.helpTour')}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{t('course.helpTour')}</span>
          </Button>
        </div>
      </header>

      {/* Mobile / Tablet Segmented Tab Bar (<1024px) */}
      <div className="flex lg:hidden border-b bg-muted/40 p-1 gap-1 shrink-0">
        <button
          onClick={() => setMobileTab('materials')}
          className={cn(
            'flex-1 py-2 text-xs font-medium rounded-lg transition-colors text-center flex items-center justify-center gap-1.5 min-h-[40px]',
            mobileTab === 'materials'
              ? 'bg-background shadow-xs text-foreground font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <File className="h-3.5 w-3.5" />
          <span>Files ({materials.length})</span>
        </button>
        <button
          onClick={() => setMobileTab('reader')}
          className={cn(
            'flex-1 py-2 text-xs font-medium rounded-lg transition-colors text-center flex items-center justify-center gap-1.5 min-h-[40px]',
            mobileTab === 'reader'
              ? 'bg-background shadow-xs text-foreground font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <BookMarked className="h-3.5 w-3.5" />
          <span className="truncate max-w-[100px] sm:max-w-[160px]">
            {selectedMaterial ? selectedMaterial.name : 'Reader'}
          </span>
        </button>
        <button
          onClick={() => setMobileTab('ai')}
          className={cn(
            'flex-1 py-2 text-xs font-medium rounded-lg transition-colors text-center flex items-center justify-center gap-1.5 min-h-[40px]',
            mobileTab === 'ai'
              ? 'bg-background shadow-xs text-foreground font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Bot className="h-3.5 w-3.5" />
          <span>AI Tutor</span>
        </button>
      </div>

      {/* Mobile / Tablet Views (<1024px) */}
      <div className="flex-1 overflow-hidden lg:hidden">
        {mobileTab === 'materials' && materialsPanelContent}
        {mobileTab === 'reader' && (
          <div className="h-full flex flex-col bg-background">
            <DocumentViewer
              material={selectedMaterial}
              placeholder={t('course.noDocument')}
              placeholderDesc={t('course.noDocumentDesc')}
              uploading={uploading}
            />
          </div>
        )}
        {mobileTab === 'ai' && (
          <div className="h-full flex flex-col bg-background">
            <AIAssistantPanel
              courseId={course.id}
              courseName={course.name}
              materials={sorted}
              isOffline={isOffline}
            />
          </div>
        )}
      </div>

      {/* Desktop Resizable 3-Panel Split (>= 1024px) */}
      <div className="hidden lg:flex flex-1 overflow-hidden">
        <PanelGroup direction="horizontal" className="h-full">
          {/* Materials panel */}
          {materialsOpen && (
            <>
              <Panel
                id="materials-panel"
                order={1}
                defaultSize={20}
                minSize={12}
                maxSize={35}
                className="flex flex-col border-r bg-background"
              >
                {materialsPanelContent}
              </Panel>
              <PanelResizeHandle className="w-1 bg-border hover:bg-primary/40 transition-colors flex items-center justify-center group cursor-col-resize">
                <GripVertical className="h-4 w-4 text-muted-foreground/30 group-hover:text-primary/60" />
              </PanelResizeHandle>
            </>
          )}

          {/* Reader panel */}
          <Panel id="reader-panel" order={2} minSize={30} className="flex flex-col bg-background">
            <DocumentViewer
              material={selectedMaterial}
              placeholder={t('course.noDocument')}
              placeholderDesc={t('course.noDocumentDesc')}
              uploading={uploading}
            />
          </Panel>

          {/* AI panel */}
          {aiOpen && (
            <>
              <PanelResizeHandle className="w-1 bg-border hover:bg-primary/40 transition-colors flex items-center justify-center group cursor-col-resize">
                <GripVertical className="h-4 w-4 text-muted-foreground/30 group-hover:text-primary/60" />
              </PanelResizeHandle>
              <Panel
                id="ai-panel"
                order={3}
                defaultSize={30}
                minSize={22}
                maxSize={55}
                className="flex flex-col border-l bg-background"
              >
                <AIAssistantPanel
                  courseId={course.id}
                  courseName={course.name}
                  materials={sorted}
                  isOffline={isOffline}
                />
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>

      {/* Interactive Step-by-Step Button Spotlight Tour */}
      <SpotlightTour
        tourKey="sb-course-tour-seen"
        steps={COURSE_TOUR_STEPS}
        autoStartDelay={900}
      />
    </div>
  )
}
