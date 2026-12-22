import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Our Pages',
  description: 'A private photo album for two.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
