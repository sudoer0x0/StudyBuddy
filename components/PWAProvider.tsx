'use client'

import { useEffect, useState } from 'react'
import { Download, X, Share } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function PWAProvider() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [showIOSGuide, setShowIOSGuide] = useState(false)

  useEffect(() => {
    // ── 1. Register Service Worker ──
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then(registration => {
            // Check for updates
            registration.onupdatefound = () => {
              const installingWorker = registration.installing
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    console.log('[SW] New version available')
                  }
                }
              }
            }
          })
          .catch(err => {
            console.warn('[SW] Registration failed:', err)
          })
      })
    }

    // ── 2. Check if already installed / standalone ──
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true)

    if (isStandalone) {
      return
    }

    // Check if dismissed recently
    const dismissed = localStorage.getItem('sb-pwa-dismissed')
    if (dismissed && Date.now() - parseInt(dismissed) < 7 * 24 * 60 * 60 * 1000) {
      return
    }

    // ── 3. Android / Chrome Install Prompt ──
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      // Show prompt after a short delay on mobile
      setTimeout(() => setShowInstallBanner(true), 3000)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    // ── 4. iOS Safari Detection ──
    const userAgent = window.navigator.userAgent.toLowerCase()
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent) && !(window as any).MSStream
    const isSafari = /safari/.test(userAgent) && !/chrome|crios|fxios/.test(userAgent)

    if (isIosDevice && isSafari && !isStandalone) {
      setIsIOS(true)
      // Only show iOS guide if not dismissed
      if (!dismissed) {
        setTimeout(() => setShowIOSGuide(true), 5000)
      }
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  async function handleInstallClick() {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setShowInstallBanner(false)
    }
    setDeferredPrompt(null)
  }

  function dismissBanner() {
    setShowInstallBanner(false)
    setShowIOSGuide(false)
    localStorage.setItem('sb-pwa-dismissed', Date.now().toString())
  }

  if (!showInstallBanner && !showIOSGuide) return null

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 right-4 md:left-auto md:right-4 z-50 max-w-sm mx-auto bg-card/95 backdrop-blur-md border border-border rounded-2xl p-3.5 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary p-2 shrink-0 shadow-xs">
          <Download className="h-5 w-5 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-foreground">Install StudyBuddy App</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
            {isIOS && showIOSGuide ? (
              <span>
                Tap the <Share className="inline h-3.5 w-3.5 mx-0.5" /> <strong>Share</strong> button and select <strong>&quot;Add to Home Screen&quot;</strong> for full-screen study.
              </span>
            ) : (
              'Install for quick offline access and distraction-free full screen.'
            )}
          </p>
          {showInstallBanner && deferredPrompt && (
            <div className="mt-2.5 flex items-center gap-2">
              <Button size="sm" className="h-7 text-xs px-3 font-semibold" onClick={handleInstallClick}>
                Install
              </Button>
              <Button variant="ghost" size="sm" className="h-7 text-xs px-2 text-muted-foreground" onClick={dismissBanner}>
                Not now
              </Button>
            </div>
          )}
        </div>
        <button
          onClick={dismissBanner}
          className="text-muted-foreground hover:text-foreground p-1 -mr-1 -mt-1 rounded-md"
          aria-label="Close installation prompt"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
