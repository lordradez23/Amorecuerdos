'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { CLOTH_COLOURS } from '@/lib/utils/clothColours'
import { ACCEPTED_IMAGE_TYPES, validateFile, validationErrorMessage } from '@/lib/utils/fileValidation'
import { compressImage } from '@/lib/utils/imageCompression'

interface Profile { id: string; display_name: string; avatar_url: string | null }
interface Album {
  id: string; title: string; cloth_colour: string
  cover_photo: string | null; member_a: string; member_b: string | null
}

interface Props {
  album: Album
  memberA: Profile | null
  memberB: Profile | null
  coverUrl: string | null
  onEnter: () => void
  partnerLabel: string | null
  onPartner: () => void
}

export default function AlbumCover({ album, memberA, memberB, coverUrl, onEnter, partnerLabel, onPartner }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(album.title)
  const [colour, setColour] = useState(album.cloth_colour)
  const [localCoverUrl, setLocalCoverUrl] = useState(coverUrl)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const nameA = memberA?.display_name ?? ''
  const nameB = memberB?.display_name ?? ''

  // Cloth texture overlay using repeating linear gradient
  const clothStyle = {
    backgroundColor: colour,
    backgroundImage: `
      repeating-linear-gradient(
        45deg,
        rgba(255,255,255,0.04) 0px,
        rgba(255,255,255,0.04) 1px,
        transparent 1px,
        transparent 8px
      ),
      repeating-linear-gradient(
        -45deg,
        rgba(0,0,0,0.03) 0px,
        rgba(0,0,0,0.03) 1px,
        transparent 1px,
        transparent 8px
      )
    `,
  }

  async function save() {
    setSaving(true)
    setError('')
    const { error } = await supabase.from('albums').update({ title, cloth_colour: colour }).eq('id', album.id)
    setSaving(false)
    if (error) { setError(error.message); return }
    setEditing(false)
    router.refresh()
  }

  function cancel() {
    setTitle(album.title)
    setColour(album.cloth_colour)
    setError('')
    setEditing(false)
  }

  async function handleCoverPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const invalid = validateFile(file)
    if (invalid) { setError(validationErrorMessage(invalid)); return }

    setUploading(true)
    setError('')
    try {
      const photo = await compressImage(file)
      const form = new FormData()
      form.append('file', new File([photo], 'cover.jpg', { type: 'image/jpeg' }))
      form.append('albumId', album.id)
      form.append('kind', 'cover')
      const res = await fetch('/api/upload', { method: 'POST', body: form })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)

      const { error } = await supabase.from('albums').update({ cover_photo: body.path }).eq('id', album.id)
      if (error) throw error
      setLocalCoverUrl(URL.createObjectURL(photo))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload the cover photo.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6" style={clothStyle}>
      <div className="w-full max-w-sm flex flex-col items-center gap-6 animate-fade-in">

        {/* Cover photo */}
        <div
          className="relative w-64 h-80 bg-white/20 rounded-sm overflow-hidden"
          style={{
            boxShadow: '0 0 0 8px rgba(255,255,255,0.9), 0 8px 32px rgba(0,0,0,0.3)',
            transform: 'rotate(-1deg)',
          }}
        >
          {localCoverUrl ? (
            <img src={localCoverUrl} alt="Album cover" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/60">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3 3h18M3 21h18" />
              </svg>
              <span className="font-nunito text-xs">Add cover photo</span>
            </div>
          )}

          {/* Photo corners */}
          {['top-1 left-1', 'top-1 right-1', 'bottom-1 left-1', 'bottom-1 right-1'].map(pos => (
            <div
              key={pos}
              className={`absolute ${pos} w-4 h-4`}
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.8) 50%, transparent 50%)',
                transform: pos.includes('right') ? (pos.includes('bottom') ? 'rotate(180deg)' : 'rotate(90deg)') : (pos.includes('bottom') ? 'rotate(270deg)' : 'rotate(0deg)'),
              }}
              aria-hidden="true"
            />
          ))}
        </div>

        {/* Title & names */}
        {editing ? (
          <div className="w-full flex flex-col gap-3 bg-white/10 backdrop-blur-sm rounded-2xl p-4">
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="input-field text-center font-newsreader text-lg"
              placeholder="Album title"
            />
            <div className="flex flex-wrap gap-2 justify-center">
              {CLOTH_COLOURS.map(c => (
                <button
                  key={c.value}
                  onClick={() => setColour(c.value)}
                  title={c.name}
                  className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: c.value,
                    borderColor: colour === c.value ? 'white' : 'transparent',
                    boxShadow: colour === c.value ? '0 0 0 1px rgba(0,0,0,0.2)' : 'none',
                  }}
                  aria-label={c.name}
                  aria-pressed={colour === c.value}
                />
              ))}
            </div>
            <div className="text-xs text-white/60 font-nunito text-center mb-1">Cover photo</div>
            <label className={`btn-ghost bg-white/10 text-white hover:bg-white/20 text-center cursor-pointer focus-within:ring-2 focus-within:ring-white ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
              {uploading ? 'Uploading…' : localCoverUrl ? 'Change photo' : 'Choose photo'}
              <input type="file" accept={ACCEPTED_IMAGE_TYPES.join(',')} onChange={handleCoverPicked} disabled={uploading} className="sr-only" />
            </label>
            {error && <p role="alert" className="font-nunito text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="flex gap-2 mt-1">
              <button onClick={cancel} className="flex-1 btn-ghost bg-white/10 text-white hover:bg-white/20">Cancel</button>
              <button onClick={save} disabled={saving} className="flex-1 btn-primary">{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        ) : (
          <div className="text-center flex flex-col gap-2">
            <h1 className="font-newsreader text-3xl text-white drop-shadow">{title}</h1>
            {nameA && nameB && (
              <p className="font-caveat text-xl text-white/80">{nameA} & {nameB}</p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="font-nunito text-sm text-white/60 hover:text-white transition-colors"
              aria-label="Edit cover"
            >
              Edit cover
            </button>
          )}
          <button
            onClick={onEnter}
            className="btn-primary bg-white/20 hover:bg-white/30 text-white border border-white/30 backdrop-blur-sm"
          >
            Open album →
          </button>
        </div>

        {partnerLabel && !editing && (
          <button onClick={onPartner} className="font-nunito text-sm text-white/80 hover:text-white underline underline-offset-4 transition-colors">
            {partnerLabel}
          </button>
        )}
      </div>
    </div>
  )
}
