'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  ChevronRight,
  ChevronLeft,
  X,
  Sparkles,
  CheckCircle2,
  HelpCircle,
  Maximize2,
  PanelLeftClose,
  UploadCloud,
  Brain,
  History,
  Timer,
  Palette,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export interface TourStep {
  target: string // CSS selector e.g. '[data-tour="materials-toggle"]'
  titleKey: string
  descKey: string
  icon?: React.ComponentType<{ className?: string }>
  fallbackTitle?: string
  fallbackDesc?: string
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'auto'
}

interface SpotlightTourProps {
  tourKey: string // localStorage key e.g. 'sb-course-tour-seen'
  steps: TourStep[]
  autoStartDelay?: number
}

interface TargetRect {
  top: number
  left: number
  width: number
  height: number
  bottom: number
  right: number
}

export function SpotlightTour({
  tourKey,
  steps,
  autoStartDelay = 1000,
}: SpotlightTourProps) {
  const t = useTranslations()
  const [active, setActive] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null)
  const [cardPosition, setCardPosition] = useState<{
    top: number
    left: number
    placement: 'top' | 'bottom' | 'left' | 'right'
  }>({ top: 100, left: 100, placement: 'bottom' })

  const cardRef = useRef<HTMLDivElement>(null)

  // Check if tour should auto-open for first-time visitors
  useEffect(() => {
    try {
      const seen = localStorage.getItem(tourKey)
      if (!seen) {
        const timer = setTimeout(() => {
          setActive(true)
          setCurrentStepIndex(0)
        }, autoStartDelay)
        return () => clearTimeout(timer)
      }
    } catch {}
  }, [tourKey, autoStartDelay])

  // Listen for global custom events to re-trigger tour (e.g. from Help button)
  useEffect(() => {
    const handleReplay = (e: CustomEvent<{ key?: string }>) => {
      if (!e.detail?.key || e.detail.key === tourKey) {
        setCurrentStepIndex(0)
        setActive(true)
      }
    }
    window.addEventListener('start-spotlight-tour' as any, handleReplay)
    return () =>
      window.removeEventListener('start-spotlight-tour' as any, handleReplay)
  }, [tourKey])

  // Update target rect and position tooltip card
  const updatePositions = useCallback(() => {
    if (!active || steps.length === 0) return
    const step = steps[currentStepIndex]
    if (!step) return

    const el = document.querySelector(step.target) as HTMLElement | null

    if (el) {
      const rect = el.getBoundingClientRect()
      // Only set if visible
      if (rect.width > 0 && rect.height > 0) {
        setTargetRect({
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          bottom: rect.bottom,
          right: rect.right,
        })

        // Scroll element into view if partly offscreen
        if (
          rect.top < 60 ||
          rect.bottom > window.innerHeight - 60 ||
          rect.left < 20 ||
          rect.right > window.innerWidth - 20
        ) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }

        // Calculate card position
        const cardWidth = Math.min(390, window.innerWidth - 32)
        const cardHeight = 240 // estimated
        const margin = 14

        let chosenPlacement = step.placement || 'auto'

        if (chosenPlacement === 'auto') {
          // Prefer bottom, then top, then right, then left
          if (rect.bottom + cardHeight + margin < window.innerHeight) {
            chosenPlacement = 'bottom'
          } else if (rect.top - cardHeight - margin > 0) {
            chosenPlacement = 'top'
          } else if (rect.right + cardWidth + margin < window.innerWidth) {
            chosenPlacement = 'right'
          } else {
            chosenPlacement = 'left'
          }
        }

        let top = 0
        let left = 0

        if (chosenPlacement === 'bottom') {
          top = rect.bottom + margin
          left = Math.max(
            16,
            Math.min(
              rect.left + rect.width / 2 - cardWidth / 2,
              window.innerWidth - cardWidth - 16
            )
          )
        } else if (chosenPlacement === 'top') {
          top = Math.max(16, rect.top - cardHeight - margin)
          left = Math.max(
            16,
            Math.min(
              rect.left + rect.width / 2 - cardWidth / 2,
              window.innerWidth - cardWidth - 16
            )
          )
        } else if (chosenPlacement === 'right') {
          top = Math.max(
            16,
            Math.min(
              rect.top + rect.height / 2 - cardHeight / 2,
              window.innerHeight - cardHeight - 16
            )
          )
          left = Math.min(rect.right + margin, window.innerWidth - cardWidth - 16)
        } else {
          // left
          top = Math.max(
            16,
            Math.min(
              rect.top + rect.height / 2 - cardHeight / 2,
              window.innerHeight - cardHeight - 16
            )
          )
          left = Math.max(16, rect.left - cardWidth - margin)
        }

        setCardPosition({
          top,
          left,
          placement: chosenPlacement as 'top' | 'bottom' | 'left' | 'right',
        })
        return
      }
    }

    // Fallback: center in viewport if element is not in DOM or collapsed
    const cardWidth = Math.min(360, window.innerWidth - 32)
    setTargetRect(null)
    setCardPosition({
      top: window.innerHeight / 2 - 110,
      left: window.innerWidth / 2 - cardWidth / 2,
      placement: 'bottom',
    })
  }, [active, steps, currentStepIndex])

  useEffect(() => {
    updatePositions()
    window.addEventListener('resize', updatePositions)
    window.addEventListener('scroll', updatePositions, true)
    return () => {
      window.removeEventListener('resize', updatePositions)
      window.removeEventListener('scroll', updatePositions, true)
    }
  }, [updatePositions])

  // Close / Complete
  const handleComplete = useCallback(() => {
    try {
      localStorage.setItem(tourKey, 'true')
    } catch {}
    setActive(false)
  }, [tourKey])

  const handleNext = useCallback(() => {
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex(i => i + 1)
    } else {
      handleComplete()
    }
  }, [currentStepIndex, steps.length, handleComplete])

  const handlePrev = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(i => i - 1)
    }
  }, [currentStepIndex])

  // Keyboard navigation
  useEffect(() => {
    if (!active) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleComplete()
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault()
        handleNext()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        handlePrev()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [active, handleComplete, handleNext, handlePrev])

  if (!active || steps.length === 0) return null

  const step = steps[currentStepIndex]
  const Icon = step.icon || Sparkles

  const title = t.has(step.titleKey as any)
    ? t(step.titleKey as any)
    : step.fallbackTitle || 'Navigation Guide'
  const desc = t.has(step.descKey as any)
    ? t(step.descKey as any)
    : step.fallbackDesc || ''

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-auto select-none">
      {/* SVG Mask with dark backdrop cutout for targeted element */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none transition-all duration-300"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <mask id={`spotlight-mask-${tourKey}`}>
            {/* White base = transparent cut */}
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left - 6}
                y={targetRect.top - 6}
                width={targetRect.width + 12}
                height={targetRect.height + 12}
                rx="12"
                fill="black"
              />
            )}
          </mask>
        </defs>
        {/* Dark overlay with masked cutout */}
        <rect
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.65)"
          mask={`url(#spotlight-mask-${tourKey})`}
          className="pointer-events-auto cursor-pointer"
          onClick={handleNext}
        />
      </svg>

      {/* Pulsing Glowing Ring around highlighted element */}
      {targetRect && (
        <div
          className="absolute rounded-xl border-2 border-primary shadow-[0_0_20px_rgba(var(--primary-rgb),0.6)] pointer-events-none transition-all duration-300 animate-pulse"
          style={{
            top: targetRect.top - 6,
            left: targetRect.left - 6,
            width: targetRect.width + 12,
            height: targetRect.height + 12,
          }}
        />
      )}

      {/* Floating Interactive Guide Card */}
      <div
        ref={cardRef}
        className="absolute w-[calc(100vw-32px)] sm:w-[390px] bg-card text-card-foreground border border-border/80 rounded-2xl shadow-2xl p-5 pointer-events-auto transition-all duration-300 animate-in fade-in zoom-in-95"
        style={{
          top: cardPosition.top,
          left: cardPosition.left,
        }}
      >
        {/* Top Header Badge & Close Button */}
        <div className="flex items-center justify-between pb-3 border-b border-border/50">
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold">
            <Icon className="h-3.5 w-3.5" />
            <span>
              {t('onboarding.badge')} · {currentStepIndex + 1}/{steps.length}
            </span>
          </div>

          <button
            type="button"
            onClick={handleComplete}
            className="text-muted-foreground hover:text-foreground rounded-lg p-1 transition-colors"
            aria-label="Close tour"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Card Body */}
        <div className="py-3.5 space-y-1.5">
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
            {title}
          </h4>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {desc}
          </p>
        </div>

        {/* Progress Bar Indicator */}
        <div className="flex items-center gap-1 py-1">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={cn(
                'h-1 rounded-full flex-1 transition-all duration-300',
                idx === currentStepIndex
                  ? 'bg-primary'
                  : idx < currentStepIndex
                  ? 'bg-primary/40'
                  : 'bg-muted'
              )}
            />
          ))}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 mt-1 border-t border-border/40">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleComplete}
            className="text-xs text-muted-foreground hover:text-foreground h-8 px-2"
          >
            {t('onboarding.skip')}
          </Button>

          <div className="flex items-center gap-1.5">
            {currentStepIndex > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrev}
                className="h-8 text-xs gap-1 px-2.5"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {t('onboarding.back')}
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              onClick={handleNext}
              className="h-8 text-xs font-semibold gap-1 bg-primary text-primary-foreground shadow-sm px-3"
            >
              {currentStepIndex < steps.length - 1 ? (
                <>
                  {t('onboarding.next')}
                  <ChevronRight className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t('onboarding.finish')}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
