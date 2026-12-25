'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import FullPhoto from './FullPhoto'
import MemoryModal from './MemoryModal'
import NotesModal from './NotesModal'
import Icon from '@/components/ui/Icon'
import { fullUrl } from '@/lib/album/fullPhoto'
import { formatDate } from '@/lib/utils/formatDate'
import type { Memory, Note } from '@/lib/album/types'

interface Props {
  /** Everything that can be swiped through, in album order */
  memories: Memory[]
  startId: string
  /** Open with the notes showing, after a tap on a notification about one */
  startWithNotes: boolean
  /** Small versions, for videos and photos that can't be loaded */
  signedUrls: Record<string, string>
  notesByMemory: Record<string, Note[]>
  partnerName: string
  currentUserId: string
  /** Gets the page of the last photo looked at, or null if none are left */
  onClose: (pageId: string | null) => void
  onUpdated: (memory: Memory, patch: Partial<Memory>) => void
  onDeleted: (memory: Memory) => void
  onNoteSaved: (note: Note) => void
  onNoteDeleted: (noteId: string) => void
}

export const NOTE_ICON = 'M8.625 9.75h6.75m-6.75 3h4.5M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97 5.969 5.969 0 006 18.75 7.96 7.96 0 013 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z'

export default function PhotoViewer({
  memories, startId, startWithNotes, signedUrls, notesByMemory, partnerName, currentUserId,
  onClose, onUpdated, onDeleted, onNoteSaved, onNoteDeleted,
}: Props) {
  const [position, setPosition] = useState(() => Math.max(0, memories.findIndex(m => m.id === startId)))
  const index = Math.min(position, memories.length - 1) // the last photo may have just been deleted
  const [panel, setPanel] = useState<'details' | 'notes' | null>(startWithNotes ? 'notes' : null)
  const track = useRef<HTMLDivElement>(null)
  const currentId = useRef(startId)
  const memory = memories[index] as Memory | undefined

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

  // The phone's Back button closes the details or notes, then the viewer, rather than
  // leaving the album. Every other way of closing goes through it too.
  const onBack = useRef(() => {})
  onBack.current = () => {
    if (!panel || !memory) return onClose(memory?.page_id ?? null)
    setPanel(null)
    pushViewer()
  }
  useEffect(() => {
    if (!history.state?.viewer) pushViewer()
    const onPop = () => onBack.current()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (panel) return // the keys belong to it
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') history.back()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  if (!memory) return null
  const notes = notesByMemory[memory.id] ?? []
  const lastNote = notes.at(-1)

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-40 flex flex-col bg-black text-white pb-[env(safe-area-inset-bottom)] animate-fade-in">
      <div className="h-14 px-2 flex items-center justify-between flex-shrink-0">
        <button onClick={() => history.back()} aria-label="Close" className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-white/10">
          <Icon d="M6 18L18 6M6 6l12 12" />
        </button>
        <span className="font-nunito text-sm text-white/70">{index + 1} of {memories.length}</span>
        <button onClick={() => setPanel('details')} className="h-11 px-3 rounded-lg font-nunito text-sm font-semibold hover:bg-white/10">
          Details
        </button>
      </div>

      <div className="relative flex-1 min-h-0">
        <div ref={track} onScroll={onScroll} className="h-full flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory [scrollbar-width:none]">
          {memories.map((m, i) => (
            <div key={m.id} className="relative w-full h-full flex-shrink-0 snap-center snap-always">
              {/* Only the neighbours are loaded, so a big album stays quick */}
              {Math.abs(i - index) <= 1 && (
                <Slide memory={m} thumbUrl={signedUrls[m.id]} active={i === index} />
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
        <button onClick={() => setPanel('notes')} className="mt-2 max-w-full h-11 px-4 flex items-center gap-2 rounded-full bg-white/15 hover:bg-white/25 font-nunito text-sm">
          <Icon d={NOTE_ICON} className="w-5 h-5 flex-shrink-0" />
          <span className="truncate">
            {lastNote ? `${lastNote.author_id === currentUserId ? 'You' : partnerName}: ${lastNote.note}` : 'Leave a note'}
          </span>
          {notes.length > 1 && <span className="flex-shrink-0 text-white/70">{notes.length} notes</span>}
        </button>
      </div>

      {panel === 'details' && (
        <MemoryModal
          key={memory.id}
          memory={memory}
          open
          onClose={() => setPanel(null)}
          onUpdated={patch => onUpdated(memory, patch)}
          onDeleted={() => onDeleted(memory)}
        />
      )}
      {panel === 'notes' && (
        <NotesModal
          key={memory.id}
          memoryId={memory.id}
          notes={notes}
          partnerName={partnerName}
          currentUserId={currentUserId}
          onClose={() => setPanel(null)}
          onSaved={onNoteSaved}
          onDeleted={onNoteDeleted}
        />
      )}
    </div>,
    document.body
  )
}

function Slide({ memory, thumbUrl, active }: { memory: Memory; thumbUrl?: string; active: boolean }) {
  const isVideo = memory.media_type === 'video'
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (!memory.media_url || !isVideo) return
    let current = true
    fullUrl(memory.media_url).then(
      link => { if (current) setUrl(link) },
      () => { if (current) setFailed(true) }
    )
    return () => { current = false }
  }, [memory.media_url, isVideo])

  useEffect(() => {
    if (!active) video.current?.pause()
  }, [active])

  const fill = 'absolute inset-0 w-full h-full object-contain'
  return (
    <>
      {!isVideo && memory.media_url ? (
        <FullPhoto path={memory.media_url} thumbUrl={thumbUrl} alt={memory.caption ?? 'Memory'} onFailed={() => setFailed(true)} className={fill} />
      ) : url ? (
        <video ref={video} src={url} poster={thumbUrl} controls playsInline preload="metadata" className={fill} />
      ) : thumbUrl && (
        <img src={thumbUrl} alt={memory.caption ?? 'Memory'} className={fill} />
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
