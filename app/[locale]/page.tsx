import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { BookOpen, Brain, FileText, Languages, ArrowRight } from 'lucide-react'

export default function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = useTranslations()

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="flex items-center justify-between px-4 sm:px-6 py-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-primary p-2 shadow-sm">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold text-foreground tracking-tight">StudyBuddy</span>
        </div>
        <div className="flex items-center gap-3">
          <LanguageSwitcher variant="ghost" />
          <Link
            href="/auth/login"
            className="hidden sm:inline-flex text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-3 py-2"
          >
            {t('landing.signIn')}
          </Link>
          <Link
            href="/auth/signup"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
          >
            {t('landing.signUp')}
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="text-center pt-12 sm:pt-20 pb-16 sm:pb-20 px-4 sm:px-6 max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full bg-muted/90 dark:bg-muted/60 px-4 py-1.5 text-xs sm:text-sm font-medium text-foreground mb-6 sm:mb-8 border border-border/40 shadow-2xs">
          <Brain className="h-4 w-4 text-primary" />
          <span>AI-Powered Learning</span>
        </div>
        <h1 className="text-[2.75rem] sm:text-6xl lg:text-7xl font-extrabold text-foreground leading-[1.08] mb-6 tracking-tight max-w-3xl mx-auto">
          {t('landing.headline1')}<br />
          <span className="text-primary">{t('landing.headline2')}</span>
        </h1>
        <p className="text-base sm:text-lg text-muted-foreground max-w-md sm:max-w-xl mx-auto mb-8 leading-relaxed">
          {t('landing.subtitle')}
        </p>
        <div className="flex flex-col items-center justify-center gap-3.5 w-full max-w-[280px] sm:max-w-xs mx-auto">
          <Link
            href="/auth/signup"
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-3.5 text-base font-semibold text-primary-foreground shadow-md hover:bg-primary/90 transition-all hover:shadow-lg hover:-translate-y-0.5 active:scale-95 min-h-[50px]"
          >
            {t('landing.startFree')}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/auth/login"
            className="w-full inline-flex items-center justify-center rounded-full border border-border bg-background hover:bg-muted/50 text-foreground font-semibold px-8 py-3.5 text-base transition-all shadow-xs min-h-[50px]"
          >
            {t('landing.signIn')}
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 pb-24">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: BookOpen, title: t('landing.feature1Title'), desc: t('landing.feature1Desc') },
            { icon: Brain, title: t('landing.feature2Title'), desc: t('landing.feature2Desc') },
            { icon: FileText, title: t('landing.feature3Title'), desc: t('landing.feature3Desc') },
            { icon: Languages, title: t('landing.feature4Title'), desc: t('landing.feature4Desc') },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-border bg-card p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="rounded-xl bg-primary/10 p-3 w-fit mb-4">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold text-card-foreground mb-1.5">{title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
