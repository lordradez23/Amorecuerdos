'use client'

import { useState, useCallback, useRef } from 'react'
import { validateFile, validationErrorMessage, ACCEPTED_IMAGE_TYPES } from '@/lib/utils/fileValidation'
import { compressImage, makeThumbnail } from '@/lib/utils/imageCompression'
import { createClient } from '@/lib/supabase/client'

export type UploadStatus = 'idle' | 'compressing' | 'uploading' | 'done' | 'error' | 'retrying'

export interface UploadItem {
  id: string          // memoryId (pre-generated)
  file: File
  status: UploadStatus
  progress: number    // 0-100
  error: string | null
  originalPath: string | null
  thumbPath: string | null
  previewUrl: string | null
}

interface UseUploaderOptions {
  albumId: string
  pageId: string
  slot: number
  onComplete: (item: UploadItem) => void
}

export function useUploader({ albumId, pageId, slot, onComplete }: UseUploaderOptions) {
  const [items, setItems] = useState<UploadItem[]>([])
  const abortRefs = useRef<Map<string, AbortController>>(new Map())
  const supabase = createClient()

  function updateItem(id: string, patch: Partial<UploadItem>) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i))
  }

  const upload = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files)
    const validationErrors: string[] = []

    const validFiles = fileArray.filter(f => {
      const err = validateFile(f)
      if (err) { validationErrors.push(validationErrorMessage(err)); return false }
      return true
    })

    // Add items to state immediately so UI shows them
    const newItems: UploadItem[] = validFiles.map(f => ({
      id: crypto.randomUUID(),
      file: f,
      status: 'idle' as UploadStatus,
      progress: 0,
      error: null,
      originalPath: null,
      thumbPath: null,
      previewUrl: URL.createObjectURL(f),
    }))

    setItems(prev => [...prev, ...newItems])

    // Process each file
    for (const item of newItems) {
      await processFile(item, albumId, pageId, slot)
    }

    return validationErrors
  }, [albumId, pageId, slot])

  async function processFile(item: UploadItem, albumId: string, pageId: string, slot: number, isRetry = false) {
    const { id, file } = item
    const isImage = ACCEPTED_IMAGE_TYPES.includes(file.type)

    updateItem(id, { status: isRetry ? 'retrying' : 'compressing', progress: 0, error: null })

    // Insert memory row first to get the ID
    const { data: memory, error: memErr } = await supabase
      .from('memories')
      .insert({ page_id: pageId, slot, media_type: isImage ? 'photo' : 'video' })
      .select('id')
      .single()

    if (memErr || !memory) {
      updateItem(id, { status: 'error', error: 'Could not create memory record.' })
      return
    }

    const memoryId = memory.id
    const abort = new AbortController()
    abortRefs.current.set(id, abort)

    try {
      let originalBlob: Blob = file
      let thumbBlob: Blob | null = null

      if (isImage) {
        updateItem(id, { status: 'compressing', progress: 10 })
        ;[originalBlob, thumbBlob] = await Promise.all([
          compressImage(file),
          makeThumbnail(file),
        ])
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

      // Upload thumb (images only)
      let thumbPath: string | null = null
      if (isImage && thumbBlob) {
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
        tilt: parseFloat((Math.random() * 6 - 3).toFixed(2)),
      }).eq('id', memoryId)
      if (updateError) throw updateError

      updateItem(id, { status: 'done', progress: 100, originalPath, thumbPath })
      onComplete({ ...item, id: memoryId, status: 'done', originalPath, thumbPath })
    } catch (err: any) {
      // Don't leave an empty memory in the slot; a retry creates a new one
      await supabase.from('memories').delete().eq('id', memoryId)
      if (err.name === 'AbortError') return
      updateItem(id, { status: 'error', error: err.message ?? 'Upload failed. Tap to retry.' })
    } finally {
      abortRefs.current.delete(id)
    }
  }

  function retry(id: string) {
    const item = items.find(i => i.id === id)
    if (!item) return
    processFile(item, albumId, pageId, slot, true)
  }

  function cancel(id: string) {
    abortRefs.current.get(id)?.abort()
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

function videoExtension(mimeType: string): string {
  if (mimeType === 'video/quicktime') return 'mov'
  if (mimeType === 'video/webm') return 'webm'
  return 'mp4'
}
