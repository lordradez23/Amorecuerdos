'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface Props {
  userId: string
  userName: string
  pendingRequest: {
    id: string
    to_user: string | null
    invite_token: string | null
    profiles?: { display_name: string; username: string } | null
  } | null
  incomingRequest: {
    id: string
    from_user: string
    profiles?: { display_name: string; username: string; avatar_url: string | null } | null
  } | null
}

export default function AddPartnerClient({ userId, userName, pendingRequest, incomingRequest }: Props) {
  const router = useRouter()
  const supabase = createClient()

  const [search, setSearch] = useState('')
  const [searchResult, setSearchResult] = useState<{ id: string; display_name: string; username: string } | null>(null)
  const [searchError, setSearchError] = useState('')
  const [searching, setSearching] = useState(false)
  const [sending, setSending] = useState(false)
  const [inviteLink, setInviteLink] = useState('')
  const [copied, setCopied] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearchError('')
    setSearchResult(null)
    setSearching(true)

    const { data } = await supabase
      .from('profiles')
      .select('id, display_name, username')
      .or(`username.eq.${search.toLowerCase()},id.in.(${await emailToId(search)})`)
      .neq('id', userId)
      .single()

    setSearching(false)
    if (!data) {
      setSearchError('No user found with that username or email.')
      return
    }
    setSearchResult(data)
  }

  // Helper: look up user id by email via auth (server action would be cleaner, but this works client-side with profiles)
  async function emailToId(email: string): Promise<string> {
    // We can't look up by email client-side for privacy; return empty so the username path handles it
    return ''
  }

  async function sendRequest() {
    if (!searchResult) return
    setSending(true)
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    const { error } = await supabase.from('partner_requests').insert({
      from_user: userId,
      to_user: searchResult.id,
      status: 'pending',
      expires_at: expires,
    })
    setSending(false)
    if (error) { setSearchError(error.message); return }
    router.refresh()
  }

  async function generateInviteLink() {
    const { nanoid } = await import('nanoid')
    const token = nanoid(24)
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    const { error } = await supabase.from('partner_requests').insert({
      from_user: userId,
      invite_token: token,
      status: 'pending',
      expires_at: expires,
    })
    if (error) return
    const link = `${process.env.NEXT_PUBLIC_APP_URL}/invite/${token}`
    setInviteLink(link)
    router.refresh()
  }

  async function copyLink() {
    await navigator.clipboard.writeText(inviteLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function cancelRequest() {
    if (!pendingRequest) return
    setActionLoading(true)
    await supabase.from('partner_requests').update({ status: 'cancelled' }).eq('id', pendingRequest.id)
    setActionLoading(false)
    router.refresh()
  }

  async function acceptRequest() {
    if (!incomingRequest) return
    setActionLoading(true)
    await supabase.from('partner_requests').update({ status: 'accepted' }).eq('id', incomingRequest.id)
    // Create the album
    const { data: album } = await supabase.from('albums').insert({
      title: 'Our Pages',
      cloth_colour: '#6B4A64',
      member_a: incomingRequest.from_user,
      member_b: userId,
    }).select('id').single()
    setActionLoading(false)
    if (album) router.push(`/album/${album.id}`)
    else router.refresh()
  }

  async function declineRequest() {
    if (!incomingRequest) return
    setActionLoading(true)
    await supabase.from('partner_requests').update({ status: 'declined' }).eq('id', incomingRequest.id)
    setActionLoading(false)
    router.refresh()
  }

  // --- Incoming request view ---
  if (incomingRequest) {
    const sender = incomingRequest.profiles
    return (
      <main className="min-h-screen bg-page flex items-center justify-center p-4">
        <div className="w-full max-w-sm animate-fade-in">
          <h1 className="font-newsreader text-4xl text-ink text-center mb-8">Our Pages</h1>
          <div className="card flex flex-col items-center gap-5 text-center">
            {sender?.avatar_url ? (
              <img src={sender.avatar_url} alt={sender.display_name} className="w-16 h-16 rounded-full object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-blush flex items-center justify-center font-newsreader text-2xl text-plum">
                {sender?.display_name?.[0] ?? '?'}
              </div>
            )}
            <div>
              <p className="font-newsreader text-xl text-ink">{sender?.display_name} wants to share an album with you</p>
              <p className="font-nunito text-sm text-ink/50 mt-1">@{sender?.username}</p>
            </div>
            <div className="flex gap-3 w-full">
              <button onClick={declineRequest} disabled={actionLoading} className="btn-ghost flex-1">Decline</button>
              <button onClick={acceptRequest} disabled={actionLoading} className="btn-primary flex-1">Accept</button>
            </div>
          </div>
        </div>
      </main>
    )
  }

  // --- Pending outgoing request view ---
  if (pendingRequest) {
    const recipient = pendingRequest.profiles
    const isLinkRequest = !pendingRequest.to_user
    return (
      <main className="min-h-screen bg-page flex items-center justify-center p-4">
        <div className="w-full max-w-sm animate-fade-in">
          <h1 className="font-newsreader text-4xl text-ink text-center mb-8">Our Pages</h1>
          <div className="card flex flex-col items-center gap-5 text-center">
            <div className="w-16 h-16 rounded-full bg-blush flex items-center justify-center">
              <svg className="w-7 h-7 text-plum" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
              </svg>
            </div>
            <div>
              <p className="font-newsreader text-xl text-ink">
                {isLinkRequest ? 'Waiting for your partner to use the invite link…' : `Waiting for ${recipient?.display_name ?? 'your partner'} to accept…`}
              </p>
              <p className="font-nunito text-sm text-ink/50 mt-1">
                {isLinkRequest ? 'The link expires in 7 days.' : `@${recipient?.username}`}
              </p>
            </div>
            {isLinkRequest && pendingRequest.invite_token && (
              <div className="w-full">
                <p className="font-nunito text-xs text-ink/40 mb-2">Share this link</p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={`${process.env.NEXT_PUBLIC_APP_URL}/invite/${pendingRequest.invite_token}`}
                    className="input-field text-xs"
                  />
                  <button onClick={copyLink} className="btn-ghost px-3 text-sm whitespace-nowrap">
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
            <button onClick={cancelRequest} disabled={actionLoading} className="btn-ghost text-sm text-ink/50">
              Cancel request
            </button>
          </div>
        </div>
      </main>
    )
  }

  // --- Default: search / invite view ---
  return (
    <main className="min-h-screen bg-page flex items-center justify-center p-4">
      <div className="w-full max-w-sm animate-fade-in">
        <h1 className="font-newsreader text-4xl text-ink text-center mb-2">Our Pages</h1>
        <p className="font-newsreader text-lg text-ink/60 text-center mb-8 italic">Who's your other half?</p>
        <div className="card flex flex-col gap-5">
          <form onSubmit={handleSearch} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="search" className="font-nunito text-sm text-ink/70">Find by username</label>
              <div className="flex gap-2">
                <input
                  id="search"
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="input-field"
                  placeholder="their_username"
                />
                <button type="submit" disabled={searching || !search} className="btn-primary px-4 whitespace-nowrap">
                  {searching ? '…' : 'Find'}
                </button>
              </div>
            </div>

            {searchError && <p role="alert" className="font-nunito text-sm text-red-600">{searchError}</p>}

            {searchResult && (
              <div className="flex items-center justify-between bg-blush/30 rounded-xl p-3">
                <div>
                  <p className="font-nunito font-semibold text-ink">{searchResult.display_name}</p>
                  <p className="font-nunito text-sm text-ink/50">@{searchResult.username}</p>
                </div>
                <button type="button" onClick={sendRequest} disabled={sending} className="btn-primary text-sm px-4">
                  {sending ? '…' : 'Invite'}
                </button>
              </div>
            )}
          </form>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-fold" />
            <span className="font-nunito text-xs text-ink/40">or</span>
            <div className="flex-1 h-px bg-fold" />
          </div>

          {inviteLink ? (
            <div className="flex flex-col gap-2">
              <p className="font-nunito text-sm text-ink/70">Share this link with your partner</p>
              <div className="flex gap-2">
                <input readOnly value={inviteLink} className="input-field text-xs" />
                <button onClick={copyLink} className="btn-ghost px-3 text-sm whitespace-nowrap">
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <p className="font-nunito text-xs text-ink/40">Expires in 7 days · single use</p>
            </div>
          ) : (
            <button onClick={generateInviteLink} className="btn-ghost w-full">
              Generate invite link
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
