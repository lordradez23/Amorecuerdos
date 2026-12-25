'use client'

import { useState, useEffect, useRef } from 'react'
import { validateFile, validationErrorMessage, ACCEPTED_IMAGE_TYPES } from '@/lib/utils/fileValidation'
import { compressImage, makeThumbnail, makeVideoThumbnail } from '@/lib/utils/imageCompression'
import { createClient } from '@/lib/supabase/client'
import { deleteFiles } from '@/lib/album/bin'
import { takenDate } from '@/lib/utils/takenDate'
import { notifyPartner } from '@/components/pwa/push'
import type { Memory, SlotRef } from '@/lib/album/types'

export type UploadStatus = 'idle' | 'compressing' | 'uploading' | 'done' | 'error' | 'retrying'

export interface UploadItem {
  id: string          // memoryId (pre-generated)
  file: File
  pageId: string
  slot: number
  status: UploadStatus
  progress: number    // 0-100
  error: string | null
  originalPath: string | null
  thumbPath: string | null
  memoryDate: string | null
  previewUrl: string | null
}

interface UseUploaderOptions {
  albumId: string
  reserveSlots: (count: number) => Promise<SlotRef[]>
  onComplete: (item: UploadItem) => void
  onAllDone: () => void
}

export function useUploader({ albumId, reserveSlots, onComplete, onAllDone }: UseUploaderOptions) {
  const [items, setItems] = useState<UploadItem[]>([])
  const abortRefs = useRef<Map<string, AbortController>>(new Map())
  // Files not yet in the album: waiting, uploading or failed
  const unfinished = useRef<Set<string>>(new Set())
  const mounted = useRef(true)
  const supabase = createClient()

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  function updateItem(id: string, patch: Partial<UploadItem>) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i))
  }

  async function upload(files: File[], onErrors: (errors: string[]) => void) {
    const validationErrors: string[] = []

    const validFiles = files.filter(f => {
      const err = validateFile(f)
      if (err) { validationErrors.push(validationErrorMessage(err)); return false }
      return true
    })

    if (validationErrors.length > 0) onErrors(validationErrors)
    if (validFiles.length === 0) return

    let spots: SlotRef[]
    try {
      spots = await reserveSlots(validFiles.length)
    } catch (err) {
      onErrors([...validationErrors, err instanceof Error ? err.message : 'Upload failed.'])
      return
    }

    // Show them all immediately, in place of any earlier batch
    const newItems: UploadItem[] = validFiles.map((f, i) => ({
      id: crypto.randomUUID(),
      file: f,
      ...spots[i],
      status: 'idle' as UploadStatus,
      progress: 0,
      error: null,
      originalPath: null,
      thumbPath: null,
      memoryDate: null,
      previewUrl: URL.createObjectURL(f),
    }))

    unfinished.current = new Set(newItems.map(i => i.id))
    setItems(newItems)

    // Process each file
    let added = 0
    for (const item of newItems) {
      // Cancelled while it was waiting
      if (unfinished.current.has(item.id) && await processFile(item)) added++
    }
    tellPartner(added)
    if (validationErrors.length === 0) finishIfDone()
  }

  function tellPartner(added: number) {
    if (added > 0) notifyPartner(added).catch(() => {})
  }

  function finishIfDone() {
    if (mounted.current && unfinished.current.size === 0) onAllDone()
  }

  /** Whether the file ended up in the album */
  async function processFile(item: UploadItem, isRetry = false): Promise<boolean> {
    const { id, file, pageId, slot } = item
    const isImage = ACCEPTED_IMAGE_TYPES.includes(file.type)

    const abort = new AbortController()
    abortRefs.current.set(id, abort)
    updateItem(id, { status: isRetry ? 'retrying' : 'compressing', progress: 0, error: null })

    // Insert memory row first to get the ID
    const { data: memory, error: memErr } = await supabase
      .from('memories')
      .insert({ page_id: pageId, slot, media_type: isImage ? 'photo' : 'video' })
      .select('id')
      .single()

    if (memErr || !memory) {
      updateItem(id, { status: 'error', error: 'Could not create memory record.' })
      return false
    }

    const memoryId = memory.id

    try {
      let originalBlob: Blob = file
      let thumbBlob: Blob | null = null
      const memoryDate = await takenDate(file)

      if (isImage) {
        updateItem(id, { status: 'compressing', progress: 10 })
        ;[originalBlob, thumbBlob] = await Promise.all([
          compressImage(file),
          makeThumbnail(file),
        ])
      } else {
        thumbBlob = await makeVideoThumbnail(file)
      }

      updateItem(id, { status: 'uploading', progress: 20 })

      // Upload original
      let originalPath: string
      if (isImage) {
        const origForm = new FormData()
        origForm.append('file', new File([originalBlob], file.name, { type: 'image/jpeg' }))
        origForm.append('albumId', albumId)
        origForm.append('memoryId', memoryId)
        origForm.append('kind', 'original')

        const origRes = await fetch('/api/upload', { method: 'POST', body: origForm, signal: abort.signal })
        if (!origRes.ok) throw new Error((await origRes.json()).error ?? 'Upload failed')
        originalPath = (await origRes.json()).path
      } else {
        // Straight to storage: Vercel rejects request bodies over 4.5 MB
        originalPath = `${albumId}/${memoryId}/original.${videoExtension(file.type)}`
        const { error } = await supabase.storage
          .from('originals')
          .upload(originalPath, file, { contentType: file.type })
        if (error) throw error
        if (abort.signal.aborted) throw new DOMException('Cancelled', 'AbortError')
      }

      updateItem(id, { progress: 65 })

      // Upload thumb (a video has none if the browser couldn't decode it)
      let thumbPath: string | null = null
      if (thumbBlob) {
        const thumbForm = new FormData()
        thumbForm.append('file', new File([thumbBlob], file.name, { type: 'image/jpeg' }))
        thumbForm.append('albumId', albumId)
        thumbForm.append('memoryId', memoryId)
        thumbForm.append('kind', 'thumb')

        const thumbRes = await fetch('/api/upload', { method: 'POST', body: thumbForm, signal: abort.signal })
        if (!thumbRes.ok) throw new Error((await thumbRes.json()).error ?? 'Thumb upload failed')
        const { path } = await thumbRes.json()
        thumbPath = path
      }

      updateItem(id, { progress: 90 })

      // Update memory row with paths
      const { error: updateError } = await supabase.from('memories').update({
        media_url: originalPath,
        thumb_url: thumbPath,
        memory_date: memoryDate,
        tilt: parseFloat((Math.random() * 6 - 3).toFixed(2)),
      }).eq('id', memoryId)
      if (updateError) throw updateError

      unfinished.current.delete(id)
      updateItem(id, { status: 'done', progress: 100, originalPath, thumbPath })
      onComplete({ ...item, id: memoryId, status: 'done', originalPath, thumbPath, memoryDate })
      return true
    } catch (err: any) {
      // Don't leave files or an empty memory behind; a retry creates a new one
      const folder = `${albumId}/${memoryId}`
      await deleteFiles(supabase, {
        originals: [`${folder}/original.${isImage ? 'jpg' : videoExtension(file.type)}`],
        thumbs: [`${folder}/thumb.jpg`],
      }).catch(() => {})
      await supabase.from('memories').delete().eq('id', memoryId)
      if (err.name === 'AbortError') return false
      updateItem(id, { status: 'error', error: err.message ?? 'Upload failed. Tap to retry.' })
      return false
    } finally {
      abortRefs.current.delete(id)
    }
  }

  async function retry(id: string) {
    const item = items.find(i => i.id === id)
    if (!item) return
    if (await processFile(item, true)) tellPartner(1)
    finishIfDone()
  }

  function cancel(id: string) {
    abortRefs.current.get(id)?.abort()
    unfinished.current.delete(id)
    setItems(prev => prev.filter(i => i.id !== id))
  }

  function clear() {
    items.forEach(i => {
      if (i.previewUrl) URL.revokeObjectURL(i.previewUrl)
    })
    setItems([])
  }

  return { items, upload, retry, cancel, clear }
}

/** The album entry for a finished upload */
export function toMemory(item: UploadItem): Memory {
  return {
    id: item.id,
    page_id: item.pageId,
    slot: item.slot,
    caption: null, story: null, memory_date: item.memoryDate, place: null,
    media_url: item.originalPath,
    thumb_url: item.thumbPath,
    media_type: item.file.type.startsWith('video/') ? 'video' : 'photo',
    tilt: parseFloat((Math.random() * 6 - 3).toFixed(2)),
    deleted_at: null,
    created_at: new Date().toISOString(),
  }
}

function videoExtension(mimeType: string): string {
  if (mimeType === 'video/quicktime') return 'mov'
  if (mimeType === 'video/webm') return 'webm'
  return 'mp4'
}
