'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  SkipBack,
  SkipForward,
  Settings2,
  Download,
  RotateCw,
  Tv,
  Film,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface MediaViewerProps {
  url: string // Supabase signed URL (fallback/download)
  filePath: string // Storage path for proxy streaming
  type: 'audio' | 'video'
  fileName: string
  mimeType?: string
}

function formatTime(s: number) {
  if (!isFinite(s) || isNaN(s) || s < 0) return '0:00'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function guessMime(name: string, hint?: string): string {
  if (hint && hint !== 'application/octet-stream' && hint !== '') return hint
  const n = name.toLowerCase()
  if (n.endsWith('.mp4') || n.endsWith('.m4v')) return 'video/mp4'
  if (n.endsWith('.webm')) return 'video/webm'
  if (n.endsWith('.mov')) return 'video/mp4'
  if (n.endsWith('.mkv')) return 'video/x-matroska'
  if (n.endsWith('.avi')) return 'video/x-msvideo'
  if (n.endsWith('.ogv')) return 'video/ogg'
  if (n.endsWith('.mp3')) return 'audio/mpeg'
  if (n.endsWith('.m4a')) return 'audio/mp4'
  if (n.endsWith('.wav')) return 'audio/wav'
  if (n.endsWith('.ogg')) return 'audio/ogg'
  if (n.endsWith('.flac')) return 'audio/flac'
  if (n.endsWith('.aac')) return 'audio/aac'
  if (n.endsWith('.opus')) return 'audio/ogg; codecs=opus'
  return hint ?? 'video/mp4'
}

const MAX_RETRIES = 3
const RETRY_DELAY_MS = 1500

export default function MediaViewer({
  url,
  filePath,
  type,
  fileName,
  mimeType,
}: MediaViewerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [fullscreen, setFullscreen] = useState(false)
  const [showSpeedMenu, setShowSpeedMenu] = useState(false)
  const [buffered, setBuffered] = useState(0)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [retryCount, setRetryCount] = useState(0)
  const [hoverTime, setHoverTime] = useState<number | null>(null)
  const [hoverPos, setHoverPos] = useState(0)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [supportsPiP, setSupportsPiP] = useState(false)

  // Primary stream URL from proxy; fall back directly to signed url if needed
  const streamUrl = `/api/media?path=${encodeURIComponent(filePath)}`
  const activeSrc = retryCount >= 2 ? url : streamUrl
  const mime = guessMime(fileName, mimeType)
  const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

  const getMedia = useCallback(() => {
    return type === 'video' ? videoRef.current : audioRef.current
  }, [type])

  useEffect(() => {
    mountedRef.current = true
    if (typeof document !== 'undefined') {
      setSupportsPiP(
        'pictureInPictureEnabled' in document &&
          Boolean(document.pictureInPictureEnabled)
      )
    }
    return () => {
      mountedRef.current = false
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current)
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    }
  }, [])

  // Auto-hide controls after inactivity during video playback
  const showControlsTemporarily = useCallback(() => {
    setControlsVisible(true)
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    if (playing) {
      controlsTimeoutRef.current = setTimeout(() => {
        if (mountedRef.current && playing) {
          setControlsVisible(false)
          setShowSpeedMenu(false)
        }
      }, 2500)
    }
  }, [playing])

  useEffect(() => {
    if (!playing) {
      setControlsVisible(true)
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    } else {
      showControlsTemporarily()
    }
  }, [playing, showControlsTemporarily])

  const scheduleRetry = useCallback(() => {
    if (retryCount >= MAX_RETRIES) return
    if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current)
    retryTimeoutRef.current = setTimeout(() => {
      if (!mountedRef.current) return
      setRetryCount(c => c + 1)
      setLoading(true)
      setMediaError(null)
    }, RETRY_DELAY_MS)
  }, [retryCount])

  const togglePlay = useCallback(async () => {
    const el = getMedia()
    if (!el) return
    if (el.readyState === 0) return
    try {
      if (el.paused || el.ended) {
        await el.play()
        setPlaying(true)
      } else {
        el.pause()
        setPlaying(false)
      }
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      console.warn('[MediaViewer] Play/pause error:', e)
    }
  }, [getMedia])

  function onTimeUpdate() {
    const el = getMedia()
    if (!el) return
    setCurrentTime(el.currentTime)
    try {
      if (el.buffered.length > 0)
        setBuffered(el.buffered.end(el.buffered.length - 1))
    } catch {}
  }
  function onLoadedMetadata() {
    const el = getMedia()
    setDuration(el?.duration ?? 0)
    setLoading(false)
    setRetryCount(0)
  }
  function onCanPlay() {
    setLoading(false)
    setMediaError(null)
    setRetryCount(0)
  }
  function onEnded() {
    setPlaying(false)
    setControlsVisible(true)
  }
  function onWaiting() {
    setLoading(true)
  }
  function onPlayingEvent() {
    setLoading(false)
    setMediaError(null)
    setPlaying(true)
  }

  function onMediaError() {
    const el = getMedia()
    const code = el?.error?.code
    if (code === 1) return // MEDIA_ERR_ABORTED

    console.warn(`[MediaViewer] Media error (code ${code}) for ${fileName}`)
    setPlaying(false)
    setLoading(false)

    if ((code === 4 || !code) && retryCount < MAX_RETRIES) {
      console.log(`[MediaViewer] Retrying (${retryCount + 1}/${MAX_RETRIES})...`)
      scheduleRetry()
      return
    }

    let msg = 'Playback error — this format may not be supported in your browser.'
    if (code === 4) msg = 'This file cannot be played. Try downloading it instead.'
    else if (code === 3)
      msg = 'Media decoding failed. The codec may not be available in this browser.'
    else if (code === 2)
      msg = 'Network error while loading the media file. Please try again.'
    setMediaError(msg)
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const el = getMedia()
    const bar = progressRef.current
    if (!el || !bar || !duration) return
    const rect = bar.getBoundingClientRect()
    el.currentTime =
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * duration
  }

  function handleMouseMoveProgress(e: React.MouseEvent<HTMLDivElement>) {
    const bar = progressRef.current
    if (!bar || !duration) return
    const rect = bar.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    setHoverTime(ratio * duration)
    setHoverPos(ratio * 100)
  }

  function changeVolume(v: number) {
    const el = getMedia()
    setVolume(v)
    if (el) {
      el.volume = v
      el.muted = v === 0
    }
    setMuted(v === 0)
  }

  function toggleMute() {
    const el = getMedia()
    if (!el) return
    el.muted = !el.muted
    setMuted(el.muted)
  }

  function setPlaybackRate(s: number) {
    const el = getMedia()
    if (el) el.playbackRate = s
    setSpeed(s)
    setShowSpeedMenu(false)
  }

  function skip(secs: number) {
    const el = getMedia()
    if (!el) return
    el.currentTime = Math.max(
      0,
      Math.min(duration || el.duration, el.currentTime + secs)
    )
  }

  function toggleFullscreen() {
    if (type !== 'video') return
    if (!document.fullscreenElement) containerRef.current?.requestFullscreen?.()
    else document.exitFullscreen?.()
  }

  async function togglePiP() {
    if (type !== 'video' || !videoRef.current) return
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture()
      } else if (document.pictureInPictureEnabled) {
        await videoRef.current.requestPictureInPicture()
      }
    } catch (e) {
      console.warn('[MediaViewer] PiP error:', e)
    }
  }

  function handleRetry() {
    if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current)
    setRetryCount(c => c + 1)
    setLoading(true)
    setMediaError(null)
    setPlaying(false)
  }

  // Keyboard controls (Space, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, M, F, P)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if typing in an input, textarea, or contentEditable
      const target = e.target as HTMLElement
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable
      )
        return

      if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
        e.preventDefault()
        togglePlay()
        showControlsTemporarily()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        skip(-5)
        showControlsTemporarily()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        skip(5)
        showControlsTemporarily()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        changeVolume(Math.min(1, volume + 0.1))
        showControlsTemporarily()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        changeVolume(Math.max(0, volume - 0.1))
        showControlsTemporarily()
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        toggleMute()
        showControlsTemporarily()
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        toggleFullscreen()
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault()
        togglePiP()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [togglePlay, volume, toggleMute, toggleFullscreen, togglePiP, showControlsTemporarily])

  useEffect(() => {
    const h = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  useEffect(() => {
    if (!showSpeedMenu) return
    const handler = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-speed-menu]'))
        setShowSpeedMenu(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showSpeedMenu])

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0

  if (mediaError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-8 bg-background">
        <div className="rounded-full bg-destructive/10 p-6">
          <Volume2 className="h-10 w-10 text-destructive/50" />
        </div>
        <div>
          <p className="font-medium text-foreground mb-1">{fileName}</p>
          <p className="text-sm text-muted-foreground max-w-xs">{mediaError}</p>
          {retryCount >= MAX_RETRIES && (
            <button
              type="button"
              onClick={handleRetry}
              className="mt-3 flex items-center gap-1.5 mx-auto text-sm text-primary hover:underline"
            >
              <RotateCw className="h-3.5 w-3.5" /> Try again
            </button>
          )}
        </div>
        <a
          href={url}
          download={fileName}
          className="flex items-center gap-2 px-4 py-2 rounded-md border border-border text-sm hover:bg-muted transition-colors text-foreground"
        >
          <Download className="h-4 w-4" /> Download file
        </a>
      </div>
    )
  }

  const commonProps = {
    onTimeUpdate,
    onLoadedMetadata,
    onCanPlay,
    onEnded,
    onWaiting,
    onPlaying: onPlayingEvent,
    onError: onMediaError,
    preload: 'metadata' as const,
  }

  // ── Audio layout ──
  if (type === 'audio') {
    return (
      <div className="flex items-center justify-center h-full bg-background p-4 sm:p-6">
        <div className="w-full max-w-sm bg-card border border-border rounded-3xl shadow-xl overflow-hidden">
          <div className="relative bg-gradient-to-br from-primary/30 via-primary/15 to-transparent h-40 sm:h-48 flex items-center justify-center">
            <div className="rounded-2xl bg-primary/20 p-6 sm:p-8 shadow-inner">
              <Volume2 className="h-10 w-10 sm:h-12 sm:w-12 text-primary" />
            </div>
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-t-3xl backdrop-blur-xs">
                <div className="h-6 w-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            )}
          </div>
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <p className="font-semibold text-foreground truncate text-sm sm:text-base">
                {fileName}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Audio Track</p>
            </div>
            <div>
              <div
                ref={progressRef}
                onClick={seek}
                onMouseMove={handleMouseMoveProgress}
                onMouseLeave={() => setHoverTime(null)}
                className="relative h-2 bg-muted rounded-full cursor-pointer group"
                role="slider"
                aria-label="Seek"
                aria-valuenow={currentTime}
                aria-valuemin={0}
                aria-valuemax={duration}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-muted-foreground/25 rounded-full"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-primary rounded-full transition-all"
                  style={{ width: `${progress}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-primary shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ left: `${progress}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground mt-1.5 tabular-nums font-mono">
                <span suppressHydrationWarning>{formatTime(currentTime)}</span>
                <span suppressHydrationWarning>{formatTime(duration)}</span>
              </div>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => skip(-10)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
                aria-label="Skip back 10s"
              >
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 active:scale-95 transition-all shadow-lg"
                aria-label={playing ? 'Pause' : 'Play'}
              >
                {playing ? (
                  <Pause className="h-5 w-5 sm:h-6 sm:w-6" />
                ) : (
                  <Play className="h-5 w-5 sm:h-6 sm:w-6 ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => skip(10)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
                aria-label="Skip forward 10s"
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={toggleMute}
                className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={e => changeVolume(parseFloat(e.target.value))}
                className="flex-1 h-1.5 rounded-full accent-primary cursor-pointer"
                aria-label="Volume"
              />
              <div className="relative shrink-0" data-speed-menu>
                <button
                  type="button"
                  onClick={() => setShowSpeedMenu(v => !v)}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-2.5 py-1 rounded-lg border border-border transition-colors font-medium"
                  aria-label="Playback speed"
                >
                  <Settings2 className="h-3 w-3" />
                  {speed}×
                </button>
                {showSpeedMenu && (
                  <div className="absolute bottom-full right-0 mb-1 bg-popover border border-border rounded-xl shadow-xl py-1 z-20 min-w-[70px]">
                    {speeds.map(s => (
                      <button
                        type="button"
                        key={s}
                        onClick={() => setPlaybackRate(s)}
                        className={cn(
                          'block w-full text-right px-4 py-1 text-xs hover:bg-accent transition-colors',
                          speed === s && 'text-primary font-semibold'
                        )}
                      >
                        {s}×
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <audio
            ref={audioRef}
            className="hidden"
            src={activeSrc}
            key={retryCount}
            {...commonProps}
          />
        </div>
      </div>
    )
  }

  // ── Native Video layout ──
  return (
    <div
      ref={containerRef}
      onMouseMove={showControlsTemporarily}
      onTouchStart={showControlsTemporarily}
      className={cn(
        'relative flex flex-col h-full bg-black/95 select-none overflow-hidden',
        fullscreen && 'fixed inset-0 z-50 bg-black'
      )}
    >
      {/* Video Content Frame */}
      <div
        className="relative flex-1 flex items-center justify-center cursor-pointer overflow-hidden"
        onClick={togglePlay}
      >
        <video
          ref={videoRef}
          className="max-h-full max-w-full object-contain aspect-video"
          src={activeSrc}
          key={retryCount}
          playsInline
          {...commonProps}
        />

        {/* Loading Spinner */}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/30 backdrop-blur-2xs">
            <div className="h-12 w-12 rounded-full border-3 border-white border-t-transparent animate-spin shadow-lg" />
          </div>
        )}

        {/* Big Center Play Button Overlay when paused */}
        {!playing && !loading && !mediaError && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="h-16 w-16 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl transition-transform hover:scale-105">
              <Play className="h-7 w-7 text-white ml-1" />
            </div>
          </div>
        )}
      </div>

      {/* Floating Modern Overlay Controls (auto-hides on inactivity) */}
      <div
        className={cn(
          'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-4 pt-10 pb-4 space-y-2.5 transition-opacity duration-300',
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={e => e.stopPropagation()}
      >
        {/* Timeline Scrub Bar with Hover Timestamp */}
        <div className="relative group">
          {hoverTime !== null && (
            <div
              className="absolute -top-7 -translate-x-1/2 bg-black/90 text-white text-[10px] font-mono py-0.5 px-1.5 rounded border border-white/20 pointer-events-none shadow"
              style={{ left: `${hoverPos}%` }}
            >
              {formatTime(hoverTime)}
            </div>
          )}
          <div
            ref={progressRef}
            onClick={seek}
            onMouseMove={handleMouseMoveProgress}
            onMouseLeave={() => setHoverTime(null)}
            className="relative h-1.5 hover:h-2 bg-white/20 rounded-full cursor-pointer transition-all"
            role="slider"
            aria-label="Seek"
            aria-valuenow={currentTime}
            aria-valuemin={0}
            aria-valuemax={duration}
          >
            <div
              className="absolute inset-y-0 left-0 bg-white/35 rounded-full"
              style={{ width: `${bufferedPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-primary rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ left: `${progress}%` }}
            />
          </div>
        </div>

        {/* Video Control Bar */}
        <div className="flex items-center gap-3 text-white/90 text-sm">
          <button
            type="button"
            onClick={togglePlay}
            className="p-1 text-white hover:text-primary transition-colors"
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => skip(-10)}
            className="p-1 text-white/70 hover:text-white transition-colors"
            title="Skip back 10s"
            aria-label="Skip back 10 seconds"
          >
            <SkipBack className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => skip(10)}
            className="p-1 text-white/70 hover:text-white transition-colors"
            title="Skip forward 10s"
            aria-label="Skip forward 10 seconds"
          >
            <SkipForward className="h-4 w-4" />
          </button>

          <span
            className="text-[11px] font-mono tabular-nums text-white/70 shrink-0 ml-1"
            suppressHydrationWarning
          >
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <div className="flex-1" />

          {/* Volume Control */}
          <div className="flex items-center gap-1.5 group/vol">
            <button
              type="button"
              onClick={toggleMute}
              className="p-1 text-white/70 hover:text-white transition-colors"
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={e => changeVolume(parseFloat(e.target.value))}
              className="w-16 sm:w-20 h-1 rounded-full cursor-pointer accent-primary shrink-0 transition-all"
              aria-label="Volume"
            />
          </div>

          {/* Playback Speed Menu */}
          <div className="relative shrink-0" data-speed-menu>
            <button
              type="button"
              onClick={() => setShowSpeedMenu(v => !v)}
              className="text-xs px-2 py-0.5 rounded-md border border-white/20 text-white/80 hover:text-white hover:border-white/40 transition-colors font-medium"
              aria-label="Playback speed"
            >
              {speed}×
            </button>
            {showSpeedMenu && (
              <div className="absolute bottom-full right-0 mb-2 bg-black/90 backdrop-blur-md border border-white/20 rounded-xl shadow-2xl py-1.5 z-30 min-w-[70px]">
                {speeds.map(s => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setPlaybackRate(s)}
                    className={cn(
                      'block w-full text-right px-3.5 py-1 text-xs text-white/80 hover:bg-white/10 transition-colors',
                      speed === s && 'text-primary font-bold'
                    )}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Picture-in-Picture (PiP) */}
          {supportsPiP && (
            <button
              type="button"
              onClick={togglePiP}
              className="p-1 text-white/70 hover:text-white transition-colors"
              title="Picture-in-Picture (P)"
              aria-label="Picture-in-Picture"
            >
              <Tv className="h-4 w-4" />
            </button>
          )}

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1 text-white/70 hover:text-white transition-colors"
            title="Fullscreen (F)"
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {fullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
