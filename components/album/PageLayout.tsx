'use client'

import { useState } from 'react'
import MemoryModal from './MemoryModal'
import Uploader from '@/components/upload/Uploader'
import type { UploadItem } from '@/components/upload/useUploader'

interface Note { id: string; author_id: string; note: string }
interface Memory {
  id: string; slot: number; caption: string | null; story: string | null
  memory_date: string | null; place: string | null
  media_url: string | null; thumb_url: string | null
  media_type: 'photo' | 'video' | null; tilt: number; deleted_at: string | null
}
interface Profile { id: string; display_name: string; avatar_url: string | null }
interface PageData {
  id: string; layout: 'single' | 'two' | 'three' | 'four'
  memories: Memory[]
}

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
}

// Grid configs per layout
const SLOT_GRIDS: Record<string, string> = {
  single: 'grid-cols-1 grid-rows-1',
  two:    'grid-cols-2 grid-rows-1',
  three:  'grid-cols-2 grid-rows-2',
  four:   'grid-cols-2 grid-rows-2',
}

const SLOT_COUNTS: Record<string, number> = { single: 1, two: 2, three: 3, four: 4 }

export default function PageLayout({
  page, albumId, memberA, memberB, currentUserId,
  notesByMemory, signedUrls, onMemoryUpdated, onMemoryDeleted, onMemoryAdded,
}: Props) {
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null)
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null)

  const slotCount = SLOT_COUNTS[page.layout]
  const slots = Array.from({ length: slotCount }, (_, i) => i + 1)

  function handleUploadComplete(item: UploadItem, slot: number) {
    const newMemory: Memory = {
      id: item.id,
      slot,
      caption: null, story: null, memory_date: null, place: null,
      media_url: item.originalPath,
      thumb_url: item.thumbPath,
      media_type: item.file.type.startsWith('video/') ? 'video' : 'photo',
      tilt: parseFloat((Math.random() * 6 - 3).toFixed(2)),
      deleted_at: null,
    }
    onMemoryAdded(newMemory)
    setUploadingSlot(null)
  }

  return (
    <>
      <div className={`grid ${SLOT_GRIDS[page.layout]} gap-3 h-full p-4`}>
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
              className="relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-fold hover:border-plum/40 transition-colors cursor-pointer group min-h-[120px]"
              onClick={() => setUploadingSlot(slot)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && setUploadingSlot(slot)}
              aria-label={`Add photo to slot ${slot}`}
            >
              <svg className="w-6 h-6 text-ink/20 group-hover:text-plum/40 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span className="font-nunito text-xs text-ink/30 group-hover:text-plum/40 mt-1 transition-colors">Add photo</span>
            </div>
          )
        })}
      </div>

      {/* Inline uploader modal for empty slot */}
      {uploadingSlot !== null && (
        <div className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setUploadingSlot(null)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-newsreader text-lg text-ink">Add to slot {uploadingSlot}</h3>
              <button onClick={() => setUploadingSlot(null)} className="text-ink/40 hover:text-ink" aria-label="Close">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <Uploader
              albumId={albumId}
              pageId={page.id}
              slot={uploadingSlot}
              onComplete={item => handleUploadComplete(item, uploadingSlot)}
            />
          </div>
        </div>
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
  const tilt = memory.tilt ?? 0

  return (
    <button
      onClick={onClick}
      className="relative w-full h-full min-h-[120px] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum rounded-sm"
      aria-label={memory.caption ?? 'View memory'}
    >
      <div
        className="w-full h-full transition-transform duration-200 group-hover:scale-[1.02]"
        style={{ transform: `rotate(${tilt}deg)` }}
      >
        {/* Print border */}
        <div className="w-full h-full shadow-print rounded-sm overflow-hidden bg-white p-1.5">
          {signedUrl ? (
            memory.media_type === 'video' ? (
              <div className="w-full h-full bg-ink/10 flex items-center justify-center rounded-sm">
                <svg className="w-8 h-8 text-ink/40" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
            ) : (
              <img
                src={signedUrl}
                alt={memory.caption ?? 'Memory photo'}
                className="w-full h-full object-cover rounded-sm"
              />
            )
          ) : (
            <div className="w-full h-full bg-fold/30 rounded-sm flex items-center justify-center">
              <svg className="w-6 h-6 text-ink/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909" />
              </svg>
            </div>
          )}
        </div>

        {/* Photo corners */}
        <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-ink/20 rounded-tl-sm" aria-hidden="true" />
        <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-ink/20 rounded-tr-sm" aria-hidden="true" />
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-ink/20 rounded-bl-sm" aria-hidden="true" />
        <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-ink/20 rounded-br-sm" aria-hidden="true" />
      </div>

      {/* Caption overlay */}
      {memory.caption && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center pointer-events-none">
          <span className="font-caveat text-sm text-ink/70 bg-white/80 px-2 py-0.5 rounded">
            {memory.caption}
          </span>
        </div>
      )}
    </button>
  )
}
