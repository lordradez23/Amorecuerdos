'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { useBack } from '@/lib/album/useBack'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
}

export default function Modal({ open, onClose, title, children, size = 'md' }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  useBack(open, onClose)

  // Keyboards and screen readers start inside it, then return to where they were
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    if (!sheetRef.current?.contains(before)) sheetRef.current?.focus()
    return () => before?.focus?.({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-3xl' }

  // On phones this is a sheet at the bottom of the screen. It goes in the body
  // because the album page is a size container, which would trap it.
  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-ink/50 animate-fade-in"
      onClick={e => { if (e.target === overlayRef.current) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div ref={sheetRef} tabIndex={-1} className={`outline-none bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full ${widths[size]} max-h-[90dvh] flex flex-col`}>
        <div className="flex items-center justify-between gap-3 pl-5 pr-3 sm:pl-6 h-16 border-b border-fold/60 flex-shrink-0">
          <h2 className="font-newsreader text-xl text-ink truncate">{title}</h2>
          <button
            onClick={onClose}
            className="w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-fold/40 text-ink/60 transition-colors"
            aria-label="Close"
          >
            <Icon d="M6 18L18 6M6 6l12 12" />
          </button>
        </div>
        <div className="p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  )
}
