'use client'

import { useEffect } from 'react'
import { CLOTH_COOKIE, clothOf } from '@/lib/utils/clothColours'

/** Colours the whole app, and the phone's bars above and below it, to match the cover */
export default function ClothTheme({ colour }: { colour: string }) {
  useEffect(() => {
    document.cookie = `${CLOTH_COOKIE}=${encodeURIComponent(colour)}; path=/; max-age=31536000; samesite=lax`
    const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')
    if (!meta) return
    const before = meta.content
    meta.content = colour
    return () => { meta.content = before }
  }, [colour])
  // On :root, because pop-ups sit outside the album in the page
  return <style>{`:root{--plum:${clothOf(colour).accent}}`}</style>
}
