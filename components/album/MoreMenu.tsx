'use client'

import { useEffect, useRef, useState } from 'react'
import SignOutButton from '@/components/auth/SignOutButton'
import InstallButton from '@/components/pwa/InstallButton'
import Icon, { BELL_ICON } from '@/components/ui/Icon'

const ITEM = 'w-full flex items-center gap-3 text-left px-4 h-11 font-nunito text-sm text-ink hover:bg-plum/10 transition-colors'
const HEADING = 'px-4 pt-3 pb-1 font-nunito text-xs font-semibold text-ink/70'

const ICONS = {
  cover: 'M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z',
  download: 'M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3',
  bin: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
  install: 'M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3',
  signOut: 'M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9',
}

/** Things you need now and then, kept out of the main toolbar */
export default function MoreMenu({ userName, onCover, onNotifications, onBin, onDownload }: {
  userName: string
  onCover: () => void
  onNotifications: () => void
  onBin: () => void
  onDownload: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        aria-label="More options"
        aria-expanded={open}
        className="w-11 h-11 flex items-center justify-center rounded-lg text-ink/70 hover:bg-fold/40 hover:text-ink transition-colors"
      >
        <Icon d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z" filled />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 z-30 w-60 pb-1 bg-white border border-fold/60 rounded-xl shadow-lg overflow-hidden" onClick={() => setOpen(false)}>
          <p className={HEADING}>Your album</p>
          <button onClick={onCover} className={ITEM}><Icon d={ICONS.cover} />Cover</button>
          <button onClick={onDownload} className={ITEM}><Icon d={ICONS.download} />Download backup</button>
          <button onClick={onBin} className={ITEM}><Icon d={ICONS.bin} />Bin</button>
          <div className="border-t border-fold/60 mt-1" />
          <p className={HEADING}>This device</p>
          <button onClick={onNotifications} className={ITEM}><Icon d={BELL_ICON} />Notifications</button>
          <InstallButton className={ITEM} icon={ICONS.install} />
          <div className="border-t border-fold/60 mt-1" />
          <p className={`${HEADING} truncate`}>Signed in as {userName}</p>
          <SignOutButton className={ITEM} icon={ICONS.signOut} />
        </div>
      )}
    </div>
  )
}
