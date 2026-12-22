'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import PageLayout from './PageLayout'

interface Note { id: string; author_id: string; note: string }
interface Memory {
  id: string; slot: number; caption: string | null; story: string | null
  memory_date: string | null; place: string | null
  media_url: string | null; thumb_url: string | null
  media_type: 'photo' | 'video' | null; tilt: number; deleted_at: string | null
}
interface Profile { id: string; display_name: string; avatar_url: string | null }
interface PageData {
  id: string; layout: 'single' | 'two' | 'three' | 'four'; memories: Memory[]
}

interface Props {
  pages: PageData[]
  currentIndex: number
  albumId: string
  memberA: Profile | null
  memberB: Profile | null
  currentUserId: string
  notesByMemory: Record<string, Note[]>
  signedUrls: Record<string, string>
  onNavigate: (index: number) => void
  onMemoryUpdated: (pageId: string, memoryId: string, patch: Partial<Memory>) => void
  onMemoryDeleted: (pageId: string, memoryId: string) => void
  onMemoryAdded: (pageId: string, memory: Memory) => void
}

export default function PageSpread({
  pages, currentIndex, albumId, memberA, memberB, currentUserId,
  notesByMemory, signedUrls, onNavigate,
  onMemoryUpdated, onMemoryDeleted, onMemoryAdded,
}: Props) {
  const [turning, setTurning] = useState<'left' | 'right' | null>(null)
  const touchStartX = useRef<number | null>(null)

  const leftPage = pages[currentIndex] ?? null
  const rightPage = pages[currentIndex + 1] ?? null
  const canPrev = currentIndex > 0
  const canNext = currentIndex + 2 < pages.length || currentIndex + 1 < pages.length

  const navigate = useCallback((dir: 'prev' | 'next') => {
    if (dir === 'prev' && !canPrev) return
    if (dir === 'next' && !canNext) return
    setTurning(dir === 'next' ? 'right' : 'left')
    setTimeout(() => {
      onNavigate(dir === 'next' ? currentIndex + 2 : Math.max(0, currentIndex - 2))
      setTurning(null)
    }, 350)
  }, [canPrev, canNext, currentIndex, onNavigate])

  // Keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') navigate('next')
      if (e.key === 'ArrowLeft') navigate('prev')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  // Touch/swipe
  function onTouchStart(e: React.TouchEvent) {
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
        <p className="font-nunito text-sm text-ink/40">Add a chapter and a page to get started.</p>
      </div>
    )
  }

  return (
    <div
      className="flex-1 flex flex-col"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Spread */}
      <div
        className={`flex-1 flex transition-opacity duration-300 ${turning ? 'opacity-0' : 'opacity-100'}`}
        style={{ perspective: '1200px' }}
      >
        {/* Desktop: two-page spread */}
        <div className="hidden md:flex flex-1 gap-0">
          {/* Left page */}
          <div className="flex-1 bg-white border-r border-fold/40 relative" style={{ boxShadow: 'inset -6px 0 18px rgba(45,41,56,0.06)' }}>
            {leftPage ? (
              <PageLayout
                page={leftPage}
                albumId={albumId}
                memberA={memberA}
                memberB={memberB}
                currentUserId={currentUserId}
                notesByMemory={notesByMemory}
                signedUrls={signedUrls}
                onMemoryUpdated={(mid, patch) => onMemoryUpdated(leftPage.id, mid, patch)}
                onMemoryDeleted={mid => onMemoryDeleted(leftPage.id, mid)}
                onMemoryAdded={m => onMemoryAdded(leftPage.id, m)}
              />
            ) : (
              <EmptyPage />
            )}
            {/* Page number */}
            <span className="absolute bottom-3 left-4 font-nunito text-xs text-ink/30">{currentIndex + 1}</span>
          </div>

          {/* Centre fold */}
          <div className="w-px bg-fold/60 shadow-fold" aria-hidden="true" />

          {/* Right page */}
          <div className="flex-1 bg-white relative" style={{ boxShadow: 'inset 6px 0 18px rgba(45,41,56,0.06)' }}>
            {rightPage ? (
              <PageLayout
                page={rightPage}
                albumId={albumId}
                memberA={memberA}
                memberB={memberB}
                currentUserId={currentUserId}
                notesByMemory={notesByMemory}
                signedUrls={signedUrls}
                onMemoryUpdated={(mid, patch) => onMemoryUpdated(rightPage.id, mid, patch)}
                onMemoryDeleted={mid => onMemoryDeleted(rightPage.id, mid)}
                onMemoryAdded={m => onMemoryAdded(rightPage.id, m)}
              />
            ) : (
              <EmptyPage />
            )}
            <span className="absolute bottom-3 right-4 font-nunito text-xs text-ink/30">{currentIndex + 2}</span>
          </div>
        </div>

        {/* Mobile: single page */}
        <div className="flex md:hidden flex-1 bg-white">
          {leftPage ? (
            <PageLayout
              page={leftPage}
              albumId={albumId}
              memberA={memberA}
              memberB={memberB}
              currentUserId={currentUserId}
              notesByMemory={notesByMemory}
              signedUrls={signedUrls}
              onMemoryUpdated={(mid, patch) => onMemoryUpdated(leftPage.id, mid, patch)}
              onMemoryDeleted={mid => onMemoryDeleted(leftPage.id, mid)}
              onMemoryAdded={m => onMemoryAdded(leftPage.id, m)}
            />
          ) : <EmptyPage />}
        </div>
      </div>

      {/* Navigation bar */}
      <div className="flex items-center justify-between px-6 py-3 border-t border-fold/40 bg-page/80 backdrop-blur-sm">
        <button
          onClick={() => navigate('prev')}
          disabled={!canPrev}
          className="flex items-center gap-1.5 font-nunito text-sm text-ink/60 hover:text-plum disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          aria-label="Previous pages"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Previous
        </button>

        <span className="font-nunito text-xs text-ink/30">
          {currentIndex + 1}–{Math.min(currentIndex + 2, pages.length)} of {pages.length}
        </span>

        <button
          onClick={() => navigate('next')}
          disabled={!canNext}
          className="flex items-center gap-1.5 font-nunito text-sm text-ink/60 hover:text-plum disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          aria-label="Next pages"
        >
          Next
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  )
}

function EmptyPage() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <p className="font-newsreader text-sm text-ink/20 italic">—</p>
    </div>
  )
}
