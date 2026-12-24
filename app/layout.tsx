import type { Metadata, Viewport } from 'next'
import { Newsreader, Nunito_Sans, Caveat } from 'next/font/google'
import PwaSetup from '@/components/pwa/PwaSetup'
import './globals.css'

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
})

const nunitoSans = Nunito_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '600', '700'],
  variable: '--font-nunito',
  display: 'swap',
})

const caveat = Caveat({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-caveat',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Our Pages',
  description: 'A private photo album for two.',
  icons: { apple: '/apple-icon.png' },
}

export const viewport: Viewport = { themeColor: '#6B4A64' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${newsreader.variable} ${nunitoSans.variable} ${caveat.variable}`}>
      <body>
        {children}
        <PwaSetup />
      </body>
    </html>
  )
}
