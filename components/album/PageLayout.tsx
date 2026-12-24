'use client'

import { useState } from 'react'
import MemoryModal from './MemoryModal'
import Uploader from '@/components/upload/Uploader'
import Icon from '@/components/ui/Icon'
import Modal from '@/components/ui/Modal'
import type { UploadItem } from '@/components/upload/useUploader'
import { SLOT_COUNTS } from '@/lib/album/layouts'
import type { Memory, Note, PageData, SlotRef } from '@/lib/album/types'

interface Profile { id: string; display_name: string; avatar_url: string | null }
interface Props {
  page: PageData
  albumId: string
  memberA: Profile | null
  memberB: Profile | null
  currentUserId: string
  notesByMemory: Record<string, Note[]>
  signedUrls: Record<string, string>
  onMemoryUpdated: (memoryId: string, patch: Partial<Memory>) => void
  onMemoryDeleted: (memoryId: string) => void
  onMemoryAdded: (memory: Memory) => void
  onReserveSlots: (slot: number, count: number) => Promise<SlotRef[]>
  onNoteSaved: (note: Note) => void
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
  page, albumId, memberA, memberB, currentUserId,
  notesByMemory, signedUrls, onMemoryUpdated, onMemoryDeleted, onMemoryAdded, onReserveSlots, onNoteSaved,
}: Props) {
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null)
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null)

  const slotCount = SLOT_COUNTS[page.layout]
  const slots = Array.from({ length: slotCount }, (_, i) => i + 1)

  function handleUploadComplete(item: UploadItem) {
    const newMemory: Memory = {
      id: item.id,
      page_id: item.pageId,
      slot: item.slot,
      caption: null, story: null, memory_date: item.memoryDate, place: null,
      media_url: item.originalPath,
      thumb_url: item.thumbPath,
      media_type: item.file.type.startsWith('video/') ? 'video' : 'photo',
      tilt: parseFloat((Math.random() * 6 - 3).toFixed(2)),
      deleted_at: null,
    }
    onMemoryAdded(newMemory)
  }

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
                onClick={() => setSelectedMemory(memory)}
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
            onComplete={handleUploadComplete}
            onAllDone={() => setUploadingSlot(null)}
          />
        </Modal>
      )}

      {/* Memory detail modal */}
      {selectedMemory && (
        <MemoryModal
          memory={selectedMemory}
          notes={notesByMemory[selectedMemory.id] ?? []}
          memberA={memberA}
          memberB={memberB}
          currentUserId={currentUserId}
          signedUrl={signedUrls[selectedMemory.id] ?? null}
          open={!!selectedMemory}
          onClose={() => setSelectedMemory(null)}
          onUpdated={patch => {
            onMemoryUpdated(selectedMemory.id, patch)
            setSelectedMemory(m => m ? { ...m, ...patch } : null)
          }}
          onNoteSaved={onNoteSaved}
          onDeleted={() => {
            onMemoryDeleted(selectedMemory.id)
            setSelectedMemory(null)
          }}
        />
      )}
    </>
  )
}

function MemorySlot({ memory, signedUrl, onClick }: { memory: Memory; signedUrl: string | null; onClick: () => void }) {
  // Gentler than the stored tilt, so wide prints don't overlap
  const tilt = (memory.tilt ?? 0) / 2

  return (
    <button
      onClick={onClick}
      className="relative w-full h-full min-w-0 min-h-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum rounded-sm"
      aria-label={memory.caption ?? 'View memory'}
    >
      <div
        className="w-full h-full transition-transform duration-200 group-hover:scale-[1.02]"
        style={{ transform: `rotate(${tilt}deg)` }}
      >
        {/* Print border */}
        <div className="w-full h-full shadow-print rounded-sm overflow-hidden bg-white p-1.5">
          <div className="relative w-full h-full rounded-sm overflow-hidden bg-blush/30">
            {signedUrl && (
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
