'use client'

import { useMemo } from 'react'
import Modal from '@/components/ui/Modal'
import { formatDate } from '@/lib/utils/formatDate'

interface Memory {
  id: string
  caption: string | null
  memory_date: string | null
  place: string | null
  thumb_url: string | null
  media_type: 'photo' | 'video' | null
  page_id: string
  created_at: string
}

interface Props {
  open: boolean
  onClose: () => void
  memories: Memory[]
  signedUrls: Record<string, string>
  onNavigateToPage: (pageId: string) => void
}

export default function TimelineModal({ open, onClose, memories, signedUrls, onNavigateToPage }: Props) {
  // By day, newest first. Photos without a date go under the day they were added.
  const days = useMemo(() => {
    const map = new Map<string, Memory[]>()
    memories
      .map(m => ({ memory: m, time: new Date(m.memory_date ? `${m.memory_date}T00:00` : m.created_at).setHours(0, 0, 0, 0) }))
      .sort((a, b) => b.time - a.time)
      .forEach(({ memory }) => {
        const day = formatDate(memory.memory_date ?? memory.created_at)
        map.set(day, [...(map.get(day) ?? []), memory])
      })
    return [...map]
  }, [memories])

  return (
    <Modal open={open} onClose={onClose} title="Timeline" size="lg">
      <div className="flex flex-col gap-8">
        {memories.length === 0 && (
          <div className="text-center py-12">
            <p className="font-newsreader text-xl text-ink/50 italic">No memories yet.</p>
            <p className="font-nunito text-sm text-ink/30 mt-1">Photos and videos you add will show here by day.</p>
          </div>
        )}

        {days.map(([day, mems]) => (
          <section key={day} className="flex flex-col gap-3">
            <h3 className="font-newsreader text-xl text-ink border-b border-fold/60 pb-2">{day}</h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {mems.map(m => (
                <TimelineThumb
                  key={m.id}
                  memory={m}
                  url={signedUrls[m.id] ?? null}
                  onClick={() => { onNavigateToPage(m.page_id); onClose() }}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  )
}

function TimelineThumb({ memory, url, onClick }: { memory: Memory; url: string | null; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group relative aspect-square rounded-lg overflow-hidden bg-fold/30 hover:scale-105 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-plum"
      aria-label={memory.caption ?? memory.place ?? 'Memory'}
      title={memory.caption ?? memory.place ?? undefined}
    >
      {url ? (
        <img src={url} alt={memory.caption ?? ''} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-blush/20">
          <svg className="w-6 h-6 text-ink/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
              d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159" />
          </svg>
        </div>
      )}
      {!memory.memory_date && (
        <span className="absolute bottom-1 inset-x-1 rounded bg-white/90 font-nunito text-xs text-ink text-center">Date added</span>
      )}
      {memory.media_type === 'video' && (
        <div className="absolute inset-0 flex items-center justify-center bg-ink/20">
          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      )}
    </button>
  )
}
