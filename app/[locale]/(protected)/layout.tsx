import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AppSidebar } from '@/components/AppSidebar'
import { MobileNav } from '@/components/MobileNav'
import { PomodoroProvider } from '@/components/PomodoroContext'
import { PomodoroNotification } from '@/components/PomodoroNotification'
import { OnboardingTour } from '@/components/OnboardingTour'

export default async function ProtectedLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/${locale}/auth/login`)

  const { data: profile } = await supabase
    .from('profiles')
    .select('first_name, last_name, avatar_url')
    .eq('id', user.id)
    .single()

  return (
      <PomodoroProvider firstName={profile?.first_name}>
        <PomodoroNotification />
        <OnboardingTour />
        <div className="flex flex-col md:flex-row h-screen h-[100dvh] overflow-hidden bg-background">
          <AppSidebar profile={profile} email={user.email} />
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <MobileNav profile={profile} email={user.email} />
            <main className="flex-1 overflow-auto min-w-0">{children}</main>
          </div>
        </div>
      </PomodoroProvider>
  )
}
