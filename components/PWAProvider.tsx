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
    // ── 1. Immediately Register Service Worker ──
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const register = () => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then(reg => {
            reg.onupdatefound = () => {
              const installingWorker = reg.installing
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    console.log('[PWA] New version ready')
                  }
                }
              }
            }
          })
          .catch(err => {
            console.warn('[PWA] SW registration failed:', err)
          })
      }

      if (document.readyState === 'complete') {
        register()
      } else {
        window.addEventListener('load', register)
      }
    }

    // ── 2. Check if already running in standalone / installed mode ──
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true)

    if (isStandalone) {
      return
    }

    // Check if dismissed recently (within 5 days)
    const dismissed = localStorage.getItem('sb-pwa-dismissed')
    if (dismissed && Date.now() - parseInt(dismissed) < 5 * 24 * 60 * 60 * 1000) {
      return
    }

    // ── 3. Chrome / Android / Desktop Install Prompt ──
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setTimeout(() => setShowInstallBanner(true), 2500)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    // ── 4. iOS Safari Detection ──
    const ua = window.navigator.userAgent.toLowerCase()
    const isIosDevice = /iphone|ipad|ipod/.test(ua) && !(window as any).MSStream
    const isSafari = /safari/.test(ua) && !/chrome|crios|fxios/.test(ua)

    if (isIosDevice && isSafari && !isStandalone && !dismissed) {
      setIsIOS(true)
      setTimeout(() => setShowIOSGuide(true), 4000)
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
    try {
      localStorage.setItem('sb-pwa-dismissed', Date.now().toString())
    } catch {}
  }

  if (!showInstallBanner && !showIOSGuide) return null

  return (
    <aside
      aria-label="App installation banner"
      className="fixed bottom-16 md:bottom-5 left-4 right-4 md:left-auto md:right-5 z-50 max-w-sm mx-auto bg-card/95 backdrop-blur-md border border-border rounded-2xl p-3.5 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary p-2 shrink-0 shadow-xs">
          <Download className="h-5 w-5 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-foreground">Install StudyBuddy App</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
            {isIOS && showIOSGuide ? (
              <span>
                Tap <Share className="inline h-3.5 w-3.5 mx-0.5" /> <strong>Share</strong> then select <strong>&quot;Add to Home Screen&quot;</strong> for full-screen study.
              </span>
            ) : (
              'Install StudyBuddy for quick offline access and full-screen reading.'
            )}
          </p>
          {showInstallBanner && deferredPrompt && (
            <div className="mt-2.5 flex items-center gap-2">
              <Button size="sm" className="h-7 text-xs px-3 font-semibold rounded-lg" onClick={handleInstallClick}>
                Install
              </Button>
              <Button variant="ghost" size="sm" className="h-7 text-xs px-2 text-muted-foreground rounded-lg" onClick={dismissBanner}>
                Not now
              </Button>
            </div>
          )}
        </div>
        <button
          onClick={dismissBanner}
          className="text-muted-foreground hover:text-foreground p-1 -mr-1 -mt-1 rounded-md transition-colors"
          aria-label="Dismiss installation prompt"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  )
}
