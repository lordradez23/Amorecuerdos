import type { Metadata, Viewport } from 'next'
import PwaSetup from '@/components/pwa/PwaSetup'
import './fonts/fonts.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Amorecuerdos',
  description: 'A private photo album for two.',
  icons: { apple: '/album-apple.png' },
}

export const viewport: Viewport = { themeColor: '#6B4A64' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <PwaSetup />
      </body>
    </html>
  )
}
