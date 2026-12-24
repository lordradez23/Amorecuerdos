'use client'

import { useEffect, useRef, useState } from 'react'
import SignOutButton from '@/components/auth/SignOutButton'
import InstallButton from '@/components/pwa/InstallButton'
import Icon from '@/components/ui/Icon'

const ITEM = 'w-full text-left px-4 py-3 font-nunito text-sm text-ink hover:bg-blush/30 transition-colors'

/** Things you need now and then, kept out of the main toolbar */
export default function MoreMenu({ onNotifications, onBin, onDownload }: { onNotifications: () => void; onBin: () => void; onDownload: () => void }) {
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
        className="w-10 h-10 flex items-center justify-center rounded-lg text-ink/70 hover:bg-fold/40 hover:text-ink transition-colors"
      >
        <Icon d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z" filled />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 z-30 w-52 py-1 bg-white border border-fold/60 rounded-xl shadow-lg overflow-hidden" onClick={() => setOpen(false)}>
          <InstallButton className={ITEM} />
          <button onClick={onNotifications} className={ITEM}>Notifications</button>
          <button onClick={onDownload} className={ITEM}>Download backup</button>
          <button onClick={onBin} className={ITEM}>Bin</button>
          <div className="border-t border-fold/60 my-1" />
          <SignOutButton className={ITEM} />
        </div>
      )}
    </div>
  )
}
