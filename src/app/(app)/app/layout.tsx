import type { Metadata, Viewport } from 'next'

import React from 'react'

import './app.css'

export const metadata: Metadata = {
  title: 'Kachkovska CRM',
  manifest: '/app.webmanifest',
  icons: { icon: '/favicon.svg', apple: '/app-icon-180.png' },
  appleWebApp: { capable: true, title: 'Kachkovska', statusBarStyle: 'default' },
  robots: { index: false },
}

export const viewport: Viewport = { themeColor: '#f7f4f1', viewportFit: 'cover' }

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body>{children}</body>
    </html>
  )
}
