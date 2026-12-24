import type { MetadataRoute } from 'next'
import { ACCEPTED_TYPES } from '@/lib/utils/fileValidation'

/** Lets phones install the album as an app */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Amorecuerdos',
    short_name: 'Amorecuerdos',
    description: 'A private photo album for two.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F5F4F7',
    theme_color: '#6B4A64',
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
}
