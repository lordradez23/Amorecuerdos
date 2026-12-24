'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import AlbumCover from '@/components/album/AlbumCover'
import ChapterSidebar from '@/components/album/ChapterSidebar'
import PageSpread from '@/components/album/PageSpread'
import SearchModal from '@/components/album/SearchModal'
import TimelineModal from '@/components/album/TimelineModal'
import OnThisDayModal from '@/components/album/OnThisDayModal'
import BinModal from '@/components/album/BinModal'
import PartnerModal, { type PartnerRequest } from '@/components/album/PartnerModal'
import SignOutButton from '@/components/auth/SignOutButton'
import type { Chapter, Memory, Note } from '@/lib/album/types'

interface Profile { id: string; display_name: string; avatar_url: string | null }
interface Album {
  id: string; title: string; cloth_colour: string
  cover_photo: string | null; member_a: string; member_b: string | null
}

interface Props {
  album: Album
  memberA: Profile | null
  memberB: Profile | null
  currentUserId: string
  initialChapters: Chapter[]
  initialNotes: Note[]
  coverUrl: string | null
  initialSignedUrls: Record<string, string>
  incomingRequests: PartnerRequest[]
  outgoingRequest: PartnerRequest | null
}

type Panel = 'partner' | 'search' | 'timeline' | 'onthisday' | 'bin' | null

export default function AlbumShell({
  album, memberA, memberB, currentUserId,
  initialChapters, initialNotes, coverUrl, initialSignedUrls,
  incomingRequests, outgoingRequest,
}: Props) {
  const supabase = createClient()
  const [showCover, setShowCover] = useState(true)
  const [chapters, setChapters] = useState<Chapter[]>(initialChapters)
  const [notes, setNotes] = useState<Note[]>(initialNotes)
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>(initialSignedUrls)
  const [currentPageIndex, setCurrentPageIndex] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [panel, setPanel] = useState<Panel>(null)

  const allPages = chapters.flatMap(c => c.pages)
  const allMemories = allPages.flatMap(p => p.memories).filter(m => !m.deleted_at)
  const currentPage = allPages[currentPageIndex] ?? null

  const notesByMemory: Record<string, Note[]> = {}
  notes.forEach(n => {
    if (!notesByMemory[n.memory_id]) notesByMemory[n.memory_id] = []
    notesByMemory[n.memory_id].push(n)
  })

  // On a phone the sidebar covers the page, so start with it closed
  useEffect(() => {
    if (isPhone()) setSidebarOpen(false)
  }, [])

  // Fetch signed URLs for any memory missing one
  useEffect(() => {
    const missing = allPages
      .flatMap(p => p.memories)
      .filter(m => !m.deleted_at && m.thumb_url && !signedUrls[m.id])
    if (missing.length === 0) return

    Promise.all(
      missing.map(async m => {
        const res = await fetch(`/api/signed-url?bucket=thumbs&path=${encodeURIComponent(m.thumb_url!)}`)
        if (!res.ok) return null
        const { url } = await res.json()
        return { id: m.id, url }
      })
    ).then(results => {
      const newUrls: Record<string, string> = {}
      results.forEach(r => { if (r) newUrls[r.id] = r.url })
      setSignedUrls(prev => ({ ...prev, ...newUrls }))
    })
  }, [chapters])

  function handleNavigateToPage(pageId: string) {
    const idx = allPages.findIndex(p => p.id === pageId)
    if (idx !== -1) { setCurrentPageIndex(idx); setPanel(null) }
    if (isPhone()) setSidebarOpen(false)
  }

  function handlePageAdded(next: Chapter[], pageId: string) {
    setChapters(next)
    // Look the page up in `next`: allPages is still the list from before the add
    setCurrentPageIndex(next.flatMap(c => c.pages).findIndex(p => p.id === pageId))
    if (isPhone()) setSidebarOpen(false)
  }

  function handleMemoryUpdated(pageId: string, memoryId: string, patch: Partial<Memory>) {
    setChapters(prev => prev.map(c => ({
      ...c,
      pages: c.pages.map(p =>
        p.id === pageId
          ? { ...p, memories: p.memories.map(m => m.id === memoryId ? { ...m, ...patch } : m) }
          : p
      ),
    })))
  }

  function handleMemoryDeleted(pageId: string, memoryId: string) {
    handleMemoryUpdated(pageId, memoryId, { deleted_at: new Date().toISOString() })
  }

  function handleMemoryAdded(pageId: string, memory: Memory) {
    setChapters(prev => prev.map(c => ({
      ...c,
      pages: c.pages.map(p =>
        p.id === pageId ? { ...p, memories: [...p.memories, memory] } : p
      ),
    })))
  }

  function handleNoteSaved(note: Note) {
    setNotes(prev => [...prev.filter(n => n.id !== note.id), note])
  }

  function handleRestored(memoryId: string) {
    // Notes are only loaded for memories that weren't in the bin
    supabase
      .from('memory_notes')
      .select('id, memory_id, author_id, note')
      .eq('memory_id', memoryId)
      .then(({ data }) => data?.forEach(handleNoteSaved))

    // Re-fetch the restored memory from DB and add it back
    supabase
      .from('memories')
      .select('id, slot, caption, story, memory_date, place, media_url, thumb_url, media_type, tilt, deleted_at, page_id')
      .eq('id', memoryId)
      .single()
      .then(({ data }) => {
        if (!data) return
        // Binned before this page loaded, so it isn't in the album state yet
        const known = allPages.some(p => p.memories.some(m => m.id === memoryId))
        if (known) handleMemoryUpdated(data.page_id, memoryId, { deleted_at: null })
        else handleMemoryAdded(data.page_id, data)
      })
  }

  async function handleDownload() {
    const a = document.createElement('a')
    a.href = `/api/backup?albumId=${album.id}`
    a.download = `our-pages-backup-${new Date().toISOString().slice(0, 10)}.zip`
    a.click()
  }

  const partnerLabel = incomingRequests.length > 0
    ? 'Partner request waiting'
    : outgoingRequest ? 'Request sent' : 'Add your other half'

  // Only while the album still belongs to one person
  const partnerModal = !album.member_b && (
    <PartnerModal
      open={panel === 'partner'}
      onClose={() => setPanel(null)}
      currentUserId={currentUserId}
      incoming={incomingRequests}
      outgoing={outgoingRequest}
    />
  )

  if (showCover) {
    return (
      <>
        <AlbumCover
          album={album}
          memberA={memberA}
          memberB={memberB}
          coverUrl={coverUrl}
          onEnter={() => setShowCover(false)}
          partnerLabel={album.member_b ? null : partnerLabel}
          onPartner={() => setPanel('partner')}
        />
        {partnerModal}
      </>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-page overflow-hidden">
      {/* Top bar */}
      <header className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 px-2 sm:px-4 py-2 border-b border-fold/60 bg-white/80 backdrop-blur-sm z-10 flex-shrink-0">
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <button
            onClick={() => setSidebarOpen(o => !o)}
            className="p-1.5 rounded-lg hover:bg-fold/40 transition-colors"
            aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          >
            <svg className="w-5 h-5 text-ink/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </button>
          <button onClick={() => setShowCover(true)} className="font-newsreader text-lg text-ink hover:text-plum transition-colors truncate">
            {album.title}
          </button>
        </div>

        {/* Feature icons */}
        <div className="flex items-center sm:gap-1 flex-shrink-0 ml-auto">
          {!album.member_b && (
            <button
              onClick={() => setPanel('partner')}
              aria-label={partnerLabel}
              title={partnerLabel}
              className="flex items-center gap-1.5 mr-1 px-2.5 py-1.5 rounded-lg bg-plum/10 hover:bg-plum/20 text-plum font-nunito text-sm font-semibold transition-colors"
            >
              <svg className="w-4 h-4" fill={incomingRequests.length > 0 ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
              </svg>
              <span className="hidden sm:inline">{partnerLabel}</span>
            </button>
          )}
          <NavIcon label="Search" onClick={() => setPanel('search')} active={panel === 'search'}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803 7.5 7.5 0 0015.803 15.803z" />
          </NavIcon>
          <NavIcon label="Timeline" onClick={() => setPanel('timeline')} active={panel === 'timeline'}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
          </NavIcon>
          <NavIcon label="On this day" onClick={() => setPanel('onthisday')} active={panel === 'onthisday'}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5m-9-6h.008v.008H12V9.75zm0 3h.008v.008H12v-.008zm0 3h.008v.008H12v-.008zm-3 0h.008v.008H9v-.008zm0-3h.008v.008H9v-.008zm6 3h.008v.008H15v-.008zm0-3h.008v.008H15v-.008z" />
          </NavIcon>
          <NavIcon label="Bin" onClick={() => setPanel('bin')} active={panel === 'bin'}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
          </NavIcon>
          <NavIcon label="Download backup" onClick={handleDownload}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </NavIcon>

          <div className="w-px h-5 bg-fold/60 mx-1" aria-hidden="true" />
          <SignOutButton />
        </div>
      </header>

      {/* Body */}
      <div className="relative flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <aside className="absolute inset-y-0 left-0 z-20 w-64 shadow-xl md:static md:w-52 md:shadow-none flex-shrink-0 border-r border-fold/60 bg-page p-4 overflow-y-auto">
            <ChapterSidebar
              albumId={album.id}
              chapters={chapters}
              currentPageId={currentPage?.id ?? null}
              onNavigate={handleNavigateToPage}
              onChaptersChanged={setChapters}
              onPageAdded={handlePageAdded}
            />
          </aside>
        )}

        <PageSpread
          pages={allPages}
          currentIndex={currentPageIndex}
          albumId={album.id}
          memberA={memberA}
          memberB={memberB}
          currentUserId={currentUserId}
          notesByMemory={notesByMemory}
          signedUrls={signedUrls}
          onNavigate={setCurrentPageIndex}
          onMemoryUpdated={handleMemoryUpdated}
          onMemoryDeleted={handleMemoryDeleted}
          onMemoryAdded={handleMemoryAdded}
          onNoteSaved={handleNoteSaved}
        />
      </div>

      {/* Panels */}
      {partnerModal}
      <SearchModal
        memories={allMemories}
        open={panel === 'search'}
        onClose={() => setPanel(null)}
        onNavigateToPage={handleNavigateToPage}
        signedUrls={signedUrls}
      />
      <TimelineModal
        open={panel === 'timeline'}
        onClose={() => setPanel(null)}
        memories={allMemories}
        signedUrls={signedUrls}
        onNavigateToPage={handleNavigateToPage}
      />
      <OnThisDayModal
        open={panel === 'onthisday'}
        onClose={() => setPanel(null)}
        memories={allMemories}
        signedUrls={signedUrls}
        onNavigateToPage={handleNavigateToPage}
      />
      <BinModal
        albumId={album.id}
        open={panel === 'bin'}
        onClose={() => setPanel(null)}
        onRestored={handleRestored}
      />
    </div>
  )
}

function isPhone() {
  return !window.matchMedia('(min-width: 768px)').matches
}

function NavIcon({
  label, onClick, active = false, children,
}: {
  label: string; onClick: () => void; active?: boolean; children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`p-1.5 rounded-lg transition-colors ${
        active ? 'bg-plum/10 text-plum' : 'text-ink/50 hover:bg-fold/40 hover:text-ink'
      }`}
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {children}
      </svg>
    </button>
  )
}
