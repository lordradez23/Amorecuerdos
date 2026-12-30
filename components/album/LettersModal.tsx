'use client'

import { useEffect, useState } from 'react'
import FullPhoto from './FullPhoto'
import Modal from '@/components/ui/Modal'
import Icon, { LETTER_ICON } from '@/components/ui/Icon'
import { notifyLetter } from '@/components/pwa/push'
import { useBack } from '@/lib/album/useBack'
import { createClient } from '@/lib/supabase/client'
import { ACCEPTED_IMAGE_TYPES, validateFile, validationErrorMessage } from '@/lib/utils/fileValidation'
import { formatDate } from '@/lib/utils/formatDate'
import { compressImage } from '@/lib/utils/imageCompression'
import { count, daysBetween } from '@/lib/utils/together'

interface Letter {
  id: string; author_id: string; opens_at: string
  /** Missing while it is sealed for you: the database doesn't hand it over */
  body?: string
  photo?: string | null
}

/** Letters to each other that stay sealed until a date */
export default function LettersModal({ open, onClose, albumId, currentUserId, partnerName }: {
  open: boolean
  onClose: () => void
  albumId: string
  currentUserId: string
  /** Null until someone has joined the album */
  partnerName: string | null
}) {
  const supabase = createClient()
  const draftKey = `letter-draft-${currentUserId}`
  const [letters, setLetters] = useState<Letter[] | null>(null)
  const [reading, setReading] = useState<Letter | null>(null)
  const [writing, setWriting] = useState(false)
  const [body, setBody] = useState('')
  const [date, setDate] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    const [mine, sealed] = await Promise.all([
      supabase.from('letters').select('id, author_id, opens_at, body, photo'),
      supabase.rpc('sealed_letters'),
    ])
    if (mine.error || sealed.error) { setError('Your letters couldn’t be loaded. Please try again.'); return }
    setLetters([...mine.data, ...sealed.data])
  }

  useEffect(() => {
    if (!open) return
    setError('')
    setReading(null)
    setWriting(false)
    setBody(localStorage.getItem(draftKey) ?? '')
    load()
  }, [open])

  function write(text: string) {
    setBody(text)
    localStorage.setItem(draftKey, text) // a long letter shouldn't be lost with the app
  }

  function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const invalid = validateFile(file)
    setError(invalid ? validationErrorMessage(invalid) : '')
    if (!invalid) setPhoto(file)
  }

  async function seal(e: React.FormEvent) {
    e.preventDefault()
    const opensAt = new Date(`${date}T00:00`)
    if (!(opensAt > new Date())) { setError('Choose a day from tomorrow onwards.'); return }
    setBusy(true)
    setError('')
    let path: string | null = null
    try {
      if (photo) {
        const form = new FormData()
        form.append('file', new File([await compressImage(photo)], 'letter.jpg', { type: 'image/jpeg' }))
        form.append('albumId', albumId)
        form.append('kind', 'letter')
        const res = await fetch('/api/upload', { method: 'POST', body: form })
        if (!res.ok) throw new Error()
        path = (await res.json()).path
      }
      const { data, error } = await supabase
        .from('letters')
        .insert({ album_id: albumId, author_id: currentUserId, body: body.trim(), photo: path, opens_at: opensAt.toISOString() })
        .select('id, author_id, opens_at, body, photo')
        .single()
      if (error) throw error
      setLetters(prev => [...(prev ?? []), data])
      localStorage.removeItem(draftKey)
      setBody('')
      setDate('')
      setPhoto(null)
      setWriting(false)
      notifyLetter(data.id).catch(() => {})
    } catch {
      if (path) supabase.storage.from('letters').remove([path])
      setError('Your letter wasn’t sealed. It’s still here, so please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function takeBack(letter: Letter) {
    setBusy(true)
    const { error } = await supabase.from('letters').delete().eq('id', letter.id)
    setBusy(false)
    if (error) { setError('Could not delete that letter.'); return }
    if (letter.photo) supabase.storage.from('letters').remove([letter.photo])
    setLetters(prev => prev!.filter(l => l.id !== letter.id))
    setReading(null)
  }

  const isOpen = (letter: Letter) => new Date(letter.opens_at) <= new Date()
  const names = (letter: Letter) => letter.author_id === currentUserId ? `To ${partnerName}` : `From ${partnerName}`
  const byDate = (a: Letter, b: Letter) => a.opens_at.localeCompare(b.opens_at)
  const waiting = (letters ?? []).filter(l => !isOpen(l)).sort(byDate)
  const opened = (letters ?? []).filter(isOpen).sort(byDate).reverse()
  const back = () => { setReading(null); setWriting(false); setConfirmDelete(false); setError('') }
  useBack(open && (writing || reading !== null), back) // to the list, then out
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleDateString('en-CA') // 2027-02-14

  function row(letter: Letter) {
    const days = daysBetween(new Date(), new Date(letter.opens_at))
    const content = (
      <>
        <span className="w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-full bg-plum/10 text-plum"><Icon d={LETTER_ICON} /></span>
        <span className="flex-1 min-w-0">
          <span className="block font-newsreader text-lg leading-tight text-ink truncate">{names(letter)}</span>
          <span className="block font-nunito text-sm text-ink/70">
            {isOpen(letter) ? `Opened ${formatDate(letter.opens_at)}` : `Opens ${formatDate(letter.opens_at)}, in ${count(days, 'day')}`}
          </span>
        </span>
      </>
    )
    const box = 'w-full flex items-center gap-3 p-3 rounded-xl border border-fold text-left'
    return (
      <li key={letter.id}>
        {letter.body === undefined
          ? <div className={box}>{content}</div>
          : <button onClick={() => { setReading(letter); setConfirmDelete(false) }} className={`${box} hover:bg-plum/5 transition-colors`}>{content}<Icon d="M9 5l7 7-7 7" className="w-4 h-4 text-ink/50" /></button>}
      </li>
    )
  }

  return (
    <Modal open={open} onClose={onClose} title={writing ? 'Write a letter' : reading ? names(reading) : 'Letters'}>
      <div className="flex flex-col gap-5">
        {(writing || reading) && (
          <button onClick={back} className="self-start -my-2 -ml-2 h-11 px-2 flex items-center gap-1 rounded-lg font-nunito text-sm text-ink/70 hover:bg-fold/40">
            <Icon d="M15 19l-7-7 7-7" className="w-4 h-4" />All letters
          </button>
        )}
        {error && <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>}

        {writing ? (
          <form onSubmit={seal} className="flex flex-col gap-4">
            <textarea value={body} onChange={e => write(e.target.value)} rows={8} maxLength={10000} required aria-label="Your letter" placeholder={`Dear ${partnerName}…`} className="input-field resize-none font-newsreader text-lg" />
            <div className="flex flex-col gap-1">
              <label htmlFor="opens-on" className="font-nunito text-sm text-ink/70">Opens on</label>
              <input id="opens-on" type="date" required min={tomorrow} value={date} onChange={e => setDate(e.target.value)} className="input-field" />
            </div>
            <div className="flex items-center gap-2">
              <label className="flex-1 min-w-0 h-11 px-3 flex items-center justify-center rounded-lg border border-plum/30 font-nunito text-sm font-semibold text-plum hover:bg-plum/5 cursor-pointer focus-within:ring-2 focus-within:ring-plum">
                <span className="truncate">{photo ? photo.name : 'Add a photo'}</span>
                <input type="file" accept={ACCEPTED_IMAGE_TYPES.join(',')} onChange={pickPhoto} className="sr-only" />
              </label>
              {photo && <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo" className="w-11 h-11 flex items-center justify-center rounded-lg text-ink/70 hover:bg-fold/40"><Icon d="M6 18L18 6M6 6l12 12" /></button>}
            </div>
            <p className="font-nunito text-sm text-ink/70">{partnerName} will see a sealed envelope and the date, but not what’s inside. You can’t change a letter once it’s sealed, only delete it before it opens.</p>
            <button type="submit" disabled={busy || !body.trim() || !date} className="btn-primary">{busy ? 'Sealing…' : 'Seal letter'}</button>
          </form>
        ) : reading ? (
          <>
            <p className="font-nunito text-sm text-ink/70">{isOpen(reading) ? 'Opened' : 'Opens'} {formatDate(reading.opens_at)}</p>
            {reading.photo && <div className="relative min-h-40"><FullPhoto path={reading.photo} bucket="letters" alt="Photo in the letter" className="w-full max-h-[50dvh] object-contain rounded-lg" /></div>}
            <p className="font-newsreader text-lg text-ink whitespace-pre-wrap break-words">{reading.body}</p>
            {!isOpen(reading) && (confirmDelete ? (
              <div className="flex flex-col gap-2 p-3 rounded-lg bg-red-50">
                <p className="font-nunito text-sm text-ink">Delete this letter for good? {partnerName} will never see it.</p>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmDelete(false)} className="flex-1 h-11 rounded-lg font-nunito text-sm text-ink hover:bg-white">Cancel</button>
                  <button onClick={() => takeBack(reading)} disabled={busy} className="flex-1 h-11 rounded-lg font-nunito text-sm font-semibold text-red-700 hover:bg-white">Delete</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="self-start h-11 font-nunito text-sm text-red-700">Delete letter</button>
            ))}
          </>
        ) : !partnerName ? (
          <p className="font-newsreader text-lg text-ink/70 text-center py-4">You can write letters once your other half has joined the album.</p>
        ) : (
          <>
            <button onClick={() => { setWriting(true); setError('') }} className="btn-primary">{body ? 'Continue your letter' : 'Write a letter'}</button>
            {!letters && !error && <p role="status" className="font-nunito text-sm text-ink/70 text-center">Loading…</p>}
            {letters?.length === 0 && <p className="font-newsreader text-lg text-ink/70 text-center py-4">No letters yet. Write one for a birthday, an anniversary or any day you like.</p>}
            {waiting.length > 0 && <section className="flex flex-col gap-2"><h3 className="font-nunito text-sm font-semibold text-ink/70">Sealed</h3><ul className="flex flex-col gap-2">{waiting.map(row)}</ul></section>}
            {opened.length > 0 && <section className="flex flex-col gap-2"><h3 className="font-nunito text-sm font-semibold text-ink/70">Opened</h3><ul className="flex flex-col gap-2">{opened.map(row)}</ul></section>}
          </>
        )}
      </div>
    </Modal>
  )
}
