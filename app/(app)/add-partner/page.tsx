import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import AddPartnerClient from './AddPartnerClient'

export default async function AddPartnerPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // If already has album, go there
  const { data: album } = await supabase
    .from('albums')
    .select('id')
    .or(`member_a.eq.${user.id},member_b.eq.${user.id}`)
    .single()

  if (album) redirect(`/album/${album.id}`)

  // Check for pending outgoing request
  const { data: pending } = await supabase
    .from('partner_requests')
    .select('id, to_user, invite_token, profiles!partner_requests_to_user_fkey(display_name, username)')
    .eq('from_user', user.id)
    .eq('status', 'pending')
    .single()

  // Check for incoming request
  const { data: incoming } = await supabase
    .from('partner_requests')
    .select('id, from_user, profiles!partner_requests_from_user_fkey(display_name, username, avatar_url)')
    .eq('to_user', user.id)
    .eq('status', 'pending')
    .single()

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .single()

  return (
    <AddPartnerClient
      userId={user.id}
      userName={profile?.display_name ?? ''}
      pendingRequest={pending ?? null}
      incomingRequest={incoming ?? null}
    />
  )
}
