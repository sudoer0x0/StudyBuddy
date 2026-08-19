'use client'

import { ThemeProvider as NextThemesProvider, useTheme as useNextTheme } from 'next-themes'
import { createContext, useContext, useEffect, useState, useCallback } from 'react'

export const THEME_COLORS = [
  { name: 'Black',   value: 'black',   light: '0.145 0 0',          dark: '0.92 0 0',          hex: '#1c1c1c' },
  { name: 'Slate',   value: 'slate',   light: '0.354 0.047 264.4',  dark: '0.75 0.047 264.4',  hex: '#475569' },
  { name: 'Stone',   value: 'stone',   light: '0.374 0.020 60.0',   dark: '0.75 0.020 60.0',   hex: '#78716c' },
  { name: 'Brown',   value: 'brown',   light: '0.374 0.099 46.0',   dark: '0.72 0.099 46.0',   hex: '#92400e' },
  { name: 'Orange',  value: 'orange',  light: '0.637 0.237 25.33',  dark: '0.7  0.237 25.33',  hex: '#f97316' },
  { name: 'Red',     value: 'red',     light: '0.577 0.245 27.33',  dark: '0.65 0.245 27.33',  hex: '#ef4444' },
  { name: 'Rose',    value: 'rose',    light: '0.645 0.246 16.4',   dark: '0.72 0.246 16.4',   hex: '#f43f5e' },
  { name: 'Pink',    value: 'pink',    light: '0.656 0.241 354.3',  dark: '0.72 0.241 354.3',  hex: '#ec4899' },
  { name: 'Amber',   value: 'amber',   light: '0.768 0.188 70.1',   dark: '0.82 0.188 70.1',   hex: '#f59e0b' },
  { name: 'Yellow',  value: 'yellow',  light: '0.834 0.175 89.4',   dark: '0.86 0.175 89.4',   hex: '#eab308' },
  { name: 'Green',   value: 'green',   light: '0.623 0.194 149.2',  dark: '0.72 0.194 149.2',  hex: '#22c55e' },
  { name: 'Emerald', value: 'emerald', light: '0.600 0.181 162.5',  dark: '0.70 0.181 162.5',  hex: '#10b981' },
  { name: 'Teal',    value: 'teal',    light: '0.623 0.143 196.5',  dark: '0.72 0.143 196.5',  hex: '#14b8a6' },
  { name: 'Cyan',    value: 'cyan',    light: '0.715 0.143 215.2',  dark: '0.78 0.143 215.2',  hex: '#06b6d4' },
  { name: 'Sky',     value: 'sky',     light: '0.685 0.169 237.3',  dark: '0.75 0.169 237.3',  hex: '#0ea5e9' },
  { name: 'Blue',    value: 'blue',    light: '0.623 0.214 259.8',  dark: '0.72 0.214 259.8',  hex: '#3b82f6' },
  { name: 'Indigo',  value: 'indigo',  light: '0.547 0.232 264.4',  dark: '0.65 0.232 264.4',  hex: '#6366f1' },
  { name: 'Violet',  value: 'violet',  light: '0.606 0.250 292.7',  dark: '0.70 0.250 292.7',  hex: '#7c3aed' },
  { name: 'Purple',  value: 'purple',  light: '0.585 0.233 277.1',  dark: '0.68 0.233 277.1',  hex: '#8b5cf6' },
  { name: 'Fuchsia', value: 'fuchsia', light: '0.625 0.268 308.7',  dark: '0.72 0.268 308.7',  hex: '#d946ef' },
]

interface AccentCtx { color: string; setColor: (c: string) => void }
const AccentContext = createContext<AccentCtx>({ color: 'black', setColor: () => {} })

function AccentApplier({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useNextTheme()
  const [color, setColorState] = useState('black')

  const apply = useCallback((val: string, isDark: boolean) => {
    const theme = THEME_COLORS.find(c => c.value === val) ?? THEME_COLORS[0]
    const primary = `oklch(${isDark ? theme.dark : theme.light})`
    // In dark mode, text on the primary color depends on the theme's lightness
    // For the default 'black' theme in dark mode: primary is near-white, so text must be dark
    const foreground = isDark && val === 'black'
      ? `oklch(0.13 0 0)`   // dark text on white/light primary
      : `oklch(0.985 0 0)`  // white text on colored/dark primary
    const el = document.documentElement
    el.style.setProperty('--primary', primary)
    el.style.setProperty('--primary-foreground', foreground)
    el.style.setProperty('--ring', primary)
    el.style.setProperty('--sidebar-primary', primary)
    el.style.setProperty('--sidebar-primary-foreground', foreground)
    el.style.setProperty('--sidebar-ring', primary)
  }, [])

  useEffect(() => {
    const saved = (typeof localStorage !== 'undefined' && localStorage.getItem('sb-accent')) || 'black'
    setColorState(saved)
    apply(saved, resolvedTheme === 'dark')
  }, [resolvedTheme, apply])

  const setColor = useCallback((val: string) => {
    setColorState(val)
    localStorage.setItem('sb-accent', val)
    apply(val, resolvedTheme === 'dark')
  }, [resolvedTheme, apply])

  return <AccentContext.Provider value={{ color, setColor }}>{children}</AccentContext.Provider>
}

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange={false}>
      <AccentApplier>{children}</AccentApplier>
    </NextThemesProvider>
  )
}

export function useAccentTheme() { return useContext(AccentContext) }
// re-export for sidebar usage
export { THEME_COLORS as COLORS }
