'use client'

import { useEffect } from 'react'
import { accentFor } from '@/lib/utils/clothColours'

/** Colours the whole app, and the phone's status bar, to match the cover */
export default function ClothTheme({ colour }: { colour: string }) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')
    if (!meta) return
    const before = meta.content
    meta.content = colour
    return () => { meta.content = before }
  }, [colour])
  // On :root, because pop-ups sit outside the album in the page
  return <style>{`:root{--plum:${accentFor(colour)}}`}</style>
}
