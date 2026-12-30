'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useBack } from '@/lib/album/useBack'
import { CLOTH_COLOURS } from '@/lib/utils/clothColours'
import { ACCEPTED_IMAGE_TYPES, validateFile, validationErrorMessage } from '@/lib/utils/fileValidation'
import { compressImage } from '@/lib/utils/imageCompression'
import ClothTheme from './ClothTheme'
import InstallButton from '@/components/pwa/InstallButton'
import TogetherCounter from './TogetherCounter'
import Field from '@/components/ui/Field'

const LIGHT_CLOTHS = ['#A8B7A5', '#E8CBD2', '#E8E0D0']

interface Profile { id: string; display_name: string; avatar_url: string | null }
interface Album {
  id: string; title: string; cloth_colour: string
  cover_photo: string | null; member_a: string; member_b: string | null
  together_since: string | null
}

interface Props {
  album: Album
  memberA: Profile | null
  memberB: Profile | null
  /** Whichever of them isn't you */
  partner: Profile | null
  coverUrl: string | null
  onEnter: () => void
  partnerLabel: string | null
  onPartner: () => void
}

export default function AlbumCover({ album, memberA, memberB, partner, coverUrl, onEnter, partnerLabel, onPartner }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(album.title)
  const [colour, setColour] = useState(album.cloth_colour)
  const [since, setSince] = useState(album.together_since ?? '')
  const partnerName = partner?.display_name ?? ''
  const [nickname, setNickname] = useState(partnerName)
  const [localCoverUrl, setLocalCoverUrl] = useState(coverUrl)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  // Pick up changes the other person makes, but never over an edit in progress
  useEffect(() => {
    if (editing) return
    setTitle(album.title)
    setColour(album.cloth_colour)
    setSince(album.together_since ?? '')
    setNickname(partnerName)
  }, [album.title, album.cloth_colour, album.together_since, partnerName])
  // The link changes on every refresh, the photo only when its path does
  useEffect(() => { setLocalCoverUrl(coverUrl) }, [album.cover_photo])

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
    if (since && new Date(`${since}T00:00`) > new Date()) { setError('The day you got together can’t be in the future.'); return }
    setSaving(true)
    setError('')
    let { error } = await supabase.from('albums').update({ title, cloth_colour: colour, together_since: since || null }).eq('id', album.id)
    if (!error && nickname.trim() !== partnerName) ({ error } = await supabase.rpc('name_partner', { nickname }))
    setSaving(false)
    if (error) { setError(error.message); return }
    setEditing(false)
    router.refresh()
  }

  function cancel() {
    setTitle(album.title)
    setColour(album.cloth_colour)
    setSince(album.together_since ?? '')
    setNickname(partnerName)
    setError('')
    setEditing(false)
  }

  useBack(editing, cancel)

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
      // Each cover has its own path, so clear out the one it replaced
      if (album.cover_photo) await supabase.storage.from('originals').remove([album.cover_photo])
      setLocalCoverUrl(URL.createObjectURL(photo))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload the cover photo.')
    } finally {
      setUploading(false)
    }
  }

  // White text is unreadable on the pale cloths
  const light = LIGHT_CLOTHS.includes(colour)
  const outlineButton = `h-11 px-4 rounded-lg border font-nunito text-sm font-semibold transition-colors ${
    light ? 'border-ink/30 hover:bg-ink/10' : 'border-white/40 hover:bg-white/10'
  }`

  return (
    <div className={`min-h-dvh flex flex-col items-center justify-center px-6 py-10 ${light ? 'text-ink' : 'text-white'}`} style={clothStyle}>
      <ClothTheme colour={colour} />
      <div className="w-full max-w-sm flex flex-col items-center gap-8 animate-fade-in">

        {/* Cover photo */}
        <div
          className={`relative bg-white/20 rounded-sm overflow-hidden ${editing ? 'w-36 h-44' : 'aspect-[5/6] h-[min(18rem,42dvh)] sm:h-[min(22rem,45dvh)]'}`}
          style={{
            boxShadow: '0 0 0 8px rgba(255,255,255,0.9), 0 8px 32px rgba(0,0,0,0.3)',
            transform: 'rotate(-1deg)',
          }}
        >
          {localCoverUrl ? (
            <img src={localCoverUrl} alt="Album cover" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3 3h18M3 21h18" />
              </svg>
              <span className="font-nunito text-sm">No cover photo yet</span>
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

        {editing ? (
          <div className="w-full flex flex-col gap-5 bg-white text-ink rounded-2xl p-5 shadow-lg">
            <Field id="album-title" label="Album title" value={title} onChange={setTitle} />
            {partner && <Field id="nickname" label="Your nickname for them" value={nickname} onChange={setNickname} maxLength={40} placeholder="Empty for their own name" />}
            <Field id="together-since" label="Together since" type="date" value={since} onChange={setSince} />
            <div className="flex flex-col gap-2">
              <span className="font-nunito text-sm text-ink/70">Cover colour</span>
              <div className="flex justify-between">
                {CLOTH_COLOURS.map(c => (
                  <button
                    key={c.value}
                    onClick={() => setColour(c.value)}
                    title={c.name}
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border border-ink/10 ${colour === c.value ? 'ring-2 ring-plum ring-offset-2' : ''}`}
                    style={{ backgroundColor: c.value }}
                    aria-label={c.name}
                    aria-pressed={colour === c.value}
                  />
                ))}
              </div>
            </div>
            <label className={`h-11 flex items-center justify-center rounded-lg border border-plum/30 font-nunito text-sm font-semibold text-plum hover:bg-plum/5 cursor-pointer focus-within:ring-2 focus-within:ring-plum ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
              {uploading ? 'Uploading…' : localCoverUrl ? 'Change cover photo' : 'Choose cover photo'}
              <input type="file" accept={ACCEPTED_IMAGE_TYPES.join(',')} onChange={handleCoverPicked} disabled={uploading} className="sr-only" />
            </label>
            {error && <p role="alert" className="font-nunito text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <div className="flex gap-3">
              <button onClick={cancel} className="flex-1 btn-ghost">Cancel</button>
              <button onClick={save} disabled={saving} className="flex-1 btn-primary">{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        ) : (
          <>
            <div className="w-full text-center flex flex-col gap-1">
              <h1 className="font-newsreader text-4xl break-words">{title}</h1>
              {nameA && nameB && <p className="font-caveat text-2xl break-words">{nameA} & {nameB}</p>}
              {album.together_since && <TogetherCounter since={album.together_since} />}
            </div>

            <div className="w-full max-w-xs flex flex-col gap-3">
              <button onClick={onEnter} className="h-12 rounded-lg bg-white text-ink font-nunito font-semibold shadow-sm hover:bg-white/90 transition-colors">
                Open album
              </button>
              {partnerLabel && <button onClick={onPartner} className={outlineButton}>{partnerLabel}</button>}
              <div className="flex gap-3">
                <InstallButton className={`flex-1 ${outlineButton}`} />
                <button onClick={() => setEditing(true)} className={`flex-1 ${outlineButton}`}>Edit cover</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
