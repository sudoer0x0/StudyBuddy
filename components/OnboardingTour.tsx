'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  BookOpen,
  FileText,
  Brain,
  History,
  Sparkles,
  Maximize2,
  Tv,
  PanelLeftClose,
  Timer,
  Palette,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  X,
  UploadCloud,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export function OnboardingTour() {
  const t = useTranslations()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)

  // Only open when triggered from Settings page
  useEffect(() => {
    const handleReplay = () => {
      setStep(0)
      setOpen(true)
    }
    window.addEventListener('open-studybuddy-tour', handleReplay)
    return () => window.removeEventListener('open-studybuddy-tour', handleReplay)
  }, [])

  function handleComplete() {
    setOpen(false)
  }

  const steps = [
    {
      title: t('onboarding.step1Title'),
      desc: t('onboarding.step1Desc'),
      icon: UploadCloud,
      badgeColor: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      highlights: [
        {
          icon: UploadCloud,
          label: 'Direct 50MB Uploads',
          sub: 'PDFs, Word docs, Images, Audio, and Video files',
        },
        {
          icon: PanelLeftClose,
          label: 'Collapsible Sidebar',
          sub: 'Collapse materials to maximize your study reading area',
        },
      ],
    },
    {
      title: t('onboarding.step2Title'),
      desc: t('onboarding.step2Desc'),
      icon: Tv,
      badgeColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
      highlights: [
        {
          icon: Tv,
          label: 'Picture-in-Picture (PiP)',
          sub: 'Watch lecture videos floating while chatting with AI or taking notes',
        },
        {
          icon: Maximize2,
          label: 'Theater & Fullscreen Mode',
          sub: 'Press F or click Fullscreen for distraction-free reading',
        },
      ],
    },
    {
      title: t('onboarding.step3Title'),
      desc: t('onboarding.step3Desc'),
      icon: Brain,
      badgeColor: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
      highlights: [
        {
          icon: Sparkles,
          label: 'AI Study Assistant',
          sub: 'Generate instant chapter summaries, key concepts, and custom quizzes',
        },
        {
          icon: History,
          label: 'Conversation History Drawer',
          sub: 'Click History at the top-right of AI panel to resume past discussions',
        },
      ],
    },
    {
      title: t('onboarding.step4Title'),
      desc: t('onboarding.step4Desc'),
      icon: Timer,
      badgeColor: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
      highlights: [
        {
          icon: Timer,
          label: 'Integrated Pomodoro Focus Timer',
          sub: 'Structured focus blocks and audio bells in the header bar',
        },
        {
          icon: Palette,
          label: 'Custom Theme Colors & Dark Mode',
          sub: 'Pick your favorite accent palette anytime directly from the sidebar',
        },
      ],
    },
  ]

  const current = steps[step]
  const MainIcon = current.icon

  return (
    <Dialog open={open} onOpenChange={v => !v && handleComplete()}>
      <DialogContent className="max-w-xl w-[92vw] sm:max-w-xl p-0 overflow-hidden rounded-3xl border-border bg-card shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>{t('onboarding.welcomeTitle')}</DialogTitle>
          <DialogDescription>{t('onboarding.welcomeSubtitle')}</DialogDescription>
        </DialogHeader>

        {/* Hero Visual Banner */}
        <div className="relative bg-gradient-to-b from-primary/15 via-primary/5 to-transparent px-6 sm:px-8 pt-8 pb-5 text-center border-b border-border/40">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            {t('onboarding.badge')}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
            {t('onboarding.welcomeTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 max-w-md mx-auto leading-relaxed">
            {t('onboarding.welcomeSubtitle')}
          </p>

          {/* Progress Indicators */}
          <div className="flex items-center justify-center gap-2 mt-5">
            {steps.map((_, idx) => (
              <div
                key={idx}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300',
                  idx === step
                    ? 'w-9 bg-primary shadow-sm'
                    : idx < step
                    ? 'w-3.5 bg-primary/40'
                    : 'w-3.5 bg-muted'
                )}
              />
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="p-6 sm:p-7 space-y-5 min-h-[260px] flex flex-col justify-center">
          <div className="flex items-start gap-4">
            <div
              className={cn(
                'rounded-2xl p-3.5 shrink-0 border shadow-sm transition-colors',
                current.badgeColor
              )}
            >
              <MainIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div className="space-y-1.5 flex-1 min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                {current.title}
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed break-words">
                {current.desc}
              </p>
            </div>
          </div>

          {/* Feature Highlights Mock Badges */}
          <div className="space-y-2.5 pt-1">
            {current.highlights.map((h, i) => {
              const HighlightIcon = h.icon
              return (
                <div
                  key={i}
                  className="flex items-center gap-3.5 p-3 rounded-2xl bg-muted/40 border border-border/60 hover:bg-muted/70 transition-colors"
                >
                  <div className="p-2 rounded-xl bg-background shadow-xs text-foreground shrink-0 border border-border/30">
                    <HighlightIcon className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-foreground leading-tight">
                      {h.label}
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-0.5 break-words">
                      {h.sub}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 sm:px-8 py-4 bg-muted/20 border-t border-border/50">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleComplete}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            {t('onboarding.skip')}
          </Button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep(s => s - 1)}
                className="gap-1.5 text-xs h-9 px-3.5"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {t('onboarding.back')}
              </Button>
            )}

            {step < steps.length - 1 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setStep(s => s + 1)}
                className="gap-1.5 text-xs font-semibold shadow-sm h-9 px-4"
              >
                {t('onboarding.next')}
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={handleComplete}
                className="gap-1.5 text-xs font-semibold bg-primary text-primary-foreground shadow-md h-9 px-4"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('onboarding.finish')}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
