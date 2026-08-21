import type { Metadata, Viewport } from 'next'
import './globals.css'
import { PWAProvider } from '@/components/PWAProvider'

export const viewport: Viewport = {
  themeColor: '#09090b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://studybuddy.yungswag.xyz'),
  title: {
    default: 'StudyBuddy - Your Personal AI Study Companion',
    template: '%s | StudyBuddy',
  },
  description: 'Organize course materials, interact with AI study assistants, and master your subjects with StudyBuddy.',
  keywords: ['StudyBuddy', 'study companion', 'AI study assistant', 'course management', 'flashcards', 'pomodoro timer'],
  authors: [{ name: 'StudyBuddy' }],
  creator: 'StudyBuddy',
  applicationName: 'StudyBuddy',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'StudyBuddy',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://studybuddy.yungswag.xyz',
    title: 'StudyBuddy - Your Personal AI Study Companion',
    description: 'Organize course materials, interact with AI study assistants, and master your subjects with StudyBuddy.',
    siteName: 'StudyBuddy',
    images: [
      {
        url: '/android-chrome-512x512.png',
        width: 512,
        height: 512,
        alt: 'StudyBuddy Logo',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'StudyBuddy - Your Personal AI Study Companion',
    description: 'Organize course materials, interact with AI study assistants, and master your subjects with StudyBuddy.',
    images: ['/android-chrome-512x512.png'],
  },
  icons: {
    icon: [
      { url: '/icon.svg?v=2', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png?v=2', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png?v=2', sizes: '16x16', type: 'image/png' },
      { url: '/favicon.ico?v=2', sizes: 'any' },
    ],
    apple: [
      { url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' },
    ],
    other: [
      {
        rel: 'android-chrome-192x192',
        url: '/android-chrome-192x192.png?v=2',
      },
      {
        rel: 'android-chrome-512x512',
        url: '/android-chrome-512x512.png?v=2',
      },
    ],
  },
  manifest: '/manifest.json',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" type="image/svg+xml" href="/icon.svg?v=2" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=2" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=2" />
        <link rel="icon" href="/favicon.ico?v=2" sizes="any" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="StudyBuddy" />
        {/* 
          Blocking theme-init script — runs synchronously BEFORE first paint.
          Applies saved dark/light mode and accent color with zero flash.
          Uses suppressHydrationWarning on <html> to allow className/style differences
          between server (no class) and client (potentially "dark").
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
var dm=localStorage.getItem('theme')||'light';
var isDark=dm==='dark'||(dm==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);
if(isDark)document.documentElement.classList.add('dark');
var accent=localStorage.getItem('sb-accent')||'black';
var C={black:{l:'0.145 0 0',d:'0.92 0 0'},slate:{l:'0.354 0.047 264.4',d:'0.75 0.047 264.4'},stone:{l:'0.374 0.020 60.0',d:'0.75 0.020 60.0'},brown:{l:'0.374 0.099 46.0',d:'0.72 0.099 46.0'},orange:{l:'0.637 0.237 25.33',d:'0.7 0.237 25.33'},red:{l:'0.577 0.245 27.33',d:'0.65 0.245 27.33'},rose:{l:'0.645 0.246 16.4',d:'0.72 0.246 16.4'},pink:{l:'0.656 0.241 354.3',d:'0.72 0.241 354.3'},amber:{l:'0.768 0.188 70.1',d:'0.82 0.188 70.1'},yellow:{l:'0.834 0.175 89.4',d:'0.86 0.175 89.4'},green:{l:'0.623 0.194 149.2',d:'0.72 0.194 149.2'},emerald:{l:'0.600 0.181 162.5',d:'0.70 0.181 162.5'},teal:{l:'0.623 0.143 196.5',d:'0.72 0.143 196.5'},cyan:{l:'0.715 0.143 215.2',d:'0.78 0.143 215.2'},sky:{l:'0.685 0.169 237.3',d:'0.75 0.169 237.3'},blue:{l:'0.623 0.214 259.8',d:'0.72 0.214 259.8'},indigo:{l:'0.547 0.232 264.4',d:'0.65 0.232 264.4'},violet:{l:'0.606 0.250 292.7',d:'0.70 0.250 292.7'},purple:{l:'0.585 0.233 277.1',d:'0.68 0.233 277.1'},fuchsia:{l:'0.625 0.268 308.7',d:'0.72 0.268 308.7'}};
var c=C[accent]||C.black;
var v='oklch('+(isDark?c.d:c.l)+')';
var fg=(isDark&&accent==='black')?'oklch(0.13 0 0)':'oklch(0.985 0 0)';
var el=document.documentElement;
el.style.setProperty('--primary',v);
el.style.setProperty('--primary-foreground',fg);
el.style.setProperty('--ring',v);
el.style.setProperty('--sidebar-primary',v);
el.style.setProperty('--sidebar-primary-foreground',fg);
el.style.setProperty('--sidebar-ring',v);
var loc=localStorage.getItem('sb-locale')||'en';
el.setAttribute('lang',loc);
el.setAttribute('dir',loc==='ar'?'rtl':'ltr');
}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <PWAProvider />
        {children}
      </body>
    </html>
  )
}
