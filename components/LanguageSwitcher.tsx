'use client'

import { useLocale } from 'next-intl'
import { useRouter, usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Globe, Check } from 'lucide-react'
import { saveLocale, type SupportedLocale } from '@/lib/locale'

const LOCALES = [
  { code: 'en' as SupportedLocale, label: 'English', short: 'EN' },
  { code: 'fr' as SupportedLocale, label: 'Français', short: 'FR' },
  { code: 'ar' as SupportedLocale, label: 'العربية', short: 'AR' },
]

export function LanguageSwitcher({ variant = 'default' }: { variant?: 'default' | 'ghost' | 'outline' }) {
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()

  function switchLocale(newLocale: SupportedLocale) {
    // Persist the selection immediately
    saveLocale(newLocale)
    // Navigate to the new locale path
    const segments = pathname.split('/')
    if (LOCALES.some(l => l.code === segments[1])) {
      segments[1] = newLocale
    } else {
      segments.splice(1, 0, newLocale)
    }
    router.push(segments.join('/') || `/${newLocale}`)
    router.refresh()
  }

  const current = LOCALES.find(l => l.code === locale) ?? LOCALES[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size="sm" className="gap-1.5">
          <Globe className="h-3.5 w-3.5" />
          <span className="font-medium">{current.short}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        {LOCALES.map(l => (
          <DropdownMenuItem key={l.code} onClick={() => switchLocale(l.code)}
            className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-muted-foreground w-6">{l.short}</span>
              <span>{l.label}</span>
            </span>
            {locale === l.code && <Check className="h-3.5 w-3.5" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
