import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { Toaster } from 'sonner'
import { LocaleAttributes } from '@/components/LocaleAttributes'
import { AppThemeProvider } from '@/components/AppThemeProvider'
import { AuthListener } from '@/components/AuthListener'

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!routing.locales.includes(locale as 'en' | 'fr' | 'ar')) notFound()
  const messages = await getMessages()

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <LocaleAttributes locale={locale} />
      <AuthListener locale={locale} />
      <AppThemeProvider>
        {children}
      </AppThemeProvider>
      <Toaster position="top-right" richColors />
    </NextIntlClientProvider>
  )
}
