import type { MetadataRoute } from 'next'
import { NextRequest, NextResponse } from 'next/server'
import { CLOTH_COOKIE, clothOf } from '@/lib/utils/clothColours'
import { ACCEPTED_TYPES } from '@/lib/utils/fileValidation'

/**
 * Lets phones install the album as an app. Android colours the bar at the bottom
 * of the screen from here and nowhere else, so it has to follow the cover.
 */
export function GET(req: NextRequest) {
  const manifest: MetadataRoute.Manifest = {
    id: '/',
    name: 'Amorecuerdos',
    short_name: 'Amorecuerdos',
    description: 'A private photo album for two.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F5F4F7',
    theme_color: clothOf(req.cookies.get(CLOTH_COOKIE)?.value).value,
    share_target: {
      action: '/share',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: { files: [{ name: 'files', accept: ACCEPTED_TYPES }] },
    },
    icons: [
      { src: '/album-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/album-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/album-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
  return NextResponse.json(manifest, {
    headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'private, no-cache' },
  })
}
