import { DM_Sans, DM_Mono } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl';
import { Providers } from '@/shared/components/Providers'
import { Navbar } from '@/shared/components/Navbar'
import { InstallPrompt } from '@/shared/components/InstallPrompt'
import { LangUpdater } from '@/shared/components/LangUpdater'
import './globals.css'

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

const dmMono = DM_Mono({
  variable: '--font-dm-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
})

export const metadata = {
  title: 'Maidan - Futsal Court Booking',
  description: 'Book futsal courts, create teams, and find matches in Afghanistan',
  applicationName: 'Maidan',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Maidan',
  },
  formatDetection: {
    telephone: false,
  },
  themeColor: '#0D1B2A',
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
    userScalable: true,
  },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/icon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icons/icon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/icon-152x152.png', sizes: '152x152', type: 'image/png' },
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${dmSans.variable} ${dmMono.variable}`}>
      <head>
        {/* Fonts */}
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=clash-display@600,700&display=swap"
          rel="stylesheet"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        <NextIntlClientProvider>
          <Providers>
            <LangUpdater />
            <Navbar />
            {children}
            <InstallPrompt />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}

// Made with Bob
