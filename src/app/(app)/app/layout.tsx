import type { Metadata, Viewport } from 'next'

import { Montserrat } from 'next/font/google'
import React from 'react'

import './app.css'

const font = Montserrat({ subsets: ['latin', 'cyrillic'], variable: '--font-app' })

export const metadata: Metadata = {
  title: 'Kachkovska CRM',
  manifest: '/app.webmanifest',
  icons: { icon: '/favicon.svg', apple: '/app-icon-180.png' },
  appleWebApp: { capable: true, title: 'Kachkovska', statusBarStyle: 'default' },
  robots: { index: false },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f4f6' },
    { media: '(prefers-color-scheme: dark)', color: '#131113' },
  ],
  viewportFit: 'cover',
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className={font.variable} lang="uk">
      <body>{children}</body>
    </html>
  )
}
