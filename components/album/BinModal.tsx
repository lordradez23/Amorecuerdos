'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Modal from '@/components/ui/Modal'

interface BinMemory {
  id: string
  caption: string | null
  deleted_at: string
  thumb_url: string | null
  page_id: string
}

interface Props {
  albumId: string
  open: boolean
  onClose: () => void
  onRestored: (memoryId: string) => void
}

export default function BinModal({ albumId, open, onClose, onRestored }: Props) {
  const supabase = createClient()
  const [items, setItems] = useState<BinMemory[]>([])
  const [loading, setLoading] = useState(false)
  const [thumbUrls, setThumbUrls] = useState<Record<string, string>>({})
  const [acting, setActing] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    supabase
      .from('memories')
      .select('id, caption, deleted_at, thumb_url, page_id, pages!inner(chapter_id, chapters!inner(album_id))')
      .not('deleted_at', 'is', null)
      .gt('deleted_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
      .eq('pages.chapters.album_id', albumId)
      .order('deleted_at', { ascending: false })
      .then(async ({ data }) => {
        const binItems = (data ?? []) as BinMemory[]
        setItems(binItems)
        setLoading(false)

        // Fetch thumb URLs
        const urls: Record<string, string> = {}
        await Promise.all(
          binItems.filter(i => i.thumb_url).map(async i => {
            const res = await fetch(`/api/signed-url?bucket=thumbs&path=${encodeURIComponent(i.thumb_url!)}`)
            if (res.ok) { const { url } = await res.json(); urls[i.id] = url }
          })
        )
        setThumbUrls(urls)
      })
  }, [open, albumId])

  async function restore(id: string) {
    setActing(id)
    await supabase.from('memories').update({ deleted_at: null }).eq('id', id)
    setItems(prev => prev.filter(i => i.id !== id))
    onRestored(id)
    setActing(null)
  }

  async function permanentDelete(id: string) {
    setActing(id)
    await supabase.from('memories').delete().eq('id', id)
    setItems(prev => prev.filter(i => i.id !== id))
    setActing(null)
  }

  function daysLeft(deletedAt: string) {
    const diff = 30 - Math.floor((Date.now() - new Date(deletedAt).getTime()) / (1000 * 60 * 60 * 24))
    return Math.max(0, diff)
  }

  return (
    <Modal open={open} onClose={onClose} title="Bin" size="md">
      <div className="flex flex-col gap-3">
        <p className="font-nunito text-sm text-ink/50">
          Items are permanently deleted after 30 days.
        </p>

        {loading && <p className="font-nunito text-sm text-ink/40 text-center py-8">Loading…</p>}

        {!loading && items.length === 0 && (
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
                <img src={thumbUrls[item.id]} alt={item.caption ?? ''} className="w-full h-full object-cover opacity-60" />
              ) : (
                <div className="w-full h-full bg-fold/30" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="font-caveat text-base text-ink/70 truncate">
                {item.caption ?? <span className="font-nunito text-sm italic text-ink/30">No caption</span>}
              </p>
              <p className="font-nunito text-xs text-ink/40">
                {daysLeft(item.deleted_at)} {daysLeft(item.deleted_at) === 1 ? 'day' : 'days'} left
              </p>
            </div>

            <div className="flex flex-shrink-0">
              <button
                onClick={() => restore(item.id)}
                disabled={acting === item.id}
                className="h-10 px-2 font-nunito text-sm text-plum hover:text-plum/70 font-semibold disabled:opacity-40"
              >
                Restore
              </button>
              <button
                onClick={() => permanentDelete(item.id)}
                disabled={acting === item.id}
                className="h-10 px-2 font-nunito text-sm text-red-700 hover:underline disabled:opacity-40"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )
}
