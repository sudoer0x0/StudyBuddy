import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { BookOpen, Brain, FileText, Languages, ArrowRight } from 'lucide-react'

export default function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const t = useTranslations()

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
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
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-3 py-2"
          >
            {t('landing.signIn')}
          </Link>
          <Link
            href="/auth/signup"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
          >
            {t('landing.signUp')}
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="text-center pt-20 pb-16 px-6 max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-8 border border-primary/20">
          <Brain className="h-3.5 w-3.5" />
          AI-Powered Learning
        </div>
        <h1 className="text-5xl sm:text-6xl font-extrabold text-foreground leading-tight mb-4">
          {t('landing.headline1')}<br />
          <span className="text-primary">{t('landing.headline2')}</span>
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          {t('landing.subtitle')}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/auth/signup"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-base font-semibold text-primary-foreground shadow-md hover:bg-primary/90 transition-all hover:shadow-lg hover:-translate-y-0.5"
          >
            {t('landing.startFree')}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/auth/login"
            className="inline-flex items-center gap-2 rounded-full border-2 border-border bg-card px-7 py-3.5 text-base font-semibold text-foreground hover:border-primary hover:text-primary transition-colors"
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
