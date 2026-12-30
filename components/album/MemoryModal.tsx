'use client'

import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import Icon, { DATE_ICON, PLACE_ICON } from '@/components/ui/Icon'
import Field from '@/components/ui/Field'
import { createClient } from '@/lib/supabase/client'
import { formatDate } from '@/lib/utils/formatDate'
import type { Memory } from '@/lib/album/types'

interface Props {
  memory: Memory
  open: boolean
  onClose: () => void
  onUpdated: (m: Partial<Memory>) => void
  onDeleted: () => void
}

export default function MemoryModal({
  memory, open, onClose, onUpdated, onDeleted,
}: Props) {
  const supabase = createClient()
  const [editing, setEditing] = useState(false)
  const [caption, setCaption] = useState(memory.caption ?? '')
  const [story, setStory] = useState(memory.story ?? '')
  const [date, setDate] = useState(memory.memory_date ?? '')
  const [place, setPlace] = useState(memory.place ?? '')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  const empty = !memory.caption && !memory.story && !memory.memory_date && !memory.place

  function cancelEdit() {
    setCaption(memory.caption ?? '')
    setStory(memory.story ?? '')
    setDate(memory.memory_date ?? '')
    setPlace(memory.place ?? '')
    setError('')
    setEditing(false)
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

  async function softDelete() {
    const { error } = await supabase.from('memories').update({ deleted_at: new Date().toISOString() }).eq('id', memory.id)
    if (error) { setError(error.message); return }
    onDeleted()
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Details" size="md">
        <div className="flex flex-col gap-5 min-w-0">
        {error && <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>}

        {/* View mode */}
        {!editing ? (
          <div className="flex flex-col gap-3">
            {empty && <p className="font-newsreader text-lg text-ink/70">Nothing written about this one yet.</p>}
            {memory.caption && (
              <p className="font-caveat text-xl text-ink">{memory.caption}</p>
            )}
            {memory.story && (
              <p className="font-newsreader text-base text-ink/80 leading-relaxed whitespace-pre-wrap break-words">{memory.story}</p>
            )}
            <div className="flex gap-4 flex-wrap">
              {memory.memory_date && (
                <span className="flex items-center gap-1.5 font-nunito text-sm text-ink/70">
                  <Icon d={DATE_ICON} className="w-4 h-4" />{formatDate(memory.memory_date)}
                </span>
              )}
              {memory.place && (
                <span className="flex items-center gap-1.5 font-nunito text-sm text-ink/70"><Icon d={PLACE_ICON} className="w-4 h-4" />{memory.place}</span>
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
              <button onClick={cancelEdit} className="btn-ghost flex-1">Cancel</button>
              <button onClick={saveMemory} disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        )}

        {/* Actions */}
        {!editing && (
          <div className="flex justify-between items-center border-t border-fold/60 pt-4">
            {!confirmDelete ? (
              <>
                <button onClick={() => setConfirmDelete(true)} className="font-nunito text-sm text-red-700 hover:underline h-11">
                  Move to bin
                </button>
                <button onClick={() => setEditing(true)} className="btn-primary text-sm px-4 h-11">{empty ? 'Add details' : 'Edit'}</button>
              </>
            ) : (
              <div className="flex items-center gap-3 w-full">
                <p className="font-nunito text-sm text-ink/60 flex-1">Move this memory to the bin? You can restore it for 30 days.</p>
                <button onClick={() => setConfirmDelete(false)} className="btn-ghost text-sm px-3 h-11">Cancel</button>
                <button onClick={softDelete} className="font-nunito text-sm font-semibold text-red-700 hover:underline h-11 px-2">Move</button>
              </div>
            )}
          </div>
        )}
        </div>
    </Modal>
  )
}
