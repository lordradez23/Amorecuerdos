'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import Modal from '@/components/ui/Modal'

interface SearchResult {
  id: string
  caption: string | null
  place: string | null
  memory_date: string | null
  thumb_url: string | null
  media_type: 'photo' | 'video' | null
  page_id: string
}

interface Props {
  albumId: string
  open: boolean
  onClose: () => void
  onNavigateToPage: (pageId: string) => void
  signedUrls: Record<string, string>
  onNeedSignedUrl: (memoryId: string, thumbUrl: string) => Promise<string>
}

export default function SearchModal({ albumId, open, onClose, onNavigateToPage, signedUrls, onNeedSignedUrl }: Props) {
  const supabase = createClient()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [localUrls, setLocalUrls] = useState<Record<string, string>>({})
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
    else { setQuery(''); setResults([]) }
  }, [open])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!query.trim()) { setResults([]); return }

    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      const q = query.trim().toLowerCase()

      // Search memories via caption, place, or date
      const { data } = await supabase
        .from('memories')
        .select(`
          id, caption, place, memory_date, thumb_url, media_type, page_id,
          pages!inner ( chapter_id, chapters!inner ( album_id ) )
        `)
        .is('deleted_at', null)
        .eq('pages.chapters.album_id', albumId)
        .or(`caption.ilike.%${q}%,place.ilike.%${q}%,memory_date.ilike.%${q}%`)
        .limit(30)

      setResults((data ?? []) as SearchResult[])
      setLoading(false)

      // Fetch signed URLs for results that don't have one
      const missing = (data ?? []).filter((m: any) => m.thumb_url && !signedUrls[m.id] && !localUrls[m.id])
      const fetched: Record<string, string> = {}
      await Promise.all(missing.map(async (m: any) => {
        const url = await onNeedSignedUrl(m.id, m.thumb_url)
        if (url) fetched[m.id] = url
      }))
      if (Object.keys(fetched).length > 0) setLocalUrls(prev => ({ ...prev, ...fetched }))
    }, 300)
  }, [query])

  function getUrl(id: string) { return signedUrls[id] ?? localUrls[id] ?? null }

  function handleSelect(result: SearchResult) {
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
          placeholder="Caption, place or date…"
          className="input-field"
          aria-label="Search memories"
        />

        {loading && (
          <p className="font-nunito text-sm text-ink/40 text-center py-4">Searching…</p>
        )}

        {!loading && query && results.length === 0 && (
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
                      {r.place && <span className="font-nunito text-xs text-ink/50">📍 {r.place}</span>}
                      {r.memory_date && (
                        <span className="font-nunito text-xs text-ink/50">
                          📅 {new Date(r.memory_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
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

        {!query && (
          <p className="font-nunito text-sm text-ink/30 text-center py-6">
            Type to search by caption, place or date.
          </p>
        )}
      </div>
    </Modal>
  )
}
