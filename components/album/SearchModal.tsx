'use client'

import { useState, useEffect, useRef } from 'react'
import Icon, { DATE_ICON, PLACE_ICON } from '@/components/ui/Icon'
import { formatDate } from '@/lib/utils/formatDate'
import Modal from '@/components/ui/Modal'
import type { Memory } from '@/lib/album/types'

interface Props {
  memories: Memory[]
  open: boolean
  onClose: () => void
  onNavigateToPage: (pageId: string) => void
  signedUrls: Record<string, string>
}

export default function SearchModal({ memories, open, onClose, onNavigateToPage, signedUrls }: Props) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
    else setQuery('')
  }, [open])

  // The whole album is already loaded, so there is nothing to ask the server
  const q = query.trim().toLowerCase()
  const results = q ? memories.filter(m => searchText(m).includes(q)) : []

  function getUrl(id: string) { return signedUrls[id] ?? null }

  function handleSelect(result: Memory) {
    onNavigateToPage(result.page_id)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Search memories" size="md">
      <div className="flex flex-col gap-4">
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Caption, story, place or date…"
          className="input-field"
          aria-label="Search memories"
        />

        {query.trim() && results.length === 0 && (
          <div className="text-center py-8">
            <p className="font-newsreader text-lg text-ink/50 italic">No memories found for "{query}"</p>
            <p className="font-nunito text-sm text-ink/30 mt-1">Try a different caption, place or date.</p>
          </div>
        )}

        {results.length > 0 && (
          <ul className="flex flex-col gap-2" role="listbox" aria-label="Search results">
            {results.map(r => (
              <li key={r.id}>
                <button
                  onClick={() => handleSelect(r)}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-blush/20 transition-colors text-left"
                  role="option"
                >
                  {/* Thumbnail */}
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-fold/30 flex-shrink-0 shadow-print">
                    {getUrl(r.id) ? (
                      <img src={getUrl(r.id)!} alt={r.caption ?? ''} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <svg className="w-5 h-5 text-ink/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                            d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-caveat text-base text-ink truncate">
                      {r.caption ?? <span className="text-ink/30 font-nunito text-sm italic">No caption</span>}
                    </p>
                    <div className="flex gap-3 mt-0.5">
                      {r.place && <span className="flex items-center gap-1 font-nunito text-xs text-ink/70"><Icon d={PLACE_ICON} className="w-3.5 h-3.5" />{r.place}</span>}
                      {r.memory_date && (
                        <span className="flex items-center gap-1 font-nunito text-xs text-ink/70">
                          <Icon d={DATE_ICON} className="w-3.5 h-3.5" />{formatDate(r.memory_date)}
                        </span>
                      )}
                    </div>
                  </div>

                  <svg className="w-4 h-4 text-ink/30 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}

        {!query.trim() && (
          <p className="font-nunito text-sm text-ink/30 text-center py-6">
            Type to search by caption, place or date.
          </p>
        )}
      </div>
    </Modal>
  )
}

function searchText(m: Memory): string {
  const date = m.memory_date
    ? `${m.memory_date} ${new Date(m.memory_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`
    : ''
  return [m.caption, m.story, m.place, date].join('\n').toLowerCase()
}
