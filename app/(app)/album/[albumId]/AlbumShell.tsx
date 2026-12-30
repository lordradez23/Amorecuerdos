'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import AlbumCover from '@/components/album/AlbumCover'
import ClothTheme from '@/components/album/ClothTheme'
import ChapterSidebar from '@/components/album/ChapterSidebar'
import PhotoViewer from '@/components/album/PhotoViewer'
import PageSpread from '@/components/album/PageSpread'
import SearchModal from '@/components/album/SearchModal'
import TimelineModal from '@/components/album/TimelineModal'
import OnThisDayModal from '@/components/album/OnThisDayModal'
import LettersModal from '@/components/album/LettersModal'
import BinModal from '@/components/album/BinModal'
import ShareModal from '@/components/album/ShareModal'
import NotificationsModal from '@/components/pwa/NotificationsModal'
import NotificationsPrompt from '@/components/pwa/NotificationsPrompt'
import { refreshPush } from '@/components/pwa/push'
import { takeSharedFiles } from '@/components/pwa/sharedFiles'
import { toMemory } from '@/components/upload/useUploader'
import PartnerModal, { type PartnerRequest } from '@/components/album/PartnerModal'
import MoreMenu from '@/components/album/MoreMenu'
import Icon, { LETTER_ICON } from '@/components/ui/Icon'
import { SLOT_COUNTS, layoutsFor } from '@/lib/album/layouts'
import { useBack } from '@/lib/album/useBack'
import { useLiveUpdates } from '@/lib/album/useLiveUpdates'
import type { Chapter, Memory, Note, PageData, SlotRef } from '@/lib/album/types'

interface Profile { id: string; display_name: string; avatar_url: string | null }
interface Album {
  id: string; title: string; cloth_colour: string
  cover_photo: string | null; member_a: string; member_b: string | null
  together_since: string | null
}

interface Props {
  album: Album
  memberA: Profile | null
  memberB: Profile | null
  currentUserId: string
  /** The page to open on, or undefined for the cover */
  openPage?: string
  initialChapters: Chapter[]
  initialNotes: Note[]
  coverUrl: string | null
  initialSignedUrls: Record<string, string>
  incomingRequests: PartnerRequest[]
  outgoingRequest: PartnerRequest | null
}

type Panel = 'partner' | 'search' | 'timeline' | 'onthisday' | 'letters' | 'bin' | 'notifications' | null

export default function AlbumShell({
  album, memberA, memberB, currentUserId, openPage,
  initialChapters, initialNotes, coverUrl, initialSignedUrls,
  incomingRequests, outgoingRequest,
}: Props) {
  const supabase = createClient()
  const router = useRouter()
  const [showCover, setShowCover] = useState(openPage === undefined)
  const [chapters, setChapters] = useState<Chapter[]>(initialChapters)
  const [notes, setNotes] = useState<Note[]>(initialNotes)
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>(initialSignedUrls)
  const [currentPageIndex, setCurrentPageIndex] = useState(() =>
    Math.max(0, initialChapters.flatMap(c => c.pages).findIndex(p => p.id === openPage))
  )
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [viewing, setViewing] = useState<string | null>(null) // the photo opened full screen
  const [openNotes, setOpenNotes] = useState(false) // along with its notes
  const [me, partner] = memberA?.id === currentUserId ? [memberA, memberB] : [memberB, memberA]
  const partnerName = partner?.display_name ?? 'Your other half'
  const [sharedFiles, setSharedFiles] = useState<File[]>([])

  const allPages = chapters.flatMap(c => c.pages)
  const allMemories = allPages
    .flatMap(p => [...p.memories].sort((a, b) => a.slot - b.slot))
    .filter(m => !m.deleted_at)
  const currentPage = allPages[currentPageIndex] ?? null
  const latestPages = useRef(allPages)
  latestPages.current = allPages
  const sharedPage = useRef<string | null>(null) // where the first shared photo went

  const notesByMemory: Record<string, Note[]> = {}
  ;[...notes].sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach(n => {
    if (!notesByMemory[n.memory_id]) notesByMemory[n.memory_id] = []
    notesByMemory[n.memory_id].push(n)
  })

  useLiveUpdates(album.id)
  useBack(sidebarOpen && isNarrow(), () => setSidebarOpen(false))

  // Photos shared from the phone's gallery
  useEffect(() => {
    takeSharedFiles().then(files => { if (files.length > 0) setSharedFiles(files) }).catch(() => {})
    refreshPush().catch(() => {})
  }, [])

  // Tapping a reminder or a note's notification opens it, whether or not the app was open
  useEffect(() => {
    function show(url: string) {
      const photo = url.split('#photo-')[1]
      const letters = url.endsWith('#letters')
      if (!photo && !letters && !url.endsWith('#on-this-day')) return
      setShowCover(false)
      setPanel(photo ? null : letters ? 'letters' : 'onthisday')
      if (photo) openPhoto(photo, true)
    }
    function onMessage(e: MessageEvent) {
      if (typeof e.data?.open === 'string') show(e.data.open)
    }
    show(window.location.hash)
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage)
  }, [])

  // Clear out what has been in the bin for over 30 days
  useEffect(() => {
    fetch('/api/empty-bin', { method: 'POST', body: JSON.stringify({ albumId: album.id }) }).catch(() => {})
  }, [album.id])

  // Take in fresh data from the server, staying on the page being looked at
  const currentPageId = useRef<string | null>(null)
  currentPageId.current = currentPage?.id ?? null
  useEffect(() => {
    const pages = initialChapters.flatMap(c => c.pages)
    const index = pages.findIndex(p => p.id === currentPageId.current)
    setChapters(initialChapters)
    setNotes(initialNotes)
    setCurrentPageIndex(prev => index !== -1 ? index : Math.max(0, Math.min(prev, pages.length - 1)))
  }, [initialChapters, initialNotes])

  // Photo links last an hour. Swap them only when they're getting old, because
  // every new link makes the browser download the photo again.
  const linksFrom = useRef(Date.now())
  useEffect(() => {
    const old = Date.now() - linksFrom.current > 45 * 60 * 1000
    if (old) linksFrom.current = Date.now()
    setSignedUrls(prev => old ? { ...prev, ...initialSignedUrls } : { ...initialSignedUrls, ...prev })
  }, [initialSignedUrls])

  // Start open, except where the chapter list would cover the page
  useEffect(() => {
    if (!isNarrow()) setSidebarOpen(true)
  }, [])

  // Keep the open page in the address, so refreshing comes back to it. A fresh
  // launch of the app has no page in its address and starts on the cover.
  const address = showCover ? '' : `?page=${currentPage?.id ?? ''}`
  useEffect(() => {
    function keep() {
      if (window.location.search === address) return
      window.history.replaceState(window.history.state, '', window.location.pathname + address)
    }
    keep()
    window.addEventListener('popstate', keep) // Back brings the older address with it
    return () => window.removeEventListener('popstate', keep)
  }, [address])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && isNarrow()) setSidebarOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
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
    if (idx !== -1) { setCurrentPageIndex(idx); setPanel(null); setViewing(null) }
    if (isNarrow()) setSidebarOpen(false)
  }

  /** Stays on the open page, or the nearest one if it was deleted */
  function handleChaptersChanged(next: Chapter[]) {
    const pages = next.flatMap(c => c.pages)
    const index = pages.findIndex(p => p.id === currentPage?.id)
    setChapters(next)
    setCurrentPageIndex(prev => index !== -1 ? index : Math.max(0, Math.min(prev, pages.length - 1)))
  }

  function handlePageAdded(next: Chapter[], pageId: string) {
    setChapters(next)
    // Look the page up in `next`: allPages is still the list from before the add
    setCurrentPageIndex(next.flatMap(c => c.pages).findIndex(p => p.id === pageId))
    if (isNarrow()) setSidebarOpen(false)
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
        // A live update may have brought it in already
        p.id === pageId ? { ...p, memories: [...p.memories.filter(m => m.id !== memory.id), memory] } : p
      ),
    })))
  }

  /** Spots for `count` photos: the chosen one, the page's other empty ones, then new pages */
  async function reserveSlots(pageId: string, slot: number, count: number): Promise<SlotRef[]> {
    const chapter = chapters.find(c => c.pages.some(p => p.id === pageId))
    const page = chapter?.pages.find(p => p.id === pageId)
    if (!chapter || !page) throw new Error('This page is no longer in the album.')
    const others = freeSlots(page).filter(s => s !== slot)
    return withNewPages(chapter, [slot, ...others].map(s => ({ pageId, slot: s })), count)
  }

  /** Spots at the end of a chapter, which can be a new one */
  async function reserveInChapter(target: { id: string } | { title: string }, count: number): Promise<SlotRef[]> {
    let chapter = 'id' in target ? chapters.find(c => c.id === target.id) : undefined
    if ('title' in target) {
      const position = Math.max(0, ...chapters.map(c => c.position)) + 1
      const { data, error } = await supabase
        .from('chapters')
        .insert({ album_id: album.id, title: target.title, position })
        .select('id, title, position').single()
      if (error) throw new Error('Could not add the chapter.')
      const added: Chapter = { ...data, pages: [] }
      setChapters(prev => prev.some(c => c.id === added.id) ? prev : [...prev, added])
      chapter = added
    }
    if (!chapter) throw new Error('This chapter is no longer in the album.')
    const last = chapter.pages.at(-1)
    return withNewPages(chapter, last ? freeSlots(last).map(s => ({ pageId: last.id, slot: s })) : [], count)
  }

  /** The first `count` of `free`, adding pages to the chapter if there aren't enough */
  async function withNewPages(chapter: Chapter, free: SlotRef[], count: number): Promise<SlotRef[]> {
    const spots = free.slice(0, count)
    if (spots.length === count) return spots

    const lastPosition = Math.max(0, ...chapter.pages.map(p => p.position))
    const { data: added, error } = await supabase
      .from('pages')
      .insert(layoutsFor(count - spots.length).map((layout, i) => ({
        chapter_id: chapter.id, layout, position: lastPosition + 1 + i,
      })))
      .select('id, position, layout')
      .order('position')
    if (error || !added) throw new Error('Could not add pages for all of these.')

    setChapters(prev => prev.map(c => c.id !== chapter.id ? c : {
      ...c,
      pages: [...c.pages, ...added.filter(a => !c.pages.some(p => p.id === a.id)).map(a => ({ ...a, memories: [] }))],
    }))
    return [...spots, ...added.flatMap(a => slotsOf(a.layout).map(s => ({ pageId: a.id, slot: s })))]
  }

  function handleSharedDone() {
    setSharedFiles([])
    setShowCover(false)
    // Read through the ref: this runs long after the render it came from
    const index = latestPages.current.findIndex(p => p.id === sharedPage.current)
    if (index !== -1) setCurrentPageIndex(index)
    if (isNarrow()) setSidebarOpen(false)
  }

  function handleNoteSaved(note: Note) {
    setNotes(prev => [...prev.filter(n => n.id !== note.id), note])
  }

  function openPhoto(memoryId: string, withNotes = false) {
    setOpenNotes(withNotes)
    setViewing(memoryId)
  }

  async function handleDownload() {
    const a = document.createElement('a')
    a.href = `/api/backup?albumId=${album.id}`
    a.download = '' // the server names it
    a.click()
  }

  const toggleSidebar = () => setSidebarOpen(open => !open)

  const tools: Tool[] = [
    { label: 'Search', icon: ICONS.search, onClick: () => setPanel('search'), active: panel === 'search' },
    { label: 'Timeline', icon: ICONS.timeline, onClick: () => setPanel('timeline'), active: panel === 'timeline' },
    { label: 'On this day', icon: ICONS.onThisDay, onClick: () => setPanel('onthisday'), active: panel === 'onthisday' },
    { label: 'Letters', icon: LETTER_ICON, onClick: () => setPanel('letters'), active: panel === 'letters' },
  ]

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

  const shareModal = sharedFiles.length > 0 && (
    <ShareModal
      albumId={album.id}
      files={sharedFiles}
      chapters={chapters}
      onReserveSlots={reserveInChapter}
      onComplete={item => { sharedPage.current ??= item.pageId; handleMemoryAdded(item.pageId, toMemory(item)) }}
      onAllDone={handleSharedDone}
      onClose={() => setSharedFiles([])}
    />
  )

  if (showCover) {
    return (
      <>
        <AlbumCover
          album={album}
          memberA={memberA}
          memberB={memberB}
          partner={partner}
          coverUrl={coverUrl}
          onEnter={() => setShowCover(false)}
          partnerLabel={album.member_b ? null : partnerLabel}
          onPartner={() => setPanel('partner')}
        />
        {partnerModal}
        {shareModal}
      </>
    )
  }

  return (
    <div className="h-dvh flex flex-col bg-page overflow-hidden lg:pb-[env(safe-area-inset-bottom)]">
      <ClothTheme colour={album.cloth_colour} />
      {/* Top bar */}
      <header className="h-16 px-3 sm:px-5 flex items-center justify-between gap-3 border-b border-fold/60 bg-white flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="hidden lg:block">
            <ToolButton label="Chapters" icon={ICONS.chapters} onClick={toggleSidebar} active={sidebarOpen} />
          </div>
          <button onClick={() => setShowCover(true)} title="Back to the cover" className="min-w-0 h-11 px-1 flex flex-col justify-center text-left text-ink hover:text-plum transition-colors">
            <span className="font-newsreader text-xl leading-tight truncate">{album.title}</span>
            {memberA && memberB && (
              <span className="font-nunito text-xs text-ink/70 truncate">{memberA.display_name} & {memberB.display_name}</span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <nav className="hidden lg:flex items-center gap-1" aria-label="Album tools">
            {tools.map(tool => <ToolButton key={tool.label} {...tool} />)}
          </nav>
          {!album.member_b && (
            <button
              onClick={() => setPanel('partner')}
              aria-label={partnerLabel}
              title={partnerLabel}
              className="flex items-center gap-2 h-11 px-3 mx-1 rounded-lg bg-plum/10 hover:bg-plum/20 text-plum font-nunito text-sm font-semibold transition-colors"
            >
              <Icon d={ICONS.heart} filled={incomingRequests.length > 0} />
              <span className="hidden lg:inline">{partnerLabel}</span>
            </button>
          )}
          <MoreMenu
            userName={me?.display_name ?? 'you'}
            onCover={() => setShowCover(true)}
            onNotifications={() => setPanel('notifications')}
            onBin={() => setPanel('bin')}
            onDownload={handleDownload}
          />
        </div>
      </header>

      {album.member_b && (
        <NotificationsPrompt
          settingsOpen={panel === 'notifications'}
          onOpenSettings={() => setPanel('notifications')}
        />
      )}

      {/* Body */}
      <div className="relative flex flex-1 min-h-0">
        {sidebarOpen && (
          <>
            {/* Below lg the chapter list slides over the page */}
            <div className="lg:hidden fixed inset-0 z-30 bg-ink/40" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
            <aside className="fixed inset-y-0 left-0 z-40 w-80 max-w-[85vw] shadow-xl lg:static lg:z-auto lg:w-64 lg:shadow-none flex-shrink-0 flex flex-col border-r border-fold/60 bg-white pb-[env(safe-area-inset-bottom)] lg:pb-0">
              <div className="lg:hidden h-16 px-4 flex items-center justify-between border-b border-fold/60 flex-shrink-0">
                <h2 className="font-newsreader text-xl text-ink">Chapters</h2>
                <button onClick={() => setSidebarOpen(false)} aria-label="Close chapters" className="w-11 h-11 -mr-2 flex items-center justify-center rounded-lg text-ink/60 hover:bg-fold/40">
                  <Icon d="M6 18L18 6M6 6l12 12" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <ChapterSidebar
                  albumId={album.id}
                  chapters={chapters}
                  currentPageId={currentPage?.id ?? null}
                  onNavigate={handleNavigateToPage}
                  onChaptersChanged={handleChaptersChanged}
                  onPageAdded={handlePageAdded}
                />
              </div>
            </aside>
          </>
        )}

        <PageSpread
          pages={allPages}
          chapterTitle={pageId => chapters.find(c => c.pages.some(p => p.id === pageId))?.title ?? ''}
          currentIndex={currentPageIndex}
          albumId={album.id}
          signedUrls={signedUrls}
          notesByMemory={notesByMemory}
          onNavigate={setCurrentPageIndex}
          onOpenMemory={openPhoto}
          onMemoryAdded={handleMemoryAdded}
          onReserveSlots={reserveSlots}
          onOpenChapters={() => setSidebarOpen(true)}
        />
      </div>

      {/* Phone and tablet tab bar */}
      <nav className="lg:hidden h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] grid grid-cols-5 border-t border-fold/60 bg-white flex-shrink-0" aria-label="Album tools">
        <TabButton label="Chapters" icon={ICONS.chapters} onClick={toggleSidebar} active={sidebarOpen} />
        {tools.map(tool => <TabButton key={tool.label} {...tool} />)}
      </nav>

      {viewing && (
        <PhotoViewer
          key={viewing}
          memories={allMemories}
          startId={viewing}
          startWithNotes={openNotes}
          signedUrls={signedUrls}
          notesByMemory={notesByMemory}
          partnerName={partnerName}
          currentUserId={currentUserId}
          onClose={pageId => { setViewing(null); if (pageId) handleNavigateToPage(pageId) }}
          onUpdated={(m, patch) => handleMemoryUpdated(m.page_id, m.id, patch)}
          onDeleted={m => handleMemoryDeleted(m.page_id, m.id)}
          onNoteSaved={handleNoteSaved}
          onNoteDeleted={id => setNotes(prev => prev.filter(n => n.id !== id))}
        />
      )}

      {/* Panels */}
      {partnerModal}
      {shareModal}
      <NotificationsModal open={panel === 'notifications'} onClose={() => setPanel(null)} />
      <SearchModal
        memories={allMemories}
        open={panel === 'search'}
        onClose={() => setPanel(null)}
        onOpenPhoto={openPhoto}
        signedUrls={signedUrls}
      />
      <TimelineModal
        open={panel === 'timeline'}
        onClose={() => setPanel(null)}
        memories={allMemories}
        signedUrls={signedUrls}
        onOpenPhoto={openPhoto}
      />
      <OnThisDayModal
        open={panel === 'onthisday'}
        onClose={() => setPanel(null)}
        memories={allMemories}
        signedUrls={signedUrls}
        onOpenPhoto={openPhoto}
      />
      <LettersModal
        open={panel === 'letters'}
        onClose={() => setPanel(null)}
        albumId={album.id}
        currentUserId={currentUserId}
        partnerName={partner?.display_name ?? null}
      />
      <BinModal
        albumId={album.id}
        open={panel === 'bin'}
        onClose={() => setPanel(null)}
        onRestored={() => router.refresh()}
      />
    </div>
  )
}

const ICONS = {
  chapters: 'M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25',
  search: 'M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803 7.5 7.5 0 0015.803 15.803z',
  timeline: 'M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z',
  onThisDay: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5m-9-6h.008v.008H12V9.75zm0 3h.008v.008H12v-.008zm0 3h.008v.008H12v-.008zm-3 0h.008v.008H9v-.008zm0-3h.008v.008H9v-.008zm6 3h.008v.008H15v-.008zm0-3h.008v.008H15v-.008z',
  heart: 'M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z',
}

function slotsOf(layout: keyof typeof SLOT_COUNTS) {
  return Array.from({ length: SLOT_COUNTS[layout] }, (_, i) => i + 1)
}

function freeSlots(page: PageData) {
  const taken = page.memories.filter(m => !m.deleted_at).map(m => m.slot)
  return slotsOf(page.layout).filter(s => !taken.includes(s))
}

/** Below Tailwind's lg the chapter list covers the page instead of sitting beside it */
function isNarrow() {
  return !window.matchMedia('(min-width: 1024px)').matches
}

interface Tool { label: string; icon: string; onClick: () => void; active: boolean }

function ToolButton({ label, icon, onClick, active }: Tool) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex items-center gap-2 h-11 px-3 rounded-lg font-nunito text-sm transition-colors ${
        active ? 'bg-plum/10 text-plum' : 'text-ink/70 hover:bg-fold/40 hover:text-ink'
      }`}
    >
      <Icon d={icon} />
      {label}
    </button>
  )
}

function TabButton({ label, icon, onClick, active }: Tool) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 font-nunito text-xs transition-colors ${
        active ? 'text-plum font-semibold' : 'text-ink/70'
      }`}
    >
      <Icon d={icon} />
      {label}
    </button>
  )
}
