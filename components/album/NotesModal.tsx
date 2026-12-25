'use client'

import { useEffect, useRef, useState } from 'react'
import Modal from '@/components/ui/Modal'
import { notifyNote } from '@/components/pwa/push'
import { createClient } from '@/lib/supabase/client'
import { formatDate } from '@/lib/utils/formatDate'
import type { Note } from '@/lib/album/types'

/** The little conversation under a photo */
export default function NotesModal({ memoryId, notes, partnerName, currentUserId, onClose, onSaved, onDeleted }: {
  memoryId: string
  /** Oldest first */
  notes: Note[]
  partnerName: string
  currentUserId: string
  onClose: () => void
  onSaved: (note: Note) => void
  onDeleted: (noteId: string) => void
}) {
  const supabase = createClient()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [notes.length])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const note = text.trim()
    if (!note || busy) return
    setBusy(true)
    setError('')
    const { data, error } = await supabase
      .from('memory_notes')
      .insert({ memory_id: memoryId, author_id: currentUserId, note })
      .select('id, author_id, note, memory_id, created_at')
      .single()
    setBusy(false)
    if (error) { setError('Your note wasn’t sent. Please try again.'); return }
    setText('')
    onSaved(data)
    notifyNote(data.id).catch(() => {})
  }

  async function remove(id: string) {
    setError('')
    const { error } = await supabase.from('memory_notes').delete().eq('id', id)
    if (error) { setError('Could not delete that note.'); return }
    onDeleted(id)
  }

  return (
    <Modal open onClose={onClose} title="Notes" size="sm">
      <div className="flex flex-col gap-4">
        {notes.length === 0 && (
          <p className="font-newsreader text-lg text-ink/60 italic text-center py-4">No notes yet. Leave the first one.</p>
        )}
        <ul className="flex flex-col gap-3">
          {notes.map(n => {
            const mine = n.author_id === currentUserId
            return (
              <li key={n.id} className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mine ? 'self-end bg-plum/10' : 'self-start bg-fold/40'}`}>
                <p className="font-newsreader text-base text-ink whitespace-pre-wrap break-words">{n.note}</p>
                <p className="font-nunito text-xs text-ink/70 mt-1">
                  {mine ? 'You' : partnerName} · {formatDate(n.created_at)}
                  {mine && <button onClick={() => remove(n.id)} className="ml-2 py-1 underline hover:text-red-700">Delete</button>}
                </p>
              </li>
            )
          })}
        </ul>
        {error && <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>}
        <form onSubmit={send} className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            rows={2}
            maxLength={1000}
            aria-label="Your note"
            placeholder={notes.length > 0 ? 'Write a reply…' : 'Write a little note…'}
            className="input-field resize-none"
          />
          <button type="submit" disabled={busy || !text.trim()} className="btn-primary !px-4 h-11">{busy ? 'Sending…' : 'Send'}</button>
        </form>
        <div ref={end} />
      </div>
    </Modal>
  )
}
