'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import MemoryModal from './MemoryModal'
import Icon from '@/components/ui/Icon'
import type { Memory, Note } from '@/lib/album/types'

interface Profile { id: string; display_name: string; avatar_url: string | null }
interface Props {
  /** Everything that can be swiped through, in album order */
  memories: Memory[]
  startId: string
  /** Small versions, shown until the full one arrives */
  signedUrls: Record<string, string>
  notesByMemory: Record<string, Note[]>
  memberA: Profile | null
  memberB: Profile | null
  currentUserId: string
  /** Gets the page of the last photo looked at, or null if none are left */
  onClose: (pageId: string | null) => void
  onUpdated: (memory: Memory, patch: Partial<Memory>) => void
  onDeleted: (memory: Memory) => void
  onNoteSaved: (note: Note) => void
}

export default function PhotoViewer({
  memories, startId, signedUrls, notesByMemory, memberA, memberB, currentUserId,
  onClose, onUpdated, onDeleted, onNoteSaved,
}: Props) {
  const [position, setPosition] = useState(() => Math.max(0, memories.findIndex(m => m.id === startId)))
  const index = Math.min(position, memories.length - 1) // the last photo may have just been deleted
  const [details, setDetails] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const currentId = useRef(startId)
  const links = useRef(new Map<string, Promise<string>>())
  const memory = memories[index] as Memory | undefined

  /** Links to full-size files, each fetched once so swiping back is instant */
  const fullUrl = useCallback((path: string) => {
    let link = links.current.get(path)
    if (!link) {
      link = fetch(`/api/signed-url?bucket=originals&path=${encodeURIComponent(path)}`)
        .then(res => (res.ok ? res.json() : Promise.reject(new Error('No link'))))
        .then(({ url }) => url as string)
      link.catch(() => links.current.delete(path)) // so the next visit tries again
      links.current.set(path, link)
    }
    return link
  }, [])

  // Stay on the same photo when others come or go. If it was deleted, the next
  // one takes its place.
  const ids = memories.map(m => m.id).join()
  useLayoutEffect(() => {
    if (memories.length === 0) { history.back(); return }
    const found = memories.findIndex(m => m.id === currentId.current)
    const next = found !== -1 ? found : index
    currentId.current = memories[next].id
    setPosition(next)
    track.current!.scrollLeft = next * track.current!.clientWidth
  }, [ids])

  function onScroll() {
    const { scrollLeft, clientWidth } = track.current!
    const next = Math.max(0, Math.min(Math.round(scrollLeft / clientWidth), memories.length - 1))
    if (!memories[next]) return
    currentId.current = memories[next].id
    setPosition(next)
  }

  function go(by: number) {
    track.current!.scrollTo({ left: (index + by) * track.current!.clientWidth, behavior: 'smooth' })
  }

  // The phone's Back button closes the details, then the viewer, rather than
  // leaving the album. Every other way of closing goes through it too.
  const onBack = useRef(() => {})
  onBack.current = () => {
    if (!details || !memory) return onClose(memory?.page_id ?? null)
    setDetails(false)
    pushViewer()
  }
  useEffect(() => {
    if (!history.state?.viewer) pushViewer()
    const onPop = () => onBack.current()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (details) return // the keys belong to the details
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') history.back()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  if (!memory) return null

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-40 flex flex-col bg-black text-white animate-fade-in">
      <div className="h-14 px-2 flex items-center justify-between flex-shrink-0">
        <button onClick={() => history.back()} aria-label="Close" className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-white/10">
          <Icon d="M6 18L18 6M6 6l12 12" />
        </button>
        <span className="font-nunito text-sm text-white/70">{index + 1} of {memories.length}</span>
        <button onClick={() => setDetails(true)} className="h-11 px-3 rounded-lg font-nunito text-sm font-semibold hover:bg-white/10">
          Details
        </button>
      </div>

      <div className="relative flex-1 min-h-0">
        <div ref={track} onScroll={onScroll} className="h-full flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory [scrollbar-width:none]">
          {memories.map((m, i) => (
            <div key={m.id} className="relative w-full h-full flex-shrink-0 snap-center snap-always">
              {/* Only the neighbours are loaded, so a big album stays quick */}
              {Math.abs(i - index) <= 1 && (
                <Slide memory={m} thumbUrl={signedUrls[m.id]} active={i === index} fullUrl={fullUrl} />
              )}
            </div>
          ))}
        </div>
        {index > 0 && <Arrow label="Previous photo" side="left-3" d="M15 19l-7-7 7-7" onClick={() => go(-1)} />}
        {index < memories.length - 1 && <Arrow label="Next photo" side="right-3" d="M9 5l7 7-7 7" onClick={() => go(1)} />}
      </div>

      <div className="min-h-16 px-5 py-3 flex flex-col items-center justify-center text-center flex-shrink-0">
        {memory.caption && <p className="font-caveat text-xl leading-tight line-clamp-2">{memory.caption}</p>}
        <p className="font-nunito text-xs text-white/70">
          {[memory.memory_date && formatDate(memory.memory_date), memory.place].filter(Boolean).join(' · ')}
        </p>
      </div>

      {details && (
        <MemoryModal
          key={memory.id}
          memory={memory}
          notes={notesByMemory[memory.id] ?? []}
          memberA={memberA}
          memberB={memberB}
          currentUserId={currentUserId}
          open
          onClose={() => setDetails(false)}
          onUpdated={patch => onUpdated(memory, patch)}
          onNoteSaved={onNoteSaved}
          onDeleted={() => onDeleted(memory)}
        />
      )}
    </div>,
    document.body
  )
}

function Slide({ memory, thumbUrl, active, fullUrl }: {
  memory: Memory; thumbUrl?: string; active: boolean; fullUrl: (path: string) => Promise<string>
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (!memory.media_url) return
    let current = true
    fullUrl(memory.media_url).then(
      link => { if (current) setUrl(link) },
      () => { if (current) setFailed(true) }
    )
    return () => { current = false }
  }, [memory.media_url, fullUrl])

  useEffect(() => {
    if (!active) video.current?.pause()
  }, [active])

  const fill = 'absolute inset-0 w-full h-full object-contain'
  return (
    <>
      {memory.media_type === 'video' && url ? (
        <video ref={video} src={url} poster={thumbUrl} controls playsInline preload="metadata" className={fill} />
      ) : (
        <>
          {thumbUrl && <img src={thumbUrl} alt={url ? '' : memory.caption ?? 'Memory'} className={fill} />}
          {url && <img src={url} alt={memory.caption ?? 'Memory'} onError={() => setFailed(true)} className={fill} />}
        </>
      )}
      {failed && (
        <p role="alert" className="absolute bottom-3 inset-x-0 text-center font-nunito text-sm">
          Could not load the full-size version.
        </p>
      )}
    </>
  )
}

/** For a mouse; fingers swipe */
function Arrow({ label, side, d, onClick }: { label: string; side: string; d: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} className={`hidden sm:flex absolute ${side} inset-y-0 my-auto w-11 h-11 items-center justify-center rounded-full bg-black/50 hover:bg-white/20`}>
      <Icon d={d} />
    </button>
  )
}

function pushViewer() {
  history.pushState({ ...history.state, viewer: true }, '')
}

function formatDate(date: string) {
  return new Date(`${date}T00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}
