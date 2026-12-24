'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Modal from '@/components/ui/Modal'
import { daysLeft, deleteForever, loadBin, restoreItem, type BinItem } from '@/lib/album/bin'

interface Props {
  albumId: string
  open: boolean
  onClose: () => void
  onRestored: () => void
}

export default function BinModal({ albumId, open, onClose, onRestored }: Props) {
  const supabase = createClient()
  const [items, setItems] = useState<BinItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [thumbUrls, setThumbUrls] = useState<Record<string, string>>({})
  const [acting, setActing] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setError('')
    setConfirming(null)
    refresh().catch(() => setError('Could not load the bin.')).finally(() => setLoading(false))
  }, [open, albumId])

  async function refresh() {
    const binItems = await loadBin(supabase, albumId)
    setItems(binItems)

    // Pictures can follow later
    Promise.all(binItems.filter(i => i.thumb).map(async i => {
      const res = await fetch(`/api/signed-url?bucket=thumbs&path=${encodeURIComponent(i.thumb!)}`)
      return res.ok ? [i.id, (await res.json()).url] : null
    }))
      .then(urls => setThumbUrls(Object.fromEntries(urls.filter(u => u !== null))))
      .catch(() => {})
  }

  async function act(item: BinItem, action: typeof restoreItem, failed: string) {
    setActing(item.id)
    setError('')
    try {
      await action(supabase, item)
      // Restoring a page or chapter can bring its own deleted photos into the list
      await refresh()
      if (action === restoreItem) onRestored()
    } catch {
      setError(failed)
    }
    setConfirming(null)
    setActing(null)
  }

  return (
    <Modal open={open} onClose={onClose} title="Bin" size="md">
      <div className="flex flex-col gap-3">
        <p className="font-nunito text-sm text-ink/50">
          Items are permanently deleted after 30 days.
        </p>

        {error && <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>}

        {loading && <p className="font-nunito text-sm text-ink/40 text-center py-8">Loading…</p>}

        {!loading && !error && items.length === 0 && (
          <div className="text-center py-10 flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-fold/30 flex items-center justify-center">
              <svg className="w-6 h-6 text-ink/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
              </svg>
            </div>
            <p className="font-newsreader text-lg text-ink/50 italic">The bin is empty.</p>
          </div>
        )}

        {items.map(item => (
          <div key={item.id} className="flex items-center gap-3 p-3 rounded-xl border border-fold/60 bg-white">
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-fold/30 flex-shrink-0">
              {thumbUrls[item.id] ? (
                <img src={thumbUrls[item.id]} alt="" className="w-full h-full object-cover opacity-60" />
              ) : (
                <div className="w-full h-full bg-fold/30" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="font-caveat text-base text-ink/70 truncate">
                {item.label ?? <span className="font-nunito text-sm italic text-ink/30">No caption</span>}
              </p>
              <p className="font-nunito text-xs text-ink/40">
                {item.kind !== 'photo' && `${item.kind === 'page' ? 'Page' : 'Chapter'}, ${count(item.photoCount, 'item')} · `}
                {count(daysLeft(item), 'day')} left
              </p>
            </div>

            <div className="flex flex-shrink-0">
              <button
                onClick={() => confirming === item.id ? setConfirming(null) : act(item, restoreItem, 'Could not restore this. Please try again.')}
                disabled={acting === item.id}
                className="h-10 px-2 font-nunito text-sm text-plum hover:text-plum/70 font-semibold disabled:opacity-40"
              >
                {confirming === item.id ? 'Cancel' : 'Restore'}
              </button>
              <button
                onClick={() => confirming === item.id ? act(item, deleteForever, 'Could not delete this. Please try again.') : setConfirming(item.id)}
                disabled={acting === item.id}
                className="h-10 px-2 font-nunito text-sm text-red-700 hover:underline disabled:opacity-40"
              >
                {confirming === item.id ? 'Delete forever' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )
}

function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
