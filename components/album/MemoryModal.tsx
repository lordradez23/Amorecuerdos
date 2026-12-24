'use client'

import { useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import Field from '@/components/ui/Field'
import { createClient } from '@/lib/supabase/client'
import type { Memory, Note } from '@/lib/album/types'

interface Profile { id: string; display_name: string }

interface Props {
  memory: Memory
  notes: Note[]
  memberA: Profile | null
  memberB: Profile | null
  currentUserId: string
  signedUrl: string | null
  open: boolean
  onClose: () => void
  onUpdated: (m: Partial<Memory>) => void
  onNoteSaved: (note: Note) => void
  onDeleted: () => void
}

export default function MemoryModal({
  memory, notes, memberA, memberB, currentUserId,
  signedUrl, open, onClose, onUpdated, onNoteSaved, onDeleted,
}: Props) {
  const supabase = createClient()
  const [editing, setEditing] = useState(false)
  const [caption, setCaption] = useState(memory.caption ?? '')
  const [story, setStory] = useState(memory.story ?? '')
  const [date, setDate] = useState(memory.memory_date ?? '')
  const [place, setPlace] = useState(memory.place ?? '')
  const [saving, setSaving] = useState(false)
  const [myNote, setMyNote] = useState(notes.find(n => n.author_id === currentUserId)?.note ?? '')
  const [savingNote, setSavingNote] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const [fullUrl, setFullUrl] = useState<string | null>(null)

  // Pages only load thumbnails, so fetch the full photo or video on opening
  useEffect(() => {
    if (!memory.media_url) return
    let current = true
    fetch(`/api/signed-url?bucket=originals&path=${encodeURIComponent(memory.media_url)}`)
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(({ url }) => { if (current) setFullUrl(url) })
      .catch(() => { if (current) setError('Could not load the full-size version.') })
    return () => { current = false }
  }, [memory.media_url])

  const isVideo = memory.media_type === 'video'
  const mediaUrl = fullUrl ?? (isVideo ? null : signedUrl)

  function authorName(authorId: string) {
    if (memberA?.id === authorId) return memberA.display_name
    if (memberB?.id === authorId) return memberB.display_name
    return 'Unknown'
  }

  async function saveMemory() {
    setSaving(true)
    const update = { caption: caption || null, story: story || null, memory_date: date || null, place: place || null }
    setError('')
    const { error } = await supabase.from('memories').update(update).eq('id', memory.id)
    setSaving(false)
    if (error) { setError(error.message); return }
    onUpdated(update)
    setEditing(false)
  }

  async function saveNote() {
    setSavingNote(true)
    setError('')
    const { data, error } = await supabase
      .from('memory_notes')
      .upsert(
        { memory_id: memory.id, author_id: currentUserId, note: myNote, updated_at: new Date().toISOString() },
        { onConflict: 'memory_id,author_id' }
      )
      .select('id, author_id, note, memory_id')
      .single()
    setSavingNote(false)
    if (error) { setError(error.message); return }
    onNoteSaved(data)
  }

  async function softDelete() {
    const { error } = await supabase.from('memories').update({ deleted_at: new Date().toISOString() }).eq('id', memory.id)
    if (error) { setError(error.message); return }
    onDeleted()
    onClose()
  }

  const partnerNote = notes.find(n => n.author_id !== currentUserId)

  return (
    <Modal open={open} onClose={onClose} title={isVideo ? 'Video' : 'Photo'} size="lg">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Media */}
        {mediaUrl && (
          <div className="rounded-xl overflow-hidden bg-fold/20 flex items-center justify-center self-start">
            {isVideo ? (
              <video src={mediaUrl} controls playsInline className="max-h-[45dvh] md:max-h-[65dvh] w-full object-contain" />
            ) : (
              <img src={mediaUrl} alt={memory.caption ?? 'Memory'} className="max-h-[45dvh] md:max-h-[65dvh] w-full object-contain" />
            )}
          </div>
        )}

        <div className={`flex flex-col gap-5 min-w-0 ${mediaUrl ? '' : 'md:col-span-2'}`}>
        {error && <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>}

        {/* View mode */}
        {!editing ? (
          <div className="flex flex-col gap-3">
            {memory.caption && (
              <p className="font-caveat text-xl text-ink">{memory.caption}</p>
            )}
            {memory.story && (
              <p className="font-newsreader text-base text-ink/80 leading-relaxed">{memory.story}</p>
            )}
            <div className="flex gap-4 flex-wrap">
              {memory.memory_date && (
                <span className="font-nunito text-sm text-ink/70">
                  📅 {new Date(memory.memory_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              )}
              {memory.place && (
                <span className="font-nunito text-sm text-ink/70">📍 {memory.place}</span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Field id="caption" label="Caption" value={caption} onChange={setCaption} placeholder="A short caption…" />
            <Field id="story" label="Story" value={story} onChange={setStory} placeholder="Tell the story…" multiline rows={4} />
            <Field id="date" label="Date" value={date} onChange={setDate} type="date" />
            <Field id="place" label="Place" value={place} onChange={setPlace} placeholder="Where was this?" />
            <div className="flex gap-2 pt-1">
              <button onClick={() => setEditing(false)} className="btn-ghost flex-1">Cancel</button>
              <button onClick={saveMemory} disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        )}

        {/* Notes section */}
        <div className="border-t border-fold/60 pt-4 flex flex-col gap-3">
          <p className="font-nunito text-sm text-ink/70 font-semibold">Notes</p>

          {/* Partner's note (read-only) */}
          {partnerNote && (
            <div className="bg-blush/20 rounded-xl p-3">
              <p className="font-nunito text-xs text-plum font-semibold mb-1">{authorName(partnerNote.author_id)}</p>
              <p className="font-newsreader text-sm text-ink">{partnerNote.note}</p>
            </div>
          )}

          {/* My note */}
          <div className="flex flex-col gap-2">
            <p className="font-nunito text-xs text-ink/50">Your note</p>
            <textarea
              value={myNote}
              onChange={e => setMyNote(e.target.value)}
              rows={2}
              placeholder="Add a personal note…"
              className="input-field resize-none text-sm"
            />
            <button onClick={saveNote} disabled={savingNote || !myNote} className="btn-primary text-sm self-end px-4 py-2">
              {savingNote ? 'Saving…' : 'Save note'}
            </button>
          </div>
        </div>

        {/* Actions */}
        {!editing && (
          <div className="flex justify-between items-center border-t border-fold/60 pt-4">
            {!confirmDelete ? (
              <>
                <button onClick={() => setConfirmDelete(true)} className="font-nunito text-sm text-red-700 hover:underline py-2">
                  Move to bin
                </button>
                <button onClick={() => setEditing(true)} className="btn-primary text-sm px-4 py-2">Edit</button>
              </>
            ) : (
              <div className="flex items-center gap-3 w-full">
                <p className="font-nunito text-sm text-ink/60 flex-1">Move this memory to the bin?</p>
                <button onClick={() => setConfirmDelete(false)} className="btn-ghost text-sm px-3 py-1.5">Cancel</button>
                <button onClick={softDelete} className="font-nunito text-sm font-semibold text-red-500 hover:text-red-700">Delete</button>
              </div>
            )}
          </div>
        )}
        </div>
      </div>
    </Modal>
  )
}
