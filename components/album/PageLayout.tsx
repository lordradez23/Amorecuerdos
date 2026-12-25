'use client'

import { useState } from 'react'
import FullPhoto from './FullPhoto'
import { NOTE_ICON } from './PhotoViewer'
import Uploader from '@/components/upload/Uploader'
import Icon from '@/components/ui/Icon'
import Modal from '@/components/ui/Modal'
import { toMemory } from '@/components/upload/useUploader'
import { SLOT_COUNTS } from '@/lib/album/layouts'
import type { Memory, Note, PageData, SlotRef } from '@/lib/album/types'

interface Props {
  page: PageData
  albumId: string
  signedUrls: Record<string, string>
  notesByMemory: Record<string, Note[]>
  onOpenMemory: (memoryId: string) => void
  onMemoryAdded: (memory: Memory) => void
  onReserveSlots: (slot: number, count: number) => Promise<SlotRef[]>
}

// Grid configs per layout. Pages are portrait, so two photos stack instead of
// becoming tall strips.
const SLOT_GRIDS: Record<string, string> = {
  single: 'grid-cols-1 grid-rows-1',
  two:    'grid-cols-1 grid-rows-2',
  three:  'grid-cols-2 grid-rows-2 [&>*:first-child]:col-span-2',
  four:   'grid-cols-2 grid-rows-2',
}

export default function PageLayout({
  page, albumId, signedUrls, notesByMemory, onOpenMemory, onMemoryAdded, onReserveSlots,
}: Props) {
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null)

  const slotCount = SLOT_COUNTS[page.layout]
  const slots = Array.from({ length: slotCount }, (_, i) => i + 1)

  return (
    <>
      <div className={`grid ${SLOT_GRIDS[page.layout]} gap-4 sm:gap-6 w-full h-full px-5 pt-5 pb-9 sm:px-7 sm:pt-7 sm:pb-10`}>
        {slots.map(slot => {
          const memory = page.memories.find(m => m.slot === slot && !m.deleted_at)

          if (memory) {
            return (
              <MemorySlot
                key={slot}
                memory={memory}
                signedUrl={signedUrls[memory.id] ?? null}
                noteCount={notesByMemory[memory.id]?.length ?? 0}
                onClick={() => onOpenMemory(memory.id)}
              />
            )
          }

          // Empty slot
          return (
            <div
              key={slot}
              className="min-w-0 min-h-0 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-fold bg-page/60 hover:border-plum/50 hover:bg-blush/20 text-ink/60 hover:text-plum transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
              onClick={() => setUploadingSlot(slot)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && setUploadingSlot(slot)}
              aria-label={`Add photo to slot ${slot}`}
            >
              <Icon d="M12 4.5v15m7.5-7.5h-15" className="w-6 h-6" />
              <span className="font-nunito text-sm">Add photo</span>
            </div>
          )
        })}
      </div>

      {uploadingSlot !== null && (
        <Modal open onClose={() => setUploadingSlot(null)} title="Add photos or videos" size="sm">
          <Uploader
            albumId={albumId}
            reserveSlots={count => onReserveSlots(uploadingSlot, count)}
            onComplete={item => onMemoryAdded(toMemory(item))}
            onAllDone={() => setUploadingSlot(null)}
          />
        </Modal>
      )}

    </>
  )
}

function MemorySlot({ memory, signedUrl, noteCount, onClick }: { memory: Memory; signedUrl: string | null; noteCount: number; onClick: () => void }) {
  // Gentler than the stored tilt, so wide prints don't overlap
  const tilt = (memory.tilt ?? 0) / 2

  return (
    <button
      onClick={onClick}
      className="relative w-full h-full min-w-0 min-h-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum rounded-sm"
      aria-label={(memory.caption ?? 'View memory') + (noteCount > 0 ? `, ${noteCount} ${noteCount === 1 ? 'note' : 'notes'}` : '')}
    >
      <div
        className="w-full h-full transition-transform duration-200 group-hover:scale-[1.02]"
        style={{ transform: `rotate(${tilt}deg)` }}
      >
        {/* Print border */}
        <div className="w-full h-full shadow-print rounded-sm overflow-hidden bg-white p-1.5">
          <div className="relative w-full h-full rounded-sm overflow-hidden bg-blush/30">
            {memory.media_type !== 'video' && memory.media_url ? (
              <FullPhoto path={memory.media_url} thumbUrl={signedUrl} alt={memory.caption ?? 'Memory photo'} className="w-full h-full object-cover" />
            ) : signedUrl && (
              <img src={signedUrl} alt={memory.caption ?? 'Memory photo'} className="w-full h-full object-cover" />
            )}
            {memory.media_type === 'video' && (
              <span className="absolute inset-0 m-auto w-12 h-12 flex items-center justify-center rounded-full bg-ink/60 text-white">
                <Icon d="M8 5v14l11-7z" filled className="w-6 h-6" />
              </span>
            )}
          </div>
        </div>

        {/* Photo corners */}
        <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-ink/20 rounded-tl-sm" aria-hidden="true" />
        <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-ink/20 rounded-tr-sm" aria-hidden="true" />
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-ink/20 rounded-bl-sm" aria-hidden="true" />
        <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-ink/20 rounded-br-sm" aria-hidden="true" />
      </div>

      {noteCount > 0 && (
        <span className="absolute top-3 right-3 h-7 px-2 flex items-center gap-1 rounded-full bg-white/90 text-plum font-nunito text-xs font-semibold shadow-sm">
          <Icon d={NOTE_ICON} className="w-4 h-4" />{noteCount}
        </span>
      )}

      {/* Caption overlay */}
      {memory.caption && (
        <div className="absolute bottom-3 inset-x-3 flex justify-center pointer-events-none">
          <span className="font-caveat text-base leading-tight text-ink bg-white/90 px-2 py-0.5 rounded truncate">
            {memory.caption}
          </span>
        </div>
      )}
    </button>
  )
}
