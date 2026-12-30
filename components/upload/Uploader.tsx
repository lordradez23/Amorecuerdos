'use client'

import { useEffect, useRef, useState } from 'react'
import { useUploader } from './useUploader'
import { ACCEPTED_TYPES } from '@/lib/utils/fileValidation'
import type { UploadItem } from './useUploader'
import type { SlotRef } from '@/lib/album/types'

interface Props {
  albumId: string
  /** Already chosen, so start with these instead of asking */
  files?: File[]
  /** Finds places in the album for this many files */
  reserveSlots: (count: number) => Promise<SlotRef[]>
  onComplete: (item: UploadItem) => void
  /** Every file is in the album, so there's nothing left to show */
  onAllDone: () => void
}

export default function Uploader({ albumId, files, reserveSlots, onComplete, onAllDone }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const { items, upload, retry, cancel } = useUploader({ albumId, reserveSlots, onComplete, onAllDone })

  async function handleFiles(files: File[]) {
    if (files.length === 0) return
    setValidationErrors([])
    await upload(files, setValidationErrors)
  }

  const started = useRef(false)
  useEffect(() => {
    if (!files || started.current) return
    started.current = true
    handleFiles(files)
  }, [files])

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    handleFiles(Array.from(e.dataTransfer.files))
  }

  const hasActive = items.some(i => i.status !== 'done' && i.status !== 'error')

  return (
    <div className="flex flex-col gap-4">
      {/* Drop zone */}
      {!hasActive && !files && <div
        role="button"
        tabIndex={0}
        aria-label="Upload photos or videos"
        onClick={() => inputRef.current?.click()}
        onKeyDown={e => e.key === 'Enter' && inputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`
          border-2 border-dashed rounded-xl px-4 py-8 text-center cursor-pointer transition-colors
          ${dragOver ? 'border-plum bg-blush/20' : 'border-fold hover:border-plum/50 hover:bg-blush/10'}
        `}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_TYPES.join(',')}
          className="sr-only"
          onChange={e => { handleFiles(Array.from(e.target.files ?? [])); e.target.value = '' }}
          aria-hidden="true"
        />
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <svg className="w-8 h-8 text-plum/50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
          </svg>
          <p className="font-nunito text-sm text-ink/60">
            <span className="text-plum font-semibold">Choose photos or videos</span><span className="hidden sm:inline">, or drop them here</span>
          </p>
          <p className="font-nunito text-xs text-ink/60">JPEG, PNG, WebP, HEIC, MP4, MOV, WebM · max 50 MB each</p>
          <p className="font-nunito text-xs text-ink/60">Pick as many as you like. They fill this page first, then new pages at the end of the chapter.</p>
        </div>
      </div>}

      {/* Validation errors */}
      {validationErrors.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1">
          {validationErrors.map((err, i) => (
            <li key={i} className="font-nunito text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{err}</li>
          ))}
        </ul>
      )}

      {/* Upload items */}
      {items.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Upload queue">
          {items.map(item => (
            <UploadRow key={item.id} item={item} onRetry={() => retry(item.id)} onCancel={() => cancel(item.id)} />
          ))}
        </ul>
      )}
    </div>
  )
}

function UploadRow({ item, onRetry, onCancel }: { item: UploadItem; onRetry: () => void; onCancel: () => void }) {
  const isImage = item.file.type.startsWith('image/')

  return (
    <li className="flex items-center gap-3 bg-white rounded-xl border border-fold/60 p-3">
      {/* Preview */}
      <div className="w-12 h-12 rounded-lg overflow-hidden bg-fold/30 flex-shrink-0">
        {isImage && item.previewUrl ? (
          <img src={item.previewUrl} alt={item.file.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg className="w-5 h-5 text-ink/30" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9A2.25 2.25 0 0013.5 5.25h-9A2.25 2.25 0 002.25 7.5v9A2.25 2.25 0 004.5 18.75z" />
            </svg>
          </div>
        )}
      </div>

      {/* Info + progress */}
      <div className="flex-1 min-w-0">
        <p className="font-nunito text-sm text-ink truncate">{item.file.name}</p>
        <p className="font-nunito text-xs text-ink/70 mb-1">{statusLabel(item.status)}</p>

        {(item.status === 'uploading' || item.status === 'compressing' || item.status === 'retrying') && (
          <div className="h-1.5 bg-fold rounded-full overflow-hidden" role="progressbar" aria-valuenow={item.progress} aria-valuemin={0} aria-valuemax={100}>
            <div
              className="h-full bg-plum rounded-full transition-all duration-300"
              style={{ width: `${item.progress}%` }}
            />
          </div>
        )}

        {item.status === 'error' && (
          <p className="font-nunito text-xs text-red-700">{item.error}</p>
        )}
      </div>

      {/* Actions */}
      <div className="flex-shrink-0">
        {item.status === 'done' && (
          <svg className="w-5 h-5 text-sage" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-label="Done">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        )}
        {item.status === 'error' && (
          <button onClick={onRetry} className="h-11 px-3 font-nunito text-sm font-semibold text-plum hover:underline" aria-label="Retry upload">
            Retry
          </button>
        )}
        {(item.status === 'uploading' || item.status === 'compressing' || item.status === 'idle') && (
          <button onClick={onCancel} className="h-11 px-3 font-nunito text-sm text-ink/70 hover:text-red-700" aria-label="Cancel upload">
            Cancel
          </button>
        )}
      </div>
    </li>
  )
}

function statusLabel(status: UploadItem['status']): string {
  switch (status) {
    case 'compressing': return 'Compressing…'
    case 'uploading':   return 'Uploading…'
    case 'retrying':    return 'Retrying…'
    case 'done':        return 'Done'
    case 'error':       return 'Failed'
    default:            return 'Waiting…'
  }
}
