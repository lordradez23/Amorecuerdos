'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Modal from '@/components/ui/Modal'

interface Person { username: string; display_name: string }
export interface PartnerRequest { id: string; person: Person | null }

interface Props {
  open: boolean
  onClose: () => void
  currentUserId: string
  incoming: PartnerRequest[]
  outgoing: PartnerRequest | null
}

export default function PartnerModal({ open, onClose, currentUserId, incoming, outgoing }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [search, setSearch] = useState('')
  const [result, setResult] = useState<(Person & { id: string }) | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setResult(null)
    setBusy(true)
    const { data, error } = await supabase.rpc('find_partner', { name: search })
    setBusy(false)
    if (error) { setError(error.message); return }
    if (data.length === 0) {
      setError('Nobody has that username yet. Check the spelling, or ask them to create an account first.')
      return
    }
    setResult(data[0])
  }

  async function sendRequest() {
    if (!result) return
    setError('')
    setBusy(true)
    const { error } = await supabase.from('partner_requests').insert({ from_user: currentUserId, to_user: result.id })
    setBusy(false)
    if (error) { setError(error.message); return }
    setResult(null)
    setSearch('')
    router.refresh()
  }

  async function closeRequest(id: string, status: 'cancelled' | 'declined') {
    setError('')
    setBusy(true)
    const { error } = await supabase.from('partner_requests').update({ status }).eq('id', id)
    setBusy(false)
    if (error) { setError(error.message); return }
    router.refresh()
  }

  async function accept(id: string) {
    setError('')
    setBusy(true)
    const { data: albumId, error } = await supabase.rpc('accept_request', { request_id: id })
    if (error) { setError(error.message); setBusy(false); return }
    // Full load: this album has just been combined into another one
    window.location.replace(`/album/${albumId}`)
  }

  return (
    <Modal open={open} onClose={onClose} title="Your other half" size="sm">
      <div className="flex flex-col gap-5">
        {incoming.map(request => (
          <div key={request.id} className="flex flex-col gap-3 bg-blush/30 rounded-xl p-4">
            <div>
              <p className="font-newsreader text-lg text-ink">
                {request.person?.display_name ?? 'Someone'} wants to share an album with you
              </p>
              {request.person && <p className="font-nunito text-sm text-ink/50">@{request.person.username}</p>}
            </div>
            <p className="font-nunito text-sm text-ink/60">
              If you accept, your chapters move into their album and you both share everything in it. This can&apos;t be undone.
            </p>
            <div className="flex gap-3">
              <button onClick={() => closeRequest(request.id, 'declined')} disabled={busy} className="btn-ghost flex-1">Decline</button>
              <button onClick={() => accept(request.id)} disabled={busy} className="btn-primary flex-1">Accept</button>
            </div>
          </div>
        ))}

        {outgoing ? (
          <div className="flex flex-col gap-3 text-center">
            <p className="font-newsreader text-lg text-ink">
              Waiting for {outgoing.person?.display_name ?? 'your partner'} to accept…
            </p>
            <p className="font-nunito text-sm text-ink/60">
              Keep adding memories in the meantime. When they accept, your albums are combined.
            </p>
            <button onClick={() => closeRequest(outgoing.id, 'cancelled')} disabled={busy} className="btn-ghost text-sm">
              Cancel request
            </button>
          </div>
        ) : (
          <form onSubmit={handleSearch} className="flex flex-col gap-1">
            <label htmlFor="partner-search" className="font-nunito text-sm text-ink/70">Find them by username</label>
            <div className="flex gap-2">
              <input
                id="partner-search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="input-field"
                placeholder="their_username"
                autoCapitalize="none"
                autoComplete="off"
              />
              <button type="submit" disabled={busy || !search.trim()} className="btn-primary px-4">Find</button>
            </div>
          </form>
        )}

        {result && !outgoing && (
          <div className="flex items-center justify-between gap-3 bg-blush/30 rounded-xl p-3">
            <div className="min-w-0">
              <p className="font-nunito font-semibold text-ink truncate">{result.display_name}</p>
              <p className="font-nunito text-sm text-ink/50 truncate">@{result.username}</p>
            </div>
            <button onClick={sendRequest} disabled={busy} className="btn-primary text-sm px-4 whitespace-nowrap">
              Send request
            </button>
          </div>
        )}

        {error && <p role="alert" className="font-nunito text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  )
}
