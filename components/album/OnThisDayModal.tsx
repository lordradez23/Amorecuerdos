'use client'

import { useMemo } from 'react'
import Icon, { PLACE_ICON } from '@/components/ui/Icon'
import Modal from '@/components/ui/Modal'

interface Memory {
  id: string
  caption: string | null
  story: string | null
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

export default function OnThisDayModal({ open, onClose, memories, signedUrls, onNavigateToPage }: Props) {
  const today = new Date()
  const todayMD = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const currentYear = today.getFullYear()

  const onThisDay = useMemo(() =>
    memories
      .filter(m => {
        if (!m.memory_date) return false
        const d = new Date(m.memory_date)
        const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        return md === todayMD && d.getFullYear() < currentYear
      })
      .sort((a, b) => (b.memory_date! > a.memory_date! ? 1 : -1)),
    [memories, todayMD, currentYear]
  )

  const formattedToday = today.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })

  return (
    <Modal open={open} onClose={onClose} title={`On this day — ${formattedToday}`} size="md">
      {onThisDay.length === 0 ? (
        <div className="text-center py-10 flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full bg-blush/30 flex items-center justify-center">
            <svg className="w-7 h-7 text-plum/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5" />
            </svg>
          </div>
          <p className="font-newsreader text-xl text-ink/60 italic">Nothing yet on {formattedToday}.</p>
          <p className="font-nunito text-sm text-ink/30">
            Once you have memories from past years on this date, they'll appear here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="font-nunito text-sm text-ink/50">
            {onThisDay.length} {onThisDay.length === 1 ? 'memory' : 'memories'} from past years
          </p>
          {onThisDay.map(m => {
            const year = new Date(m.memory_date!).getFullYear()
            const yearsAgo = currentYear - year
            return (
              <button
                key={m.id}
                onClick={() => { onNavigateToPage(m.page_id); onClose() }}
                className="flex gap-4 items-start p-3 rounded-xl hover:bg-blush/20 transition-colors text-left w-full"
              >
                {/* Thumbnail */}
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-fold/30 flex-shrink-0 shadow-print">
                  {signedUrls[m.id] ? (
                    <img src={signedUrls[m.id]} alt={m.caption ?? ''} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-blush/20" />
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-nunito text-xs text-plum font-semibold mb-0.5">
                    {yearsAgo} {yearsAgo === 1 ? 'year' : 'years'} ago · {year}
                  </p>
                  {m.caption && <p className="font-caveat text-lg text-ink leading-tight">{m.caption}</p>}
                  {m.story && <p className="font-newsreader text-sm text-ink/60 mt-1 line-clamp-2">{m.story}</p>}
                  {m.place && <p className="flex items-center gap-1 font-nunito text-xs text-ink/70 mt-1"><Icon d={PLACE_ICON} className="w-3.5 h-3.5" />{m.place}</p>}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
