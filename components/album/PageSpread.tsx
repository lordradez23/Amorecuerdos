'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import PageLayout from './PageLayout'
import Icon from '@/components/ui/Icon'
import { preloadPhoto } from '@/lib/album/fullPhoto'
import type { Memory, Note, PageData, SlotRef } from '@/lib/album/types'

interface Props {
  pages: PageData[]
  chapterTitle: (pageId: string) => string
  currentIndex: number
  albumId: string
  signedUrls: Record<string, string>
  notesByMemory: Record<string, Note[]>
  onNavigate: (index: number) => void
  onOpenMemory: (memoryId: string) => void
  onMemoryAdded: (pageId: string, memory: Memory) => void
  onReserveSlots: (pageId: string, slot: number, count: number) => Promise<SlotRef[]>
  onOpenChapters: () => void
}

export default function PageSpread({
  pages, chapterTitle, currentIndex, albumId, signedUrls, notesByMemory, onNavigate,
  onOpenMemory, onMemoryAdded, onReserveSlots, onOpenChapters,
}: Props) {
  const [turning, setTurning] = useState(false)
  // Pages on screen at once: two on a computer, one on phones and tablets
  const [step, setStep] = useState(2)
  const [measured, setMeasured] = useState(false) // hidden until then, so a phone never flashes two pages
  const touchStartX = useRef<number | null>(null)

  // An open book always starts on an odd page: 1–2, 3–4, …
  const start = currentIndex - (currentIndex % step)
  const visiblePages = pages.slice(start, start + step)
  const canPrev = start > 0
  const canNext = start + step < pages.length

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const update = () => setStep(desktop.matches ? 2 : 1)
    update()
    setMeasured(true)
    desktop.addEventListener('change', update)
    return () => desktop.removeEventListener('change', update)
  }, [])

  const navigate = useCallback((dir: 'prev' | 'next') => {
    if (dir === 'prev' && !canPrev) return
    if (dir === 'next' && !canNext) return
    setTurning(true)
    setTimeout(() => {
      onNavigate(dir === 'next' ? start + step : start - step)
      setTurning(false)
    }, 200)
  }, [canPrev, canNext, start, step, onNavigate])

  // Have the photos on the pages either side ready before they're turned to
  useEffect(() => {
    [...pages.slice(Math.max(0, start - step), start), ...pages.slice(start + step, start + 2 * step)]
      .flatMap(p => p.memories)
      .forEach(m => { if (m.media_type !== 'video' && m.media_url && !m.deleted_at) preloadPhoto(m.media_url) })
  }, [pages.map(p => p.id).join(), start, step])

  // Keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Arrow keys belong to the text field or modal while one is in use
      if ((e.target as Element).closest?.('input, textarea') || document.querySelector('[role=dialog]')) return
      if (e.key === 'ArrowRight') navigate('next')
      if (e.key === 'ArrowLeft') navigate('prev')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  // Touch/swipe
  function onTouchStart(e: React.TouchEvent) {
    // React also sends touches made in pop-ups opened from this page
    if (!e.currentTarget.contains(e.target as Node)) return
    touchStartX.current = e.touches[0].clientX
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return
    const dx = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(dx) > 50) navigate(dx < 0 ? 'next' : 'prev')
    touchStartX.current = null
  }

  if (pages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-8">
        <div className="w-20 h-20 rounded-full bg-blush/30 flex items-center justify-center">
          <svg className="w-9 h-9 text-plum/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
              d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
          </svg>
        </div>
        <p className="font-newsreader text-xl text-ink/60 italic">Your album is empty.</p>
        <p className="font-nunito text-sm text-ink/60">Add a chapter and a page to get started.</p>
        <button onClick={onOpenChapters} className="btn-primary mt-2">Open chapters</button>
      </div>
    )
  }

  // Sized to fit the space both ways, with a minimum so photos stay usable on
  // short screens, where the area scrolls instead
  const sheet = step === 2
    ? { width: 'min(100cqw, max(150cqh, 36rem))', aspectRatio: '3 / 2' }
    : { width: 'min(100cqw, max(75cqh, 16rem))', aspectRatio: '3 / 4' }

  return (
    <div className={`flex-1 min-w-0 flex flex-col ${measured ? '' : 'invisible'}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="flex-1 min-h-0 flex overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8" style={{ containerType: 'size' }}>
        <div
          className={`m-auto flex-shrink-0 flex bg-white rounded-lg border border-fold/60 shadow-md transition-opacity duration-200 ${turning ? 'opacity-0' : 'opacity-100'}`}
          style={sheet}
        >
          {visiblePages.map((page, i) => (
            <div
              key={page.id}
              className="relative flex-1 min-w-0"
              style={step === 2 ? { boxShadow: `inset ${i === 0 ? -6 : 6}px 0 18px rgba(45,41,56,0.06)` } : undefined}
            >
              <PageLayout
                page={page}
                albumId={albumId}
                signedUrls={signedUrls}
                notesByMemory={notesByMemory}
                onOpenMemory={onOpenMemory}
                onMemoryAdded={m => onMemoryAdded(m.page_id, m)}
                onReserveSlots={(slot, count) => onReserveSlots(page.id, slot, count)}
              />
              <span className="absolute bottom-2 inset-x-0 text-center font-nunito text-xs text-ink/50">{start + i + 1}</span>
            </div>
          ))}
          {visiblePages.length < step && (
            <div className="flex-1 min-w-0 flex items-center justify-center p-6">
              <p className="font-newsreader text-lg text-ink/50 italic text-center">The next page is still blank.</p>
            </div>
          )}
        </div>
      </div>

      {/* Page controls */}
      <div className="flex items-center justify-center gap-3 px-4 pb-3 sm:pb-5 flex-shrink-0">
        <PagerButton label="Previous pages" d="M15 19l-7-7 7-7" onClick={() => navigate('prev')} disabled={!canPrev} />
        <div className="w-52 min-w-0 text-center">
          <p className="font-newsreader text-base leading-tight text-ink truncate">{[...new Set(visiblePages.map(p => chapterTitle(p.id)))].join(' · ')}</p>
          <p className="font-nunito text-xs text-ink/70">
            {visiblePages.length === 2 ? `Pages ${start + 1}–${start + 2}` : `Page ${start + 1}`} of {pages.length}
          </p>
        </div>
        <PagerButton label="Next pages" d="M9 5l7 7-7 7" onClick={() => navigate('next')} disabled={!canNext} />
      </div>
    </div>
  )
}

function PagerButton({ label, d, onClick, disabled }: { label: string; d: string; onClick: () => void; disabled: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="w-11 h-11 flex items-center justify-center rounded-full border border-fold bg-white text-ink/70 hover:text-plum hover:border-plum/50 disabled:opacity-40 disabled:pointer-events-none transition-colors"
    >
      <Icon d={d} />
    </button>
  )
}
