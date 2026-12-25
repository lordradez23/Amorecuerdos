import type { Metadata, Viewport } from 'next'
import PwaSetup from '@/components/pwa/PwaSetup'
import './fonts/fonts.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Amorecuerdos',
  description: 'A private photo album for two.',
  icons: { apple: '/album-apple.png' },
}

// `cover` lets the page itself fill the space behind Android's gesture bar
export const viewport: Viewport = { themeColor: '#6B4A64', viewportFit: 'cover' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* With cookies, because its colour follows the cover */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body>
        {children}
        <PwaSetup />
      </body>
    </html>
  )
}
