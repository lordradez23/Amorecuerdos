'use client'

import { useMemo } from 'react'
import Modal from '@/components/ui/Modal'

interface Memory {
  id: string
  caption: string | null
  memory_date: string | null
  place: string | null
  thumb_url: string | null
  media_type: 'photo' | 'video' | null
  page_id: string
}

interface Props {
  open: boolean
  onClose: () => void
  memories: Memory[]
  signedUrls: Record<string, string>
  onNavigateToPage: (pageId: string) => void
}

export default function TimelineModal({ open, onClose, memories, signedUrls, onNavigateToPage }: Props) {
  // Group memories by year → month, sorted newest first
  const grouped = useMemo(() => {
    const dated = memories
      .filter(m => m.memory_date)
      .sort((a, b) => (b.memory_date! > a.memory_date! ? 1 : -1))

    const map: Record<string, Record<string, Memory[]>> = {}
    dated.forEach(m => {
      const d = new Date(m.memory_date!)
      const year = d.getFullYear().toString()
      const month = d.toLocaleDateString('en-US', { month: 'long' })
      if (!map[year]) map[year] = {}
      if (!map[year][month]) map[year][month] = []
      map[year][month].push(m)
    })
    return map
  }, [memories])

  const undated = memories.filter(m => !m.memory_date)
  const years = Object.keys(grouped).sort((a, b) => Number(b) - Number(a))

  return (
    <Modal open={open} onClose={onClose} title="Timeline" size="lg">
      <div className="flex flex-col gap-8">
        {memories.length === 0 && (
          <div className="text-center py-12">
            <p className="font-newsreader text-xl text-ink/50 italic">No memories yet.</p>
            <p className="font-nunito text-sm text-ink/30 mt-1">Add dates to your memories to see them here.</p>
          </div>
        )}

        {years.map(year => (
          <div key={year} className="flex flex-col gap-5">
            <h3 className="font-newsreader text-2xl text-ink border-b border-fold/60 pb-2">{year}</h3>
            {Object.entries(grouped[year]).map(([month, mems]) => (
              <div key={month} className="flex flex-col gap-2">
                <p className="font-nunito text-sm font-semibold text-plum">{month}</p>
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
              </div>
            ))}
          </div>
        ))}

        {undated.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-newsreader text-xl text-ink/50 border-b border-fold/60 pb-2">No date</h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {undated.map(m => (
                <TimelineThumb
                  key={m.id}
                  memory={m}
                  url={signedUrls[m.id] ?? null}
                  onClick={() => { onNavigateToPage(m.page_id); onClose() }}
                />
              ))}
            </div>
          </div>
        )}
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
