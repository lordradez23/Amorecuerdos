'use client'

import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import Uploader from '@/components/upload/Uploader'
import type { UploadItem } from '@/components/upload/useUploader'
import type { Chapter, SlotRef } from '@/lib/album/types'

const NEW = 'new'

interface Props {
  albumId: string
  files: File[]
  chapters: Chapter[]
  onReserveSlots: (chapter: { id: string } | { title: string }, count: number) => Promise<SlotRef[]>
  onComplete: (item: UploadItem) => void
  onAllDone: () => void
  onClose: () => void
}

/** Asks where photos shared from the phone's gallery should go, then adds them */
export default function ShareModal({ albumId, files, chapters, onReserveSlots, onComplete, onAllDone, onClose }: Props) {
  const [choice, setChoice] = useState(chapters.at(-1)?.id ?? NEW)
  const [title, setTitle] = useState('')
  const [adding, setAdding] = useState(false)
  const ready = choice !== NEW || title.trim() !== ''

  return (
    <Modal open onClose={onClose} title={`Add ${files.length === 1 ? '1 item' : `${files.length} items`}`} size="sm">
      {adding ? (
        <Uploader
          albumId={albumId}
          files={files}
          reserveSlots={count => onReserveSlots(choice === NEW ? { title: title.trim() } : { id: choice }, count)}
          onComplete={onComplete}
          onAllDone={onAllDone}
        />
      ) : (
        <form className="flex flex-col gap-4" onSubmit={e => { e.preventDefault(); if (ready) setAdding(true) }}>
          <fieldset className="flex flex-col gap-1">
            <legend className="font-nunito text-sm text-ink/70 mb-2">Which chapter?</legend>
            {[...chapters, { id: NEW, title: 'New chapter' }].map(c => (
              <label key={c.id} className="flex items-center gap-3 min-h-11 px-3 rounded-lg cursor-pointer font-nunito text-sm text-ink hover:bg-blush/20 has-[:checked]:bg-blush/30">
                <input type="radio" name="chapter" checked={choice === c.id} onChange={() => setChoice(c.id)} className="accent-plum w-4 h-4 flex-shrink-0" />
                <span className="truncate">{c.title}</span>
              </label>
            ))}
          </fieldset>
          {choice === NEW && (
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Chapter name" aria-label="Chapter name" className="input-field" />
          )}
          <button type="submit" disabled={!ready} className="btn-primary">Add to album</button>
        </form>
      )}
    </Modal>
  )
}
